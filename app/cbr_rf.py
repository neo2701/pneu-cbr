"""Implementasi Pure NumPy Random Forest untuk siklus CBR Pneumonia (Retrieve, Reuse, Retain).

Struktur modul ini dibagi menjadi tiga bagian utama:
1. DecisionTreeCART  : Membangun pohon keputusan CART dengan kriteria Gini Impurity & Gini Gain.
2. RandomForestCBR   : Melatih 15 pohon bootstrap, menghitung bobot Gini Feature Importance,
                       Out-of-Bag (OOB) Accuracy, serta evaluasi Stratified Split 70/30.
3. diagnose_cbr()    : Menjalankan tahap Retrieve (RF Proximity + Local & Global Similarity)
                       dan tahap Reuse (Majority Voting 15 pohon).
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Any

import numpy as np

from app.preprocessing import (
    FEATURE_LABELS_ID,
    FEATURE_NAMES,
    NUMERIC_FEATURES,
    encode_case,
    encode_dataset,
    format_threshold_hint,
)

# Atribut nominal (biner): kemiripan lokal bernilai 1.0 jika sama persis, 0.0 jika berbeda.
NOMINAL_FEATURES = {"Gender", "Confusion", "Crackles"}
NOMINAL_FEATURE_INDICES = {FEATURE_NAMES.index(name) for name in NOMINAL_FEATURES}


def _diagnosis_label(diagnosis: str) -> str:
    """Konversi kode diagnosis ('Yes'/'No') menjadi label klinis bahasa Indonesia."""
    return "Sakit Paru (Pneumonia)" if diagnosis == "Yes" else "Tidak Sakit Paru"


def _feature_type_label(feature_name: str) -> str:
    """Kembalikan jenis skala atribut ('Nominal', 'Numerik', atau 'Ordinal')."""
    if feature_name in NOMINAL_FEATURES:
        return "Nominal"
    if feature_name in NUMERIC_FEATURES:
        return "Numerik"
    return "Ordinal"


# =============================================================================
# 1. STRUKTUR NODE & POHON KEPUTUSAN CART (GINI IMPURITY)
# =============================================================================


@dataclass
class TreeNode:
    """Satu simpul (node) pada pohon keputusan biner CART."""

    samples: int
    class_counts: list[int]  # Urutan: [jumlah_No, jumlah_Yes]
    gini: float
    prediction: int  # 0 = No, 1 = Yes
    feature_idx: int | None = None
    threshold: float | None = None
    left: TreeNode | None = None
    right: TreeNode | None = None
    leaf_id: int | None = None


class DecisionTreeCART:
    """Pohon keputusan CART yang dibangun dari nol menggunakan NumPy."""

    def __init__(
        self,
        max_depth: int = 6,
        min_samples_split: int = 5,
        max_features: int | None = None,
        rng: np.random.Generator | None = None,
    ) -> None:
        self.max_depth = max_depth
        self.min_samples_split = min_samples_split
        self.max_features = max_features
        self.rng = rng if rng is not None else np.random.default_rng(42)
        self.root: TreeNode | None = None
        self.feature_importances_: np.ndarray = np.zeros(len(FEATURE_NAMES), dtype=np.float64)
        self._next_leaf_id = 0

    @staticmethod
    def _gini_impurity(y: np.ndarray) -> float:
        """Hitung Gini Impurity: G = 1 - (p_No^2 + p_Yes^2)."""
        jumlah_sampel = y.shape[0]
        if jumlah_sampel == 0:
            return 0.0
        proporsi_yes = np.sum(y == 1) / jumlah_sampel
        proporsi_no = 1.0 - proporsi_yes
        return float(1.0 - (proporsi_no * proporsi_no + proporsi_yes * proporsi_yes))

    def fit(self, X: np.ndarray, y: np.ndarray) -> DecisionTreeCART:
        """Latih pohon CART pada matriks fitur X dan label biner y."""
        self._next_leaf_id = 0
        self.feature_importances_ = np.zeros(X.shape[1], dtype=np.float64)
        self.root = self._build_tree(X, y, depth=0)

        # Normalisasi skor Gini Importance agar berjumlah 1.0 pada pohon ini
        total_importance = np.sum(self.feature_importances_)
        if total_importance > 0:
            self.feature_importances_ /= total_importance
        return self

    def _create_leaf(
        self,
        samples: int,
        count_no: int,
        count_yes: int,
        gini: float,
        prediction: int,
    ) -> TreeNode:
        """Buat node daun (leaf) dengan ID berurutan untuk perhitungan RF Proximity."""
        leaf_id = self._next_leaf_id
        self._next_leaf_id += 1
        return TreeNode(
            samples=samples,
            class_counts=[count_no, count_yes],
            gini=gini,
            prediction=prediction,
            leaf_id=leaf_id,
        )

    def _best_split(
        self, X: np.ndarray, y: np.ndarray, parent_gini: float
    ) -> tuple[int | None, float | None, float]:
        """Cari pemisahan (fitur & threshold) dengan Gini Gain tertinggi pada subset acak fitur."""
        jumlah_sampel, jumlah_fitur = X.shape
        jumlah_kandidat = self.max_features if self.max_features is not None else jumlah_fitur
        kandidat_fitur = self.rng.choice(
            jumlah_fitur,
            size=min(jumlah_kandidat, jumlah_fitur),
            replace=False,
        )

        best_gain = 0.0
        best_feature_idx: int | None = None
        best_threshold: float | None = None

        for feature_idx in kandidat_fitur:
            kolom_fitur = X[:, feature_idx]
            nilai_unik = np.unique(kolom_fitur)
            if nilai_unik.shape[0] <= 1:
                continue

            # Titik tengah antar nilai berurutan sebagai kandidat threshold
            kandidat_threshold = (nilai_unik[:-1] + nilai_unik[1:]) / 2.0

            for threshold in kandidat_threshold:
                mask_kiri = kolom_fitur <= threshold
                jumlah_kiri = int(np.sum(mask_kiri))
                jumlah_kanan = jumlah_sampel - jumlah_kiri
                if jumlah_kiri == 0 or jumlah_kanan == 0:
                    continue

                gini_kiri = self._gini_impurity(y[mask_kiri])
                gini_kanan = self._gini_impurity(y[~mask_kiri])
                gini_tertimbang = (
                    (jumlah_kiri / jumlah_sampel) * gini_kiri
                    + (jumlah_kanan / jumlah_sampel) * gini_kanan
                )
                # Gini Gain = G_parent - ((N_L/N)*G_L + (N_R/N)*G_R)
                gini_gain = parent_gini - gini_tertimbang

                if gini_gain > best_gain:
                    best_gain = gini_gain
                    best_feature_idx = int(feature_idx)
                    best_threshold = float(threshold)

        return best_feature_idx, best_threshold, best_gain

    def _build_tree(self, X: np.ndarray, y: np.ndarray, depth: int) -> TreeNode:
        """Bangun pohon keputusan secara rekursif hingga kriteria berhenti terpenuhi."""
        jumlah_sampel = y.shape[0]
        jumlah_yes = int(np.sum(y == 1))
        jumlah_no = jumlah_sampel - jumlah_yes
        gini_node = self._gini_impurity(y)
        prediksi_mayoritas = 1 if jumlah_yes >= jumlah_no else 0

        sudah_murni = jumlah_yes == 0 or jumlah_no == 0
        if depth >= self.max_depth or jumlah_sampel < self.min_samples_split or sudah_murni:
            return self._create_leaf(jumlah_sampel, jumlah_no, jumlah_yes, gini_node, prediksi_mayoritas)

        best_feature_idx, best_threshold, best_gain = self._best_split(X, y, gini_node)
        if best_feature_idx is None or best_threshold is None or best_gain <= 1e-9:
            return self._create_leaf(jumlah_sampel, jumlah_no, jumlah_yes, gini_node, prediksi_mayoritas)

        # Kontribusi Gini Importance = jumlah sampel pada node * penurunan Gini
        self.feature_importances_[best_feature_idx] += jumlah_sampel * best_gain

        mask_kiri = X[:, best_feature_idx] <= best_threshold
        cabang_kiri = self._build_tree(X[mask_kiri], y[mask_kiri], depth + 1)
        cabang_kanan = self._build_tree(X[~mask_kiri], y[~mask_kiri], depth + 1)

        return TreeNode(
            samples=jumlah_sampel,
            class_counts=[jumlah_no, jumlah_yes],
            gini=gini_node,
            prediction=prediksi_mayoritas,
            feature_idx=best_feature_idx,
            threshold=best_threshold,
            left=cabang_kiri,
            right=cabang_kanan,
        )

    def apply_single(self, x_vector: np.ndarray) -> tuple[int, int, list[dict[str, Any]]]:
        """Telusuri satu sampel dari root ke leaf; kembalikan (leaf_id, prediction, jalur_keputusan)."""
        node = self.root
        jalur_keputusan: list[dict[str, Any]] = []

        while node is not None and node.leaf_id is None:
            feature_idx = node.feature_idx
            threshold = node.threshold
            assert feature_idx is not None and threshold is not None

            nilai_pasien = float(x_vector[feature_idx])
            nama_fitur = FEATURE_NAMES[feature_idx]
            masuk_kiri = nilai_pasien <= threshold

            jalur_keputusan.append(
                {
                    "feature": nama_fitur,
                    "feature_label": FEATURE_LABELS_ID[nama_fitur],
                    "value": round(nilai_pasien, 2),
                    "operator": "<=" if masuk_kiri else ">",
                    "threshold": round(threshold, 2),
                    "threshold_display": format_threshold_hint(nama_fitur, threshold),
                    "gini": round(node.gini, 4),
                    "samples": node.samples,
                    "class_counts": {"No": node.class_counts[0], "Yes": node.class_counts[1]},
                }
            )
            node = node.left if masuk_kiri else node.right

        assert node is not None and node.leaf_id is not None
        return node.leaf_id, node.prediction, jalur_keputusan

    def apply_batch(self, X: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
        """Kembalikan array (leaf_ids, predictions) untuk sekumpulan baris data X."""
        jumlah_sampel = X.shape[0]
        leaf_ids = np.zeros(jumlah_sampel, dtype=np.int64)
        predictions = np.zeros(jumlah_sampel, dtype=np.int64)
        for i in range(jumlah_sampel):
            leaf_id, prediction, _ = self.apply_single(X[i])
            leaf_ids[i] = leaf_id
            predictions[i] = prediction
        return leaf_ids, predictions


# =============================================================================
# 2. MESIN RANDOM FOREST + CBR (TRAINING, EVALUASI, RETRIEVE & REUSE)
# =============================================================================


class RandomForestCBR:
    """Mesin Case-Based Reasoning (CBR) berbasis Pure NumPy Random Forest."""

    def __init__(
        self,
        n_trees: int = 15,
        max_depth: int = 6,
        min_samples_split: int = 5,
        random_state: int = 42,
    ) -> None:
        self.n_trees = n_trees
        self.max_depth = max_depth
        self.min_samples_split = min_samples_split
        self.random_state = random_state

        self.trees: list[DecisionTreeCART] = []
        self.cases: list[dict[str, Any]] = []
        self.X_train: np.ndarray | None = None
        self.y_train: np.ndarray | None = None
        self.case_leaves: np.ndarray | None = None  # Dimensi: (jumlah_kasus, n_trees)

        self.feature_importances: dict[str, float] = {}
        self.importance_weights: np.ndarray = np.ones(len(FEATURE_NAMES), dtype=np.float64)
        self.feature_ranges: np.ndarray = np.ones(len(FEATURE_NAMES), dtype=np.float64)
        self.oob_accuracy: float = 0.0
        self.train_accuracy: float = 0.0
        self.split_eval: dict[str, Any] = {}

    def fit(self, cases: list[dict[str, Any]]) -> None:
        """Latih Random Forest pada basis kasus dan simpan indeks leaf untuk tahap Retrieve."""
        self.cases = cases
        X, y = encode_dataset(cases)
        self.X_train = X
        self.y_train = y

        jumlah_kasus, jumlah_fitur = X.shape
        fitur_per_split = max(1, int(np.sqrt(jumlah_fitur)))
        rng = np.random.default_rng(self.random_state)

        self.trees = []
        suara_oob = np.zeros((jumlah_kasus, 2), dtype=np.int64)
        total_importance_pohon = np.zeros(jumlah_fitur, dtype=np.float64)

        # Latih setiap pohon CART dengan Bootstrap Sampling (acak dengan pengembalian)
        for _ in range(self.n_trees):
            indeks_bootstrap = rng.integers(0, jumlah_kasus, size=jumlah_kasus)
            mask_oob = np.ones(jumlah_kasus, dtype=bool)
            mask_oob[indeks_bootstrap] = False

            pohon = DecisionTreeCART(
                max_depth=self.max_depth,
                min_samples_split=self.min_samples_split,
                max_features=fitur_per_split,
                rng=rng,
            )
            pohon.fit(X[indeks_bootstrap], y[indeks_bootstrap])
            self.trees.append(pohon)
            total_importance_pohon += pohon.feature_importances_

            # Kumpulkan voting Out-of-Bag (sampel yang tidak terpilih dalam bootstrap pohon ini)
            if np.any(mask_oob):
                _, prediksi_oob = pohon.apply_batch(X[mask_oob])
                for idx_sampel, pred in zip(np.where(mask_oob)[0], prediksi_oob):
                    suara_oob[idx_sampel, pred] += 1

        # Rata-rata Gini Importance menjadi bobot w_i untuk Global Similarity
        bobot_rata2 = total_importance_pohon / self.n_trees if self.n_trees > 0 else total_importance_pohon
        self.importance_weights = bobot_rata2.copy()
        self.feature_importances = {
            FEATURE_NAMES[i]: round(float(bobot_rata2[i]) * 100.0, 2)
            for i in range(jumlah_fitur)
        }

        # Rentang (max - min) tiap atribut untuk normalisasi Local Similarity
        rentang_fitur = np.max(X, axis=0) - np.min(X, axis=0)
        self.feature_ranges = np.where(rentang_fitur > 0, rentang_fitur, 1.0)

        # Simpan posisi Leaf setiap kasus di semua pohon + hitung akurasi training & OOB
        self.case_leaves, self.train_accuracy = self._precompute_case_leaves(X, y)
        self.oob_accuracy = self._compute_oob_accuracy(suara_oob, y)
        self.split_eval = self._evaluate_70_30_split(X, y)

    def _precompute_case_leaves(self, X: np.ndarray, y: np.ndarray) -> tuple[np.ndarray, float]:
        """Catat Leaf ID seluruh kasus pada setiap pohon serta hitung akurasi training."""
        jumlah_kasus = X.shape[0]
        matriks_leaf = np.zeros((jumlah_kasus, self.n_trees), dtype=np.int64)
        suara_training = np.zeros((jumlah_kasus, 2), dtype=np.int64)

        for idx_pohon, pohon in enumerate(self.trees):
            leaf_ids, prediksi = pohon.apply_batch(X)
            matriks_leaf[:, idx_pohon] = leaf_ids
            for i, pred in enumerate(prediksi):
                suara_training[i, pred] += 1

        prediksi_final = (suara_training[:, 1] >= suara_training[:, 0]).astype(np.int64)
        akurasi_train_pct = round(float(np.mean(prediksi_final == y)) * 100.0, 2)
        return matriks_leaf, akurasi_train_pct

    def _compute_oob_accuracy(self, suara_oob: np.ndarray, y: np.ndarray) -> float:
        """Hitung Out-of-Bag (OOB) Accuracy dari sampel yang tidak masuk bootstrap."""
        tercakup_oob = np.sum(suara_oob, axis=1) > 0
        if not np.any(tercakup_oob):
            return self.train_accuracy
        prediksi_oob = (suara_oob[tercakup_oob, 1] >= suara_oob[tercakup_oob, 0]).astype(np.int64)
        return round(float(np.mean(prediksi_oob == y[tercakup_oob])) * 100.0, 2)

    def _evaluate_70_30_split(self, X: np.ndarray, y: np.ndarray) -> dict[str, Any]:
        """Evaluasi performa model menggunakan Stratified Split 70% Latih / 30% Uji."""
        rng = np.random.default_rng(self.random_state)
        indeks_no = np.where(y == 0)[0]
        indeks_yes = np.where(y == 1)[0]
        rng.shuffle(indeks_no)
        rng.shuffle(indeks_yes)

        jumlah_latih_no = int(len(indeks_no) * 0.70)
        jumlah_latih_yes = int(len(indeks_yes) * 0.70)
        indeks_latih = np.concatenate([indeks_no[:jumlah_latih_no], indeks_yes[:jumlah_latih_yes]])
        indeks_uji = np.concatenate([indeks_no[jumlah_latih_no:], indeks_yes[jumlah_latih_yes:]])

        X_latih, y_latih = X[indeks_latih], y[indeks_latih]
        X_uji, y_uji = X[indeks_uji], y[indeks_uji]
        fitur_per_split = max(1, int(np.sqrt(X.shape[1])))

        eval_rng = np.random.default_rng(self.random_state)
        suara_latih = np.zeros((len(indeks_latih), 2), dtype=np.int64)
        suara_uji = np.zeros((len(indeks_uji), 2), dtype=np.int64)

        for _ in range(self.n_trees):
            indeks_boot = eval_rng.integers(0, len(indeks_latih), size=len(indeks_latih))
            pohon = DecisionTreeCART(
                max_depth=self.max_depth,
                min_samples_split=self.min_samples_split,
                max_features=fitur_per_split,
                rng=eval_rng,
            )
            pohon.fit(X_latih[indeks_boot], y_latih[indeks_boot])
            _, pred_latih = pohon.apply_batch(X_latih)
            _, pred_uji = pohon.apply_batch(X_uji)
            for i, pred in enumerate(pred_latih):
                suara_latih[i, pred] += 1
            for i, pred in enumerate(pred_uji):
                suara_uji[i, pred] += 1

        y_pred_latih = (suara_latih[:, 1] >= suara_latih[:, 0]).astype(np.int64)
        y_pred_uji = (suara_uji[:, 1] >= suara_uji[:, 0]).astype(np.int64)

        tp = int(np.sum((y_pred_uji == 1) & (y_uji == 1)))
        tn = int(np.sum((y_pred_uji == 0) & (y_uji == 0)))
        fp = int(np.sum((y_pred_uji == 1) & (y_uji == 0)))
        fn = int(np.sum((y_pred_uji == 0) & (y_uji == 1)))

        akurasi_latih = round(float(np.mean(y_pred_latih == y_latih)) * 100.0, 2)
        akurasi_uji = round(((tp + tn) / len(y_uji)) * 100.0, 2) if len(y_uji) > 0 else 0.0
        presisi = round((tp / (tp + fp)) * 100.0, 2) if (tp + fp) > 0 else 0.0
        recall = round((tp / (tp + fn)) * 100.0, 2) if (tp + fn) > 0 else 0.0
        f1_score = round((2 * presisi * recall) / (presisi + recall), 2) if (presisi + recall) > 0 else 0.0

        return {
            "ratio": "70/30",
            "train_count": int(len(indeks_latih)),
            "test_count": int(len(indeks_uji)),
            "train_accuracy": akurasi_latih,
            "test_accuracy": akurasi_uji,
            "precision": presisi,
            "recall": recall,
            "f1_score": f1_score,
        }

    # =========================================================================
    # 3. SIKLUS CBR: RETRIEVE & REUSE
    # =========================================================================

    def _run_reuse_voting(
        self, query_vector: np.ndarray
    ) -> tuple[np.ndarray, int, int, list[dict[str, Any]]]:
        """Tahap REUSE: jalankan 15 pohon CART dan kumpulkan suara ('Yes' vs 'No')."""
        query_leaves = np.zeros(self.n_trees, dtype=np.int64)
        detail_pohon: list[dict[str, Any]] = []
        suara_yes = 0
        suara_no = 0

        for idx_pohon, pohon in enumerate(self.trees):
            leaf_id, prediksi, jalur = pohon.apply_single(query_vector)
            query_leaves[idx_pohon] = leaf_id
            kode_prediksi = "Yes" if prediksi == 1 else "No"
            if prediksi == 1:
                suara_yes += 1
            else:
                suara_no += 1

            detail_pohon.append(
                {
                    "tree_no": idx_pohon + 1,
                    "leaf_id": leaf_id,
                    "prediction": kode_prediksi,
                    "prediction_label": _diagnosis_label(kode_prediksi),
                    "path": jalur,
                }
            )

        return query_leaves, suara_yes, suara_no, detail_pohon

    def _compute_local_similarity_matrix(self, query_vector: np.ndarray) -> np.ndarray:
        """Hitung Local Similarity (s_i) setiap kasus terhadap kasus uji untuk 12 atribut.

        - Nominal : 1.0 jika nilai sama, 0.0 jika berbeda.
        - Numerik / Ordinal : 1.0 - |nilai_kasus - nilai_uji| / range_fitur.
        """
        assert self.X_train is not None
        local_sim_matrix = np.zeros_like(self.X_train, dtype=np.float64)

        for j in range(len(FEATURE_NAMES)):
            if j in NOMINAL_FEATURE_INDICES:
                local_sim_matrix[:, j] = (self.X_train[:, j] == query_vector[j]).astype(np.float64)
            else:
                selisih = np.abs(self.X_train[:, j] - query_vector[j])
                local_sim_matrix[:, j] = 1.0 - (selisih / self.feature_ranges[j])

        return np.clip(local_sim_matrix, 0.0, 1.0)

    def _normalized_weights(self) -> tuple[np.ndarray, float]:
        """Ambil vektor bobot w_i dari Gini Importance (fallback merata jika total <= 0)."""
        bobot = self.importance_weights
        total_bobot = float(np.sum(bobot))
        if total_bobot <= 0:
            bobot = np.ones(len(FEATURE_NAMES), dtype=np.float64) / len(FEATURE_NAMES)
            total_bobot = 1.0
        return bobot, total_bobot

    def _build_local_audit_rows(
        self,
        row_idx: int,
        query_case: dict[str, Any],
        query_vector: np.ndarray,
        local_sim_matrix: np.ndarray,
        bobot: np.ndarray,
    ) -> list[dict[str, Any]]:
        """Susun rincian audit kemiripan lokal 12 atribut untuk satu kasus historis."""
        assert self.X_train is not None
        kasus_basis = self.cases[row_idx]
        audit_rows: list[dict[str, Any]] = []

        for j, nama_fitur in enumerate(FEATURE_NAMES):
            sim_lokal = float(local_sim_matrix[row_idx, j])
            bobot_fitur = float(bobot[j])
            audit_rows.append(
                {
                    "feature": nama_fitur,
                    "type": _feature_type_label(nama_fitur),
                    "query_raw": query_case[nama_fitur],
                    "case_raw": kasus_basis[nama_fitur],
                    "query_enc": round(float(query_vector[j]), 2),
                    "case_enc": round(float(self.X_train[row_idx, j]), 2),
                    "range": round(float(self.feature_ranges[j]), 2),
                    "local_sim": round(sim_lokal, 4),
                    "weight": round(bobot_fitur, 4),
                    "weighted_sim": round(bobot_fitur * sim_lokal, 4),
                }
            )
        return audit_rows

    def diagnose_cbr(self, query_case: dict[str, Any], top_k: int = 5) -> dict[str, Any]:
        """Jalankan tahap Retrieve & Reuse CBR beserta rincian perhitungan manualnya."""
        assert self.case_leaves is not None and self.X_train is not None

        query_vector = encode_case(query_case)

        # --- REUSE: Penelusuran & Voting 15 Pohon CART ---
        query_leaves, suara_yes, suara_no, detail_pohon = self._run_reuse_voting(query_vector)
        diagnosis_akhir = "Yes" if suara_yes >= suara_no else "No"
        suara_menang = suara_yes if diagnosis_akhir == "Yes" else suara_no
        confidence_pct = round((suara_menang / self.n_trees) * 100.0, 2)

        # --- RETRIEVE 1: Random Forest Proximity (Leaf Co-occurrence) ---
        matriks_leaf_sama = self.case_leaves == query_leaves  # (jumlah_kasus, n_trees)
        jumlah_leaf_sama = np.sum(matriks_leaf_sama, axis=1)
        rf_proximity_pct = (jumlah_leaf_sama / self.n_trees) * 100.0

        # --- RETRIEVE 2: Local & Global Similarity Berbobot Gini Importance ---
        local_sim_matrix = self._compute_local_similarity_matrix(query_vector)
        bobot, total_bobot = self._normalized_weights()
        # Global Sim(X, Y) = (Sigma w_i * s_i / Sigma w_i) * 100%
        global_sim_pct = ((local_sim_matrix @ bobot) / total_bobot) * 100.0

        # Urutkan menurun berdasarkan Global Similarity (RF Proximity sebagai tie-breaker)
        skor_urut = global_sim_pct + (rf_proximity_pct * 1e-4)
        indeks_terbaik = np.argsort(-skor_urut)[:top_k]

        kasus_terambil: list[dict[str, Any]] = []
        for peringkat, idx in enumerate(indeks_terbaik, start=1):
            row_idx = int(idx)
            kasus_basis = self.cases[row_idx]
            pohon_yang_sama = [int(t + 1) for t in np.where(matriks_leaf_sama[row_idx])[0]]
            detail_lokal = self._build_local_audit_rows(
                row_idx=row_idx,
                query_case=query_case,
                query_vector=query_vector,
                local_sim_matrix=local_sim_matrix,
                bobot=bobot,
            )

            kasus_terambil.append(
                {
                    "rank": peringkat,
                    "PatientID": kasus_basis["PatientID"],
                    "Diagnosis": kasus_basis["Diagnosis"],
                    "Diagnosis_label": _diagnosis_label(kasus_basis["Diagnosis"]),
                    "matching_trees_count": int(jumlah_leaf_sama[row_idx]),
                    "total_trees": self.n_trees,
                    "matching_trees": pohon_yang_sama,
                    "rf_proximity_pct": round(float(rf_proximity_pct[row_idx]), 2),
                    "global_similarity_pct": round(float(global_sim_pct[row_idx]), 2),
                    "similarity_pct": round(float(global_sim_pct[row_idx]), 2),
                    "weight_sum": round(total_bobot, 4),
                    "weighted_sum": round(float(np.sum(local_sim_matrix[row_idx] * bobot)), 4),
                    "local_details": detail_lokal,
                    "attributes": {feat: kasus_basis[feat] for feat in FEATURE_NAMES},
                }
            )

        return {
            "diagnosis": diagnosis_akhir,
            "diagnosis_label": _diagnosis_label(diagnosis_akhir),
            "confidence_pct": confidence_pct,
            "encoded_input": {
                feat: round(float(query_vector[i]), 2) for i, feat in enumerate(FEATURE_NAMES)
            },
            "retrieve": {
                "method": "Random Forest Proximity (Leaf Co-occurrence)",
                "formula": "Similarity(X, Y) = (Jumlah Pohon dengan Leaf yang Sama / Total Pohon) × 100%",
                "total_cases_searched": len(self.cases),
                "total_trees": self.n_trees,
                "top_k": kasus_terambil,
                "feature_importances": self.feature_importances,
            },
            "reuse": {
                "method": "Random Forest Majority Voting",
                "formula": "Diagnosis = mode{ h_1(X), h_2(X), ..., h_T(X) }",
                "votes_yes": suara_yes,
                "votes_no": suara_no,
                "total_trees": self.n_trees,
                "tree_details": detail_pohon,
            },
        }
