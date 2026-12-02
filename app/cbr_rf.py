"""Pure NumPy Random Forest implementation for Pneumonia CBR (Retrieve, Reuse, Retain)."""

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


@dataclass
class TreeNode:
    """Node in a CART binary decision tree."""

    samples: int
    class_counts: list[int]  # [count_no, count_yes]
    gini: float
    prediction: int
    feature_idx: int | None = None
    threshold: float | None = None
    left: TreeNode | None = None
    right: TreeNode | None = None
    leaf_id: int | None = None


class DecisionTreeCART:
    """CART Decision Tree classifier built from scratch with NumPy."""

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
        n = y.shape[0]
        if n == 0:
            return 0.0
        p1 = np.sum(y == 1) / n
        p0 = 1.0 - p1
        return float(1.0 - (p0 * p0 + p1 * p1))

    def fit(self, X: np.ndarray, y: np.ndarray) -> DecisionTreeCART:
        """Fit CART decision tree on (X, y)."""
        self._next_leaf_id = 0
        self.feature_importances_ = np.zeros(X.shape[1], dtype=np.float64)
        self.root = self._build_tree(X, y, depth=0)
        total = np.sum(self.feature_importances_)
        if total > 0:
            self.feature_importances_ /= total
        return self

    def _best_split(
        self, X: np.ndarray, y: np.ndarray, parent_gini: float
    ) -> tuple[int | None, float | None, float]:
        n_samples, n_features = X.shape
        k = self.max_features if self.max_features is not None else n_features
        feat_indices = self.rng.choice(n_features, size=min(k, n_features), replace=False)

        best_gain = 0.0
        best_feat: int | None = None
        best_thresh: float | None = None

        for feat_idx in feat_indices:
            col = X[:, feat_idx]
            unique_vals = np.unique(col)
            if unique_vals.shape[0] <= 1:
                continue
            thresholds = (unique_vals[:-1] + unique_vals[1:]) / 2.0

            for thresh in thresholds:
                left_mask = col <= thresh
                n_left = int(np.sum(left_mask))
                n_right = n_samples - n_left
                if n_left == 0 or n_right == 0:
                    continue

                g_left = self._gini_impurity(y[left_mask])
                g_right = self._gini_impurity(y[~left_mask])
                weighted_gini = (n_left / n_samples) * g_left + (n_right / n_samples) * g_right
                gain = parent_gini - weighted_gini

                if gain > best_gain:
                    best_gain = gain
                    best_feat = int(feat_idx)
                    best_thresh = float(thresh)

        return best_feat, best_thresh, best_gain

    def _build_tree(self, X: np.ndarray, y: np.ndarray, depth: int) -> TreeNode:
        n_samples = y.shape[0]
        count_yes = int(np.sum(y == 1))
        count_no = n_samples - count_yes
        gini = self._gini_impurity(y)
        prediction = 1 if count_yes >= count_no else 0

        is_pure = count_yes == 0 or count_no == 0
        if depth >= self.max_depth or n_samples < self.min_samples_split or is_pure:
            leaf_id = self._next_leaf_id
            self._next_leaf_id += 1
            return TreeNode(
                samples=n_samples,
                class_counts=[count_no, count_yes],
                gini=gini,
                prediction=prediction,
                leaf_id=leaf_id,
            )

        best_feat, best_thresh, best_gain = self._best_split(X, y, gini)
        if best_feat is None or best_thresh is None or best_gain <= 1e-9:
            leaf_id = self._next_leaf_id
            self._next_leaf_id += 1
            return TreeNode(
                samples=n_samples,
                class_counts=[count_no, count_yes],
                gini=gini,
                prediction=prediction,
                leaf_id=leaf_id,
            )

        self.feature_importances_[best_feat] += n_samples * best_gain
        left_mask = X[:, best_feat] <= best_thresh
        left_child = self._build_tree(X[left_mask], y[left_mask], depth + 1)
        right_child = self._build_tree(X[~left_mask], y[~left_mask], depth + 1)

        return TreeNode(
            samples=n_samples,
            class_counts=[count_no, count_yes],
            gini=gini,
            prediction=prediction,
            feature_idx=best_feat,
            threshold=best_thresh,
            left=left_child,
            right=right_child,
        )

    def apply_single(self, x: np.ndarray) -> tuple[int, int, list[dict[str, Any]]]:
        """Trace a single sample through the tree, returning (leaf_id, prediction, decision_path)."""
        node = self.root
        path: list[dict[str, Any]] = []
        while node is not None and node.leaf_id is None:
            feat_idx = node.feature_idx
            thresh = node.threshold
            assert feat_idx is not None and thresh is not None
            val = float(x[feat_idx])
            feat_name = FEATURE_NAMES[feat_idx]
            go_left = val <= thresh
            path.append(
                {
                    "feature": feat_name,
                    "feature_label": FEATURE_LABELS_ID[feat_name],
                    "value": round(val, 2),
                    "operator": "<=" if go_left else ">",
                    "threshold": round(thresh, 2),
                    "threshold_display": format_threshold_hint(feat_name, thresh),
                    "gini": round(node.gini, 4),
                    "samples": node.samples,
                    "class_counts": {"No": node.class_counts[0], "Yes": node.class_counts[1]},
                }
            )
            node = node.left if go_left else node.right

        assert node is not None and node.leaf_id is not None
        return node.leaf_id, node.prediction, path

    def apply_batch(self, X: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
        """Return (leaf_ids, predictions) arrays for a batch X."""
        n = X.shape[0]
        leaves = np.zeros(n, dtype=np.int64)
        preds = np.zeros(n, dtype=np.int64)
        for i in range(n):
            leaf_id, pred, _ = self.apply_single(X[i])
            leaves[i] = leaf_id
            preds[i] = pred
        return leaves, preds


class RandomForestCBR:
    """Case-Based Reasoning engine powered by pure NumPy Random Forest."""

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
        self.case_leaves: np.ndarray | None = None  # shape: (n_cases, n_trees)
        self.feature_importances: dict[str, float] = {}
        self.importance_weights: np.ndarray = np.ones(len(FEATURE_NAMES), dtype=np.float64)
        self.feature_ranges: np.ndarray = np.ones(len(FEATURE_NAMES), dtype=np.float64)
        self.oob_accuracy: float = 0.0
        self.train_accuracy: float = 0.0
        self.split_eval: dict[str, Any] = {}

    def fit(self, cases: list[dict[str, Any]]) -> None:
        """Train Random Forest on the case base and precompute leaf indices for Retrieve."""
        self.cases = cases
        X, y = encode_dataset(cases)
        self.X_train = X
        self.y_train = y
        n_samples, n_features = X.shape
        max_features = max(1, int(np.sqrt(n_features)))

        rng = np.random.default_rng(self.random_state)
        self.trees = []
        oob_votes = np.zeros((n_samples, 2), dtype=np.int64)
        importance_sum = np.zeros(n_features, dtype=np.float64)

        for _ in range(self.n_trees):
            boot_idx = rng.integers(0, n_samples, size=n_samples)
            oob_mask = np.ones(n_samples, dtype=bool)
            oob_mask[boot_idx] = False

            tree = DecisionTreeCART(
                max_depth=self.max_depth,
                min_samples_split=self.min_samples_split,
                max_features=max_features,
                rng=rng,
            )
            tree.fit(X[boot_idx], y[boot_idx])
            self.trees.append(tree)
            importance_sum += tree.feature_importances_

            if np.any(oob_mask):
                _, oob_preds = tree.apply_batch(X[oob_mask])
                oob_indices = np.where(oob_mask)[0]
                for idx, pred in zip(oob_indices, oob_preds):
                    oob_votes[idx, pred] += 1

        # Feature importances averaged across all trees (used as weights w_i for Global Similarity)
        imp_norm = importance_sum / self.n_trees if self.n_trees > 0 else importance_sum
        self.importance_weights = imp_norm.copy()
        self.feature_importances = {
            FEATURE_NAMES[i]: round(float(imp_norm[i]) * 100.0, 2)
            for i in range(n_features)
        }

        # Feature ranges (max - min) for Local Similarity normalization
        ranges = np.max(X, axis=0) - np.min(X, axis=0)
        self.feature_ranges = np.where(ranges > 0, ranges, 1.0)

        # Precompute leaf matrix (n_cases x n_trees) for fast Random Forest Proximity Retrieve
        leaf_matrix = np.zeros((n_samples, self.n_trees), dtype=np.int64)
        train_votes = np.zeros((n_samples, 2), dtype=np.int64)
        for t_idx, tree in enumerate(self.trees):
            leaves, preds = tree.apply_batch(X)
            leaf_matrix[:, t_idx] = leaves
            for i, pred in enumerate(preds):
                train_votes[i, pred] += 1

        self.case_leaves = leaf_matrix

        # Accuracy metrics
        train_preds = (train_votes[:, 1] >= train_votes[:, 0]).astype(np.int64)
        self.train_accuracy = round(float(np.mean(train_preds == y)) * 100.0, 2)

        has_oob = np.sum(oob_votes, axis=1) > 0
        if np.any(has_oob):
            oob_preds = (oob_votes[has_oob, 1] >= oob_votes[has_oob, 0]).astype(np.int64)
            self.oob_accuracy = round(float(np.mean(oob_preds == y[has_oob])) * 100.0, 2)
        else:
            self.oob_accuracy = self.train_accuracy

        self.split_eval = self._evaluate_70_30_split(X, y)

    def _evaluate_70_30_split(self, X: np.ndarray, y: np.ndarray) -> dict[str, Any]:
        """Evaluate model performance using a stratified 70% training / 30% testing split."""
        rng = np.random.default_rng(self.random_state)
        idx_0 = np.where(y == 0)[0]
        idx_1 = np.where(y == 1)[0]
        rng.shuffle(idx_0)
        rng.shuffle(idx_1)

        n0_tr = int(len(idx_0) * 0.70)
        n1_tr = int(len(idx_1) * 0.70)
        tr_idx = np.concatenate([idx_0[:n0_tr], idx_1[:n1_tr]])
        te_idx = np.concatenate([idx_0[n0_tr:], idx_1[n1_tr:]])

        X_tr, y_tr = X[tr_idx], y[tr_idx]
        X_te, y_te = X[te_idx], y[te_idx]
        n_features = X.shape[1]
        max_features = max(1, int(np.sqrt(n_features)))

        eval_rng = np.random.default_rng(self.random_state)
        tr_votes = np.zeros((len(tr_idx), 2), dtype=np.int64)
        te_votes = np.zeros((len(te_idx), 2), dtype=np.int64)

        for _ in range(self.n_trees):
            boot_idx = eval_rng.integers(0, len(tr_idx), size=len(tr_idx))
            tree = DecisionTreeCART(
                max_depth=self.max_depth,
                min_samples_split=self.min_samples_split,
                max_features=max_features,
                rng=eval_rng,
            )
            tree.fit(X_tr[boot_idx], y_tr[boot_idx])
            _, p_tr = tree.apply_batch(X_tr)
            _, p_te = tree.apply_batch(X_te)
            for i, p in enumerate(p_tr):
                tr_votes[i, p] += 1
            for i, p in enumerate(p_te):
                te_votes[i, p] += 1

        y_tr_pred = (tr_votes[:, 1] >= tr_votes[:, 0]).astype(np.int64)
        y_te_pred = (te_votes[:, 1] >= te_votes[:, 0]).astype(np.int64)

        tp = int(np.sum((y_te_pred == 1) & (y_te == 1)))
        tn = int(np.sum((y_te_pred == 0) & (y_te == 0)))
        fp = int(np.sum((y_te_pred == 1) & (y_te == 0)))
        fn = int(np.sum((y_te_pred == 0) & (y_te == 1)))

        tr_acc = round(float(np.mean(y_tr_pred == y_tr)) * 100.0, 2)
        te_acc = round(((tp + tn) / len(y_te)) * 100.0, 2) if len(y_te) > 0 else 0.0
        prec = round((tp / (tp + fp)) * 100.0, 2) if (tp + fp) > 0 else 0.0
        rec = round((tp / (tp + fn)) * 100.0, 2) if (tp + fn) > 0 else 0.0
        f1 = round((2 * prec * rec) / (prec + rec), 2) if (prec + rec) > 0 else 0.0

        return {
            "ratio": "70/30",
            "train_count": int(len(tr_idx)),
            "test_count": int(len(te_idx)),
            "train_accuracy": tr_acc,
            "test_accuracy": te_acc,
            "precision": prec,
            "recall": rec,
            "f1_score": f1,
        }

    def diagnose_cbr(self, query_case: dict[str, Any], top_k: int = 5) -> dict[str, Any]:
        """Run Retrieve + Reuse with full manual calculation breakdown."""
        assert self.case_leaves is not None and self.X_train is not None

        x_vec = encode_case(query_case)
        query_leaves = np.zeros(self.n_trees, dtype=np.int64)
        tree_details: list[dict[str, Any]] = []
        votes_yes = 0
        votes_no = 0

        for t_idx, tree in enumerate(self.trees):
            leaf_id, pred, path = tree.apply_single(x_vec)
            query_leaves[t_idx] = leaf_id
            if pred == 1:
                votes_yes += 1
            else:
                votes_no += 1
            tree_details.append(
                {
                    "tree_no": t_idx + 1,
                    "leaf_id": leaf_id,
                    "prediction": "Yes" if pred == 1 else "No",
                    "prediction_label": "Sakit Paru (Pneumonia)" if pred == 1 else "Tidak Sakit Paru",
                    "path": path,
                }
            )

        # RETRIEVE 1: Random Forest Proximity = mean(leaf_t(X) == leaf_t(Y))
        matches_matrix = self.case_leaves == query_leaves  # (n_cases, n_trees)
        match_counts = np.sum(matches_matrix, axis=1)
        proximities = (match_counts / self.n_trees) * 100.0

        # RETRIEVE 2: Local & Global Similarity (weighted by RF Feature Importance)
        nominal_indices = {
            FEATURE_NAMES.index("Gender"),
            FEATURE_NAMES.index("Confusion"),
            FEATURE_NAMES.index("Crackles"),
        }
        local_sim_matrix = np.zeros_like(self.X_train, dtype=np.float64)
        for j in range(len(FEATURE_NAMES)):
            if j in nominal_indices:
                local_sim_matrix[:, j] = (self.X_train[:, j] == x_vec[j]).astype(np.float64)
            else:
                local_sim_matrix[:, j] = 1.0 - (
                    np.abs(self.X_train[:, j] - x_vec[j]) / self.feature_ranges[j]
                )
        local_sim_matrix = np.clip(local_sim_matrix, 0.0, 1.0)

        weights = self.importance_weights
        weight_sum = float(np.sum(weights))
        if weight_sum <= 0:
            weights = np.ones(len(FEATURE_NAMES), dtype=np.float64) / len(FEATURE_NAMES)
            weight_sum = 1.0
        global_sims = ((local_sim_matrix @ weights) / weight_sum) * 100.0

        # Sort by Global Similarity descending (with RF Proximity as tie-breaker)
        sort_score = global_sims + (proximities * 1e-4)
        top_indices = np.argsort(-sort_score)[:top_k]

        retrieved_cases: list[dict[str, Any]] = []
        for rank, idx in enumerate(top_indices, start=1):
            i_row = int(idx)
            c = self.cases[i_row]
            matching_trees = [int(t + 1) for t in np.where(matches_matrix[i_row])[0]]
            local_details: list[dict[str, Any]] = []
            for j, feat in enumerate(FEATURE_NAMES):
                s_local = float(local_sim_matrix[i_row, j])
                w_val = float(weights[j])
                local_details.append(
                    {
                        "feature": feat,
                        "type": "Nominal" if j in nominal_indices else ("Numerik" if feat in NUMERIC_FEATURES else "Ordinal"),
                        "query_raw": query_case[feat],
                        "case_raw": c[feat],
                        "query_enc": round(float(x_vec[j]), 2),
                        "case_enc": round(float(self.X_train[i_row, j]), 2),
                        "range": round(float(self.feature_ranges[j]), 2),
                        "local_sim": round(s_local, 4),
                        "weight": round(w_val, 4),
                        "weighted_sim": round(w_val * s_local, 4),
                    }
                )

            retrieved_cases.append(
                {
                    "rank": rank,
                    "PatientID": c["PatientID"],
                    "Diagnosis": c["Diagnosis"],
                    "Diagnosis_label": "Sakit Paru (Pneumonia)" if c["Diagnosis"] == "Yes" else "Tidak Sakit Paru",
                    "matching_trees_count": int(match_counts[i_row]),
                    "total_trees": self.n_trees,
                    "matching_trees": matching_trees,
                    "rf_proximity_pct": round(float(proximities[i_row]), 2),
                    "global_similarity_pct": round(float(global_sims[i_row]), 2),
                    "similarity_pct": round(float(global_sims[i_row]), 2),
                    "weight_sum": round(weight_sum, 4),
                    "weighted_sum": round(float(np.sum(local_sim_matrix[i_row] * weights)), 4),
                    "local_details": local_details,
                    "attributes": {feat: c[feat] for feat in FEATURE_NAMES},
                }
            )

        # REUSE: Majority Voting across all trees
        final_pred = "Yes" if votes_yes >= votes_no else "No"
        winning_votes = votes_yes if final_pred == "Yes" else votes_no
        confidence_pct = round((winning_votes / self.n_trees) * 100.0, 2)

        return {
            "diagnosis": final_pred,
            "diagnosis_label": "Sakit Paru (Pneumonia)" if final_pred == "Yes" else "Tidak Sakit Paru",
            "confidence_pct": confidence_pct,
            "encoded_input": {feat: round(float(x_vec[i]), 2) for i, feat in enumerate(FEATURE_NAMES)},
            "retrieve": {
                "method": "Random Forest Proximity (Leaf Co-occurrence)",
                "formula": "Similarity(X, Y) = (Jumlah Pohon dengan Leaf yang Sama / Total Pohon) × 100%",
                "total_cases_searched": len(self.cases),
                "total_trees": self.n_trees,
                "top_k": retrieved_cases,
                "feature_importances": self.feature_importances,
            },
            "reuse": {
                "method": "Random Forest Majority Voting",
                "formula": "Diagnosis = mode{ h_1(X), h_2(X), ..., h_T(X) }",
                "votes_yes": votes_yes,
                "votes_no": votes_no,
                "total_trees": self.n_trees,
                "tree_details": tree_details,
            },
        }

