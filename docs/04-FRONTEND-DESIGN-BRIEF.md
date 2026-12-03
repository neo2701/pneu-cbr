# 04 — Frontend Design & Engineering Brief

Use this brief when designing or rebuilding the frontend so every CBR workflow, edge state, and accessibility requirement is satisfied.

---

## 1. Core Views & Responsibilities

### A. Overview (`/`)
- **Model & Dataset Metrics**: Display `total_cases`, 70/30 stratified split counts (`train_count`, `test_count`), `train_accuracy`, `test_accuracy`, `precision`, `recall`, `f1_score`, and `oob_accuracy` from `GET /api/meta`.
- **CBR 4R Pipeline**: Explain the sequential Retrieve → Reuse → Revise → Retain flow with direct links to each workspace and a live badge/shortcut when `pending` Revise items exist.
- **Gini Feature Importance**: Visualize all 12 `feature_importances` sorted descending so users see which symptoms/vitals drive Global Similarity weights ($w_i$).

### B. Diagnosis Workbench (`/diagnosis`)
- **Patient Intake Form**:
  - Group the 12 attributes logically (Demographics & Vitals, Respiratory Symptoms, Systemic & Physical Exam).
  - Include quick sample presets and a Reset control.
  - Validate numeric bounds (`Age` `0–120`, `Oxygen_saturation` `50–100`, `Temperature` `34.0–45.0`) inline before submitting.
  - Show live vital-sign / CURB-65 alerts as vitals change.
- **Verdict & Evidence Inspector**:
  - Show final diagnosis (`Sakit Paru (Pneumonia)` vs `Tidak Sakit Paru`), tree vote ratio (`votes_yes` vs `votes_no` out of `15`), `confidence_pct`, and the auto-created `revise_entry.id` with a link to `/revise`.
  - **Retrieve Tab**: Top-5 similar cases table (`Rank`, `PatientID`, `Global Similarity %`, `RF Proximity %`, `Diagnosis`). Expanding any row must show the 12-attribute `local_details` audit (`query_raw`, `case_raw`, `local_sim`, `weight`, `weighted_sim`, and `weighted_sum / weight_sum`).
  - **Reuse Tab**: Filterable 15-tree vote matrix (`All`, `Yes`, `No`). Selecting a tree must display its `leaf_id` and step-by-step Gini decision `path` (`feature_label`, `value`, `operator`, `threshold_display`, `gini`, `samples`, `class_counts`).

### C. Revise Queue (`/revise`)
- **Queue Management**: List items from `GET /api/revise` with status filter (`All`, `Pending/Revise`, `Retained`) and text search.
- **Edit / Clinician Override**: Open an edit drawer/modal to modify any of the 12 attributes or override `Diagnosis` (`Yes`/`No`), saving via `PUT /api/revise/{id}`.
- **Safe Delete**: Require explicit confirmation before calling `DELETE /api/revise/{id}` (must be keyboard-accessible).
- **Retain & Retrain**: Trigger `POST /api/revise/{id}/retain` (disabled once `status === "Retained"`), show retraining progress, and surface the newly assigned `PatientID` (`NEWxxxx`), updated `total_cases` (`+1`), and refreshed `train_accuracy` / `oob_accuracy`. Refresh global `meta` and `revise` state afterward.

### D. Case Base Archive (`/cases`)
- **Browse & Filter**: Fetch cases from `GET /api/cases` (newest first so retained `NEWxxxx` rows appear at the top). Support search by `PatientID`/attributes, filters (`Diagnosis`, `Gender`, `Crackles`), and pagination (`25 / 50 / 100` rows per page).
- **Case Detail & Export**: Allow inspecting all 12 attributes of any historical patient in a drawer/modal, and exporting the currently filtered list to CSV.

---

## 2. Required UI States

Every route must explicitly handle:
1. **Initial / Empty State**: Pre-diagnosis readiness guidance on `/diagnosis`; empty queue guide on `/revise`; zero-match filter state with a Reset Filter action on `/revise` and `/cases`.
2. **Loading State**: Non-blocking indicators during initial `/api/meta` fetch, `POST /api/diagnose`, and `POST .../retain` retraining.
3. **Validation Error State**: Field-level `aria-invalid` messages for out-of-range numeric inputs (`Age`, `SpO₂`, `Temperature`) without discarding form state.
4. **API / Network Error State**: Clear `role="alert"` error banner with a retry button when backend requests fail (`4xx`/`5xx` or offline).

---

## 3. Accessibility & Responsive Standards

- **Keyboard Accessibility**:
  - Skip-to-content link, logical `Tab` order, visible `:focus-visible` rings.
  - Segmented categorical/ordinal controls implemented as ARIA `radiogroup` / `radio` with `ArrowLeft`/`ArrowRight` navigation, or native accessible controls.
  - Modals/drawers must trap focus, close on `Escape`, restore focus to the trigger on close, and contain scroll (`overscroll-behavior: contain`).
  - Dynamic verdicts and vital alerts announced via `aria-live="polite"`.
- **Responsive Layout**:
  - Desktop (`>= 1024px` / `1280px`) split workbenches and persistent navigation; mobile (`390px`) collapsible navigation drawer, stacked intake/result panes, and horizontally scrollable dense data tables without page-level horizontal overflow.
- **Motion & Polish**:
  - Respect `@media (prefers-reduced-motion: reduce)`.
  - Gate hover-only effects under `@media (hover: hover)` so touch devices do not stick in hover state.

