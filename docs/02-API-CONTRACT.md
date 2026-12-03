# 02 — Backend API Contract

All endpoints are served under `/api/*` by FastAPI (`app/main.py`). Requests and responses use `application/json`.

---

## 1. Endpoints Summary

| Method | Path | Purpose |
| :--- | :--- | :--- |
| `GET` | `/api/meta` | Model metadata, 70/30 split evaluation, feature importances |
| `POST` | `/api/diagnose` | Run Retrieve + Reuse on 12 patient attributes & queue in Revise |
| `GET` | `/api/revise` | List all cases in the Revise queue |
| `PUT` | `/api/revise/{case_id}` | Update attributes or clinician `Diagnosis` override on a Revise item |
| `DELETE` | `/api/revise/{case_id}` | Remove an item from the Revise queue |
| `POST` | `/api/revise/{case_id}/retain` | Commit Revise item to Case Base (`+1` row) & retrain Random Forest |
| `GET` | `/api/cases?limit=100&offset=0` | Paginated Case Base records (newest first) |

---

## 2. Request Payloads (Pydantic Schemas)

### `CaseInput` (`POST /api/diagnose`)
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
Validation errors return HTTP `422` with FastAPI's `{ "detail": [...] }` structure.

### `ReviseUpdate` (`PUT /api/revise/{case_id}`)
Same 12 fields as `CaseInput`, plus:
```json
{
  "Diagnosis": "Yes"
}
```
Allowed values: `"Yes"` or `"No"`.

---

## 3. Response Shapes & TypeScript Interfaces

### `GET /api/meta`
```ts
export interface MetaResponse {
  total_cases: number;
  n_trees: number;              // 15
  train_accuracy: number;       // 0–100 (%)
  oob_accuracy: number;         // 0–100 (%)
  split_eval: {
    ratio: string;              // "70/30"
    train_count: number;
    test_count: number;
    train_accuracy: number;
    test_accuracy: number;
    precision: number;
    recall: number;
    f1_score: number;
  };
  features: string[];           // Ordered 12 feature keys
  feature_importances: Record<string, number>; // Feature -> percentage (0–100)
}
```

### `POST /api/diagnose`
```ts
export interface DiagnoseResponse {
  cbr: {
    diagnosis: 'Yes' | 'No';
    diagnosis_label: string;    // "Sakit Paru (Pneumonia)" | "Tidak Sakit Paru"
    confidence_pct: number;     // 0–100
    encoded_input: Record<string, number>;
    retrieve: {
      method: string;
      formula: string;
      total_cases_searched: number;
      total_trees: number;
      top_k: RetrievedCase[];   // 5 items
      feature_importances: Record<string, number>;
    };
    reuse: {
      method: string;
      formula: string;
      votes_yes: number;
      votes_no: number;
      total_trees: number;      // 15
      tree_details: TreeDetail[];
    };
  };
  revise_entry: ReviseItem;
  message: string;
}

export interface RetrievedCase {
  rank: number;
  PatientID: string;
  Diagnosis: 'Yes' | 'No';
  Diagnosis_label: string;
  matching_trees_count: number;
  total_trees: number;
  matching_trees: number[];     // 1-indexed tree numbers, e.g. [1, 2, 4, ...]
  rf_proximity_pct: number;
  global_similarity_pct: number;
  similarity_pct: number;
  weight_sum: number;
  weighted_sum: number;
  local_details: {
    feature: string;
    type: 'Nominal' | 'Numerik' | 'Ordinal'; // Note: "Numerik" in Indonesian
    query_raw: string | number;
    case_raw: string | number;
    query_enc: number;
    case_enc: number;
    range: number;
    local_sim: number;
    weight: number;
    weighted_sim: number;
  }[];
  attributes: CaseInput;
}

export interface TreeDetail {
  tree_no: number;              // 1..15
  leaf_id: number;
  prediction: 'Yes' | 'No';
  prediction_label: string;
  path: {
    feature: string;
    feature_label: string;
    value: number;
    operator: '<=' | '>';
    threshold: number;
    threshold_display: string;
    gini: number;
    samples: number;
    class_counts: { No: number; Yes: number };
  }[];
}
```

### `GET /api/revise`, `PUT /api/revise/{case_id}`, `DELETE /api/revise/{case_id}`
```ts
export interface ReviseItem extends CaseInput {
  id: string;                   // 8-char UUID prefix
  created_at: string;           // "YYYY-MM-DD HH:MM:SS"
  status: 'Revise' | 'Retained' | string;
  retained_patient_id: string | null;
  confidence_pct: number;
  Diagnosis: 'Yes' | 'No';
}
```
- `GET /api/revise` returns `{ items: ReviseItem[] }`.
- `PUT /api/revise/{case_id}` returns `{ item: ReviseItem, message: string }` (or `404` if not found).
- `DELETE /api/revise/{case_id}` returns `{ message: string }` (or `404` if not found).

### `POST /api/revise/{case_id}/retain`
```ts
export interface RetainResponse {
  revise_item: ReviseItem;
  retained_case: CaseRecord;
  total_cases: number;
  oob_accuracy: number;
  train_accuracy: number;
  cbr_status: 'STOPPED_RETAINED';
  message: string;
}
```
If `case_id` is not found, returns `404` with `{ "detail": "Kasus tidak ditemukan di Tabel Revise." }`.

### `GET /api/cases?limit=100&offset=0`
```ts
export interface CaseRecord extends CaseInput {
  PatientID: string;            // e.g. "PNEU7601" or "NEW0574"
  Diagnosis: 'Yes' | 'No';
}

export interface CasesResponse {
  total: number;
  items: CaseRecord[];          // Returned newest-first (reversed from storage)
}
```

