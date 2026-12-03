# 03 — Clinical Domain, Features & Validation Rules

## 1. The 12 Clinical Attributes (`app/preprocessing.py`)

The dataset (`pneumonia dataset (1).xlsx`, sheet `cleaning data`) intentionally **excludes `Xray` and `WBC_count`** so diagnosis relies solely on rapid clinical intake and physical exam findings.

| # | API Key | Indonesian Clinical Label | Type | Allowed Values / Bounds | Numeric Encoding |
| :-: | :--- | :--- | :--- | :--- | :--- |
| 1 | `Gender` | Jenis Kelamin | Nominal | `"F"`, `"M"` | `F=0, M=1` |
| 2 | `Age` | Usia (Tahun) | Numeric | `0` – `120` | Continuous |
| 3 | `Cough` | Batuk | Ordinal | `"None"`, `"Dry"`, `"Wet"`, `"Bloody"` | `0, 1, 2, 3` |
| 4 | `Fever` | Demam | Ordinal | `"None"`, `"Low"`, `"Moderate"`, `"High"` | `0, 1, 2, 3` |
| 5 | `Shortness_of_breath` | Sesak Napas | Ordinal | `"None"`, `"Mild"`, `"Moderate"`, `"Severe"` | `0, 1, 2, 3` |
| 6 | `Chest_pain` | Nyeri Dada | Ordinal | `"None"`, `"Mild"`, `"Moderate"`, `"Severe"` | `0, 1, 2, 3` |
| 7 | `Fatigue` | Kelelahan | Ordinal | `"None"`, `"Mild"`, `"Moderate"`, `"Severe"` | `0, 1, 2, 3` |
| 8 | `Confusion` | Linglung / Disorientasi | Nominal | `"No"`, `"Yes"` | `No=0, Yes=1` |
| 9 | `Oxygen_saturation` | Saturasi Oksigen (%) | Numeric | `50` – `100` | Continuous |
| 10 | `Crackles` | Suara Napas Ronki (Crackles) | Nominal | `"No"`, `"Yes"` | `No=0, Yes=1` |
| 11 | `Sputum_color` | Warna Dahak | Ordinal | `"Clear"`, `"Yellow"`, `"Green"`, `"Bloody"` | `0, 1, 2, 3` |
| 12 | `Temperature` | Suhu Tubuh (°C) | Numeric | `34.0` – `45.0` | Continuous |

Target label in Case Base & Revise:
- `Diagnosis`: `"Yes"` (`Sakit Paru (Pneumonia)`) or `"No"` (`Tidak Sakit Paru`).

---

## 2. Live Clinical Triage / CURB-65 Alert Thresholds (Frontend UX)

To give clinicians immediate feedback while entering vitals, surface non-blocking clinical alerts when:
- `Oxygen_saturation < 90`: Critical hypoxemia (`SpO₂ < 90%`)
- `90 <= Oxygen_saturation < 94`: Oxygen desaturation warning (`SpO₂ < 94%`)
- `Temperature >= 39.0`: High fever / hyperpyrexia
- `38.0 <= Temperature < 39.0`: Clinical fever
- `Temperature < 35.5`: Hypothermia
- `Confusion === "Yes"`: New-onset confusion (CURB-65 risk factor)
- `Age >= 65`: Elderly risk factor (CURB-65)

---

## 3. Realistic Sample Presets for Testing & Quick Intake

1. **High-Risk Pneumonia (Expected: `Yes`)**
   ```json
   {
     "Gender": "F",
     "Age": 62,
     "Cough": "Bloody",
     "Fever": "High",
     "Shortness_of_breath": "Severe",
     "Chest_pain": "Moderate",
     "Fatigue": "Severe",
     "Confusion": "Yes",
     "Oxygen_saturation": 88,
     "Crackles": "Yes",
     "Sputum_color": "Green",
     "Temperature": 40.2
   }
   ```

2. **Pediatric Acute Case (matches `PNEU4784` pattern in Case Base)**
   ```json
   {
     "Gender": "M",
     "Age": 5,
     "Cough": "Wet",
     "Fever": "High",
     "Shortness_of_breath": "Moderate",
     "Chest_pain": "Severe",
     "Fatigue": "Mild",
     "Confusion": "No",
     "Oxygen_saturation": 93,
     "Crackles": "Yes",
     "Sputum_color": "Green",
     "Temperature": 40.6
   }
   ```

3. **Mild / Non-Pneumonia (Expected: `No`)**
   ```json
   {
     "Gender": "M",
     "Age": 26,
     "Cough": "Dry",
     "Fever": "None",
     "Shortness_of_breath": "None",
     "Chest_pain": "None",
     "Fatigue": "Mild",
     "Confusion": "No",
     "Oxygen_saturation": 98,
     "Crackles": "No",
     "Sputum_color": "Clear",
     "Temperature": 36.7
   }
   ```

---

## 4. Language & Terminology Conventions

Backend responses (`diagnosis_label`, `message`, `FEATURE_LABELS_ID`, HTTP `404` details) are written in **Indonesian**. Keep UI copy consistent in Indonesian clinical terminology while preserving standard clinical abbreviations (`SpO₂`, `CURB-65`, `CART`, `OOB`, `CBR 4R`: `Retrieve`, `Reuse`, `Revise`, `Retain`).

