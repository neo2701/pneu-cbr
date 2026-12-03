# 01 — System Overview: Pneumonia CBR (Random Forest)

This project is a **Clinical Decision Support System (CDSS)** for diagnosing **Pneumonia** using **Case-Based Reasoning (CBR 4R)** powered by a pure-NumPy **Random Forest** classifier.

> For a mathematical walkthrough of the algorithm and manual calculations, see [HITUNGAN_MANUAL_CBR_RF.md](../HITUNGAN_MANUAL_CBR_RF.md).

---

## 1. Repository Structure

```text
cbr/
├── app/                         # FastAPI backend (DO NOT break API contract)
│   ├── main.py                  # FastAPI routes, Pydantic models, SPA static serving
│   ├── cbr_rf.py                # DecisionTreeCART + RandomForestCBR (pure NumPy)
│   ├── preprocessing.py         # 12 clinical features, encodings, Excel loader
│   └── storage.py               # JSON persistence for case_base & revise_cases
├── data/
│   ├── case_base.json           # Active Case Base (573 initial cases + retained NEWxxxx cases)
│   └── revise_cases.json        # Revise queue (diagnosed cases awaiting review/retain)
├── frontend/                    # Frontend source (Vite + React + TypeScript)
│   └── vite.config.ts           # Builds production bundle to ../static/dist
├── static/
│   └── dist/                    # Built SPA served by FastAPI (index.html + /assets/*)
├── pneumonia dataset (1).xlsx   # Source dataset ("cleaning data" sheet)
└── requirements.txt             # fastapi, uvicorn, openpyxl, numpy
```

---

## 2. How the Backend & Frontend Connect

1. **Production Serving (`app/main.py`)**:
   - FastAPI serves the built SPA from `static/dist/index.html` for routes `/`, `/diagnosis`, `/revise`, and `/cases`, and mounts `static/dist/assets` at `/assets`.
   - When building the frontend (`npm run build` in `frontend/`), Vite outputs directly to `../static/dist`.
2. **Local Development**:
   - Backend runs on `http://127.0.0.1:8000` (`uvicorn app.main:app --reload`).
   - Vite dev server runs on `http://localhost:5173` and proxies `/api/*` requests to `http://127.0.0.1:8000`.

---

## 3. The CBR 4R Cycle & Random Forest Engine

At startup (`@app.on_event("startup")`), `RandomForestCBR` loads `data/case_base.json` and trains **15 CART decision trees** (`n_trees=15`, `max_depth=6`, `min_samples_split=5`, `random_state=42`) using bootstrap sampling and random feature subspace (`sqrt(12) = 3` features per split).

Every new patient case flows through four sequential stages:

1. **Retrieve (`POST /api/diagnose`)**:
   - Computes **Local Similarity ($s_i$)** for each of the 12 clinical features:
     - *Nominal* (`Gender`, `Confusion`, `Crackles`): `1.0` if equal, `0.0` otherwise.
     - *Numeric & Ordinal* (`Age`, `Oxygen_saturation`, `Temperature`, `Cough`, `Fever`, `Shortness_of_breath`, `Chest_pain`, `Fatigue`, `Sputum_color`): $1 - \frac{|x_i - y_i|}{\text{range}_i}$ clamped to `[0, 1]`.
   - Computes **Global Similarity** weighted by the Random Forest's Gini Feature Importance weights ($w_i$):
     $$\text{Global Sim}(X, Y) = \frac{\sum_{i=1}^{12} w_i \cdot s_i}{\sum_{i=1}^{12} w_i} \times 100\%$$
   - Computes **Random Forest Proximity** (leaf co-occurrence across the 15 trees):
     $$\text{RF Proximity}(X, Y) = \frac{\text{matching\_trees}}{15} \times 100\%$$
   - Returns the **Top-5** most similar historical cases (sorted by Global Similarity descending, with RF Proximity as tie-breaker).

2. **Reuse (`POST /api/diagnose`)**:
   - Passes the encoded patient vector through all 15 CART trees.
   - Each tree returns its `leaf_id`, `prediction` (`"Yes"` or `"No"`), and full step-by-step Gini decision `path`.
   - Final diagnosis is chosen via **Majority Voting** (`Yes` if `votes_yes >= votes_no` else `No`), with `confidence_pct = (winning_votes / 15) * 100`.

3. **Revise (`GET/PUT/DELETE /api/revise`)**:
   - Every `POST /api/diagnose` call **automatically appends** the case to `data/revise_cases.json` with `status: "Revise"`.
   - Clinicians can inspect the queued case, edit any of the 12 attributes, override the `Diagnosis` (`"Yes"` or `"No"`), or delete invalid entries.

4. **Retain (`POST /api/revise/{case_id}/retain`)**:
   - Marks the Revise entry `status: "Retained"`, assigns a sequential ID (`NEW0574`, etc.), and appends the validated record (`+1` row) to `data/case_base.json`.
   - Immediately retrains the Random Forest (`rf_engine.fit(cases)`) so the new knowledge is live for subsequent diagnoses and updated accuracy/importance metrics are returned.

