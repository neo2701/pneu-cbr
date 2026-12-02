# Hitungan Manual CBR Pneumonia — Metode Random Forest (Pure NumPy)

Dokumen ini menjelaskan perhitungan manual siklus **Case-Based Reasoning (CBR)**: **Retrieve, Reuse, Revise, dan Retain** menggunakan algoritma **Random Forest** (dibangun dari nol dengan NumPy) pada dataset [pneumonia dataset (1).xlsx](file:///home/ney/projects/college/cbr/pneumonia%20dataset%20(1).xlsx) (sheet `cleaning data`, **573 kasus**, 12 atribut tanpa `Xray` dan `WBC_count`).

---

## 1. Kasus Uji Baru & Encoding Atribut

Misalkan terdapat pasien baru (**Kasus $X$**) dengan 12 atribut input:

| No | Atribut | Nilai Asli | Aturan Encoding | Nilai Numerik ($x_i$) |
| :-: | :--- | :--- | :--- | :-: |
| A | `Gender` | `F` | `F=0, M=1` | `0.0` |
| B | `Age` | `62` | Numerik | `62.0` |
| C | `Cough` | `Bloody` | `None=0, Dry=1, Wet=2, Bloody=3` | `3.0` |
| D | `Fever` | `High` | `None=0, Low=1, Moderate=2, High=3` | `3.0` |
| E | `Shortness_of_breath` | `Severe` | `None=0, Mild=1, Moderate=2, Severe=3` | `3.0` |
| F | `Chest_pain` | `Moderate` | `None=0, Mild=1, Moderate=2, Severe=3` | `2.0` |
| G | `Fatigue` | `Severe` | `None=0, Mild=1, Moderate=2, Severe=3` | `3.0` |
| H | `Confusion` | `Yes` | `No=0, Yes=1` | `1.0` |
| I | `Oxygen_saturation` | `88` | Numerik | `88.0` |
| J | `Crackles` | `Yes` | `No=0, Yes=1` | `1.0` |
| K | `Sputum_color` | `Green` | `Clear=0, Yellow=1, Green=2, Bloody=3` | `2.0` |
| L | `Temperature` | `40.2` | Numerik | `40.2` |

---

## 2. Pembentukan Pohon Keputusan (Gini Impurity)

Random Forest melatih $T = 15$ pohon keputusan CART menggunakan **Bootstrap Sampling** (573 sampel acak dengan pengembalian per pohon) dan **Random Feature Subspace** ($\lfloor \sqrt{12} \rfloor = 3$ fitur acak per node).

Rumus **Gini Impurity** pada suatu node:
$$G = 1 - \left(p_{\text{No}}^2 + p_{\text{Yes}}^2\right)$$

**Contoh pada Root Node Pohon #1** (dari 573 sampel bootstrap: `No = 222`, `Yes = 351`):
$$p_{\text{No}} = \frac{222}{573} = 0.3874, \quad p_{\text{Yes}} = \frac{351}{573} = 0.6126$$
$$G_{\text{root}} = 1 - (0.3874^2 + 0.6126^2) = 1 - (0.1501 + 0.3753) = 0.4747$$

Pemisahan terbaik dipilih berdasarkan **Gini Gain** terbesar:
$$\Delta G = G_{\text{parent}} - \left(\frac{N_L}{N} G_L + \frac{N_R}{N} G_R\right)$$

Pada Pohon #1, split terpilih adalah `Sputum_color <= 1.50 (Clear/Yellow)`. Karena Kasus $X$ memiliki `Sputum_color = Green (2.0 > 1.50)`, kasus masuk ke cabang kanan hingga mencapai **Leaf #10** dengan prediksi **`Yes` (Sakit Paru)**.

---

## 3. Tahap 1: RETRIEVE (*Local & Global Similarity* Berbobot Random Forest + *RF Proximity*)

Pada tahap **Retrieve**, digunakan pendekatan **Hybrid**:
1. **Local Similarity ($s_i$)** mengukur kemiripan per atribut antara Kasus Baru ($X$) dan Kasus Lama ($Y$):
   - **Numerik & Ordinal** (`Age`, `Oxygen_saturation`, `Temperature`, `Cough`, `Fever`, `Shortness_of_breath`, `Chest_pain`, `Fatigue`, `Sputum_color`):
     $$s_i(x_i, y_i) = 1 - \frac{|x_i - y_i|}{\text{range}_i}, \quad \text{range}_i = \max_i - \min_i$$
   - **Nominal/Biner** (`Gender`, `Confusion`, `Crackles`):
     $$s_i(x_i, y_i) = \begin{cases} 1, & \text{jika } x_i = y_i \\ 0, & \text{jika } x_i \neq y_i \end{cases}$$

2. **Global Similarity** menggabungkan seluruh *Local Similarity* menggunakan **bobot ($w_i$) dari Gini Feature Importance Random Forest**:
   $$\text{Global Sim}(X, Y) = \frac{\sum_{i=1}^{12} w_i \cdot s_i(x_i, y_i)}{\sum_{i=1}^{12} w_i} \times 100\%$$

3. **Random Forest Proximity (*Leaf Co-occurrence*)**:
   $$\text{RF Proximity}(X, Y) = \frac{1}{T} \sum_{t=1}^{T} \mathbb{I}\big(\text{leaf}_t(X) = \text{leaf}_t(Y)\big) \times 100\%$$

### Contoh Hitungan Manual Local & Global Similarity (Kasus $X$ vs `PNEU2253` — Rank #1)

| Atribut | Kasus $X$ | Kasus `PNEU2253` | Range | Local Sim ($s_i$) | Bobot RF ($w_i$) | $w_i \times s_i$ |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| `Gender` | F (`0`) | M (`1`) | Nominal | `0.0000` | `0.0000` | `0.0000` |
| `Age` | `62.0` | `22.0` | `87.0` | $1 - \frac{\|62-22\|}{87} = \mathbf{0.5402}$ | `0.0062` | `0.0033` |
| `Cough` | Bloody (`3`) | Bloody (`3`) | `3.0` | `1.0000` | `0.1964` | `0.1964` |
| `Fever` | High (`3`) | High (`3`) | `3.0` | `1.0000` | `0.1387` | `0.1387` |
| `Shortness_of_breath` | Severe (`3`) | Severe (`3`) | `3.0` | `1.0000` | `0.1760` | `0.1760` |
| `Chest_pain` | Moderate (`2`) | Moderate (`2`) | `3.0` | `1.0000` | `0.1760` | `0.1760` |
| `Fatigue` | Severe (`3`) | Severe (`3`) | `3.0` | `1.0000` | `0.1099` | `0.1099` |
| `Confusion` | Yes (`1`) | No (`0`) | Nominal | `0.0000` | `0.0001` | `0.0000` |
| `Oxygen_saturation` | `88.0` | `95.0` | `15.0` | $1 - \frac{\|88-95\|}{15} = \mathbf{0.5333}$ | `0.0039` | `0.0021` |
| `Crackles` | Yes (`1`) | No (`0`) | Nominal | `0.0000` | `0.0129` | `0.0000` |
| `Sputum_color` | Green (`2`) | Yellow (`1`) | `3.0` | $1 - \frac{\|2-1\|}{3} = \mathbf{0.6667}$ | `0.1502` | `0.1001` |
| `Temperature` | `40.2` | `36.8` | `8.0` | $1 - \frac{\|40.2-36.8\|}{8} = \mathbf{0.5750}$ | `0.0296` | `0.0170` |
| **Total** | | | | | **$\sum w_i = 1.0000$** | **$\sum w_i s_i = 0.9197$** |

$$\text{Global Sim}(X, \text{PNEU2253}) = \frac{0.9197}{1.0000} \times 100\% = \mathbf{91.97\%}$$

### Top-3 Kasus Paling Mirip Hasil Retrieve

| Rank | PatientID | Global Similarity | RF Proximity | Diagnosis Kasus Lama |
| :-: | :--- | :-: | :-: | :--- |
| 1 | `PNEU2253` | **91.97%** | `80.0%` (`12/15` pohon) | `Yes` (Sakit Paru) |
| 2 | `PNEU4313` | **89.88%** | `100.0%` (`15/15` pohon) | `Yes` (Sakit Paru) |
| 3 | `PNEU1927` | **88.97%** | `100.0%` (`15/15` pohon) | `Yes` (Sakit Paru) |

---

## 4. Tahap 2: REUSE (*Majority Voting*)

Setiap pohon $t \in \{1, \dots, 15\}$ menelusuri jalur keputusannya dan memberikan suara kelas (`Yes` atau `No`):

$$\hat{y} = \text{mode}\{h_1(X), h_2(X), \dots, h_{15}(X)\}$$

- **Pohon #1**: `Sputum_color = 2.0 > 1.50` → Leaf #10 → **`Yes`**
- **Pohon #2**: `Sputum_color = 2.0 > 1.50` → Leaf #10 → **`Yes`**
- ... *(berlaku hingga Pohon #15)*
- **Rekap Suara**: `Yes = 15 suara`, `No = 0 suara`
- **Confidence**: $\frac{15}{15} \times 100\% = \mathbf{100.0\%}$
- **Hasil Diagnosis Sistem**: **`Yes` — Sakit Paru (Pneumonia)**

---

## 5. Tahap 3: REVISE (Tabel Kasus Terdiagnosis)

Setiap kasus yang selesai didiagnosis oleh sistem otomatis masuk ke **Tabel Revise** dengan struktur kolom:

| No | Gender | Age | Cough | Fever | Shortness of breath | Chest pain | Fatigue | Confusion | O2 Sat | Crackles | Sputum color | Temp | Hasil Diagnosis | Action |
| :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :--- | :--- |
| 1 | F | 62 | Bloody | High | Severe | Moderate | Severe | Yes | 88 | Yes | Green | 40.2 | **Yes (Sakit Paru)** | Edit / Simpan / Delete |

- **Edit**: Mengubah nilai atribut atau mengoreksi diagnosis jika diperlukan validasi dokter.
- **Delete**: Menghapus baris jika kasus dibatalkan.
- **Simpan**: Menyetujui kasus untuk lanjut ke tahap **Retain**.

---

## 6. Tahap 4: RETAIN (Penyimpanan & Penghentian Siklus CBR)

Ketika tombol **Simpan** pada Tabel Revise ditekan:
1. Kasus baru disimpan ke **Basis Kasus** (`data/case_base.json`) dengan ID baru (misal `NEW0574`), sehingga jumlah baris basis kasus bertambah **+1 baris** (`573 → 574`).
2. Model **Random Forest (Pure NumPy)** dilatih ulang (*retrain*) menggunakan seluruh 574 kasus agar pengetahuan baru langsung aktif.
3. Status kasus berubah menjadi **Retained (Selesai)** dan **siklus CBR berhenti**.

