# PneuCBR — Pneumonia Clinical Decision Support System

Case-Based Reasoning (CBR 4R: **Retrieve, Reuse, Revise, Retain**) Clinical Decision Support System for Pneumonia diagnosis powered by a pure-NumPy CART Random Forest (`15` trees, `max_depth=6`) using 12 clinical attributes without X-Ray or WBC count.

## Tech Stack

- **Backend**: Python, FastAPI, Pydantic, Uvicorn, NumPy, openpyxl
- **Frontend**: React 19, TypeScript, React Router DOM, Tailwind CSS v4, Vite 6
- **Persistence**: File-locked, atomic JSON storage (`data/case_base.json`, `data/revise_cases.json`, `data/users.json`) initialized from `pneumonia dataset (1).xlsx`

## Features (CBR 4R Workflow)

1. **Overview (`/`)**: 4R workflow pipeline, 70/30 stratified split evaluation metrics (accuracy, precision, recall, F1-score, OOB accuracy), and filterable 12-attribute Gini Feature Importance chart.
2. **Diagnosis Workbench (`/diagnosis`)**:
   - 12-attribute clinical intake form with quick test presets and live CURB-65 / hypoxemia / fever triage alerts.
   - **Retrieve**: Top-5 most similar historical cases ranked by Gini-weighted Global Similarity and Random Forest Leaf Proximity, with 12-attribute Local Similarity audit.
   - **Reuse**: 15-tree CART majority voting matrix with per-tree Gini decision path inspection.
3. **Revise Queue (`/revise`)**: Clinician review queue with status/search filters, slide-over attribute & diagnosis override drawer, delete confirmation, and `Retain & Latih` action.
4. **Case Base Archive (`/cases`)**: Searchable, multi-filter, paginated archive (`NEWxxxx` retained cases first), patient detail drawer, and RFC 4180 CSV export.

## Authentication & Security

All `/api/*` endpoints (except `/api/auth/login` and `/api/auth/logout`) require an authenticated session cookie (`pneucbr_session`, `HttpOnly`, `SameSite=Lax`, HMAC-SHA256 signed) and `X-Requested-With: PneuCBR` on state-changing requests.

- **Default account**: `admin` / `pneucbr-klinis-2026`
- **Environment variables**:
  - `PNEUCBR_ADMIN_USER` (default: `admin`)
  - `PNEUCBR_ADMIN_PASSWORD` (default: `pneucbr-klinis-2026`)
  - `PNEUCBR_SECRET_KEY` (optional; auto-generated in `data/.session_secret` if unset)
  - `PNEUCBR_ENABLE_DOCS` (set to `1` to enable `/docs`, `/redoc`, `/openapi.json`; disabled by default)

## Running Locally

### 1. Single-Process (FastAPI serving built frontend)

```bash
# Install Python dependencies
pip install -r requirements.txt

# Build frontend into static/dist/
cd frontend && npm ci && npm run build && cd ..

# Start FastAPI server
uvicorn app.main:app --host 127.0.0.1 --port 8000
```

Open `http://127.0.0.1:8000`.

### 2. Development Mode (FastAPI + Vite HMR)

```bash
# Terminal 1: Backend
uvicorn app.main:app --reload --host 127.0.0.1 --port 8000

# Terminal 2: Frontend dev server (proxies /api -> 127.0.0.1:8000)
cd frontend && npm run dev
```

Open `http://localhost:5173`.

## Running with Docker Compose

```bash
docker compose up --build -d
```

- Bound to `http://127.0.0.1:8000` by default.
- Persists `data/` via `./data:/app/data`.
- Stop with `docker compose down`.

## API Endpoints

| Method | Path | Description | Auth |
|---|---|---|---|
| `POST` | `/api/auth/login` | Authenticate clinician & set session cookie | Public |
| `POST` | `/api/auth/logout` | Clear session cookie | Public |
| `GET` | `/api/auth/me` | Get current authenticated user | Required |
| `GET` | `/api/meta` | Model metrics, 70/30 split eval, Gini feature importances | Required |
| `POST` | `/api/diagnose` | Run Retrieve + Reuse and queue case in Revise | Required |
| `GET` | `/api/revise` | List Revise queue entries | Required |
| `PUT` | `/api/revise/{case_id}` | Update attributes / override diagnosis (non-Retained only) | Required |
| `DELETE` | `/api/revise/{case_id}` | Delete non-Retained case from Revise queue | Required |
| `POST` | `/api/revise/{case_id}/retain` | Commit case to Case Base & schedule background RF retrain | Required |
| `GET` | `/api/cases` | Paginated Case Base (`limit` 1–500, `offset` >= 0) | Required |

## Project Structure

```text
app/
  auth.py            # scrypt password hashing, HMAC session cookies, CSRF check
  cbr_rf.py          # Pure-NumPy CART Decision Tree & RandomForestCBR engine
  main.py            # FastAPI routes, security headers, atomic model swap
  preprocessing.py   # Excel loader & 12-feature clinical encoder
  storage.py         # Locked, atomic JSON persistence for Case Base & Revise
data/                # Runtime JSON stores (case_base.json, revise_cases.json)
frontend/            # React + TypeScript + Tailwind CSS v4 + Vite SPA
static/dist/         # Production frontend bundle served by FastAPI
Dockerfile           # Multi-stage Node + Python slim container image
compose.yaml         # Docker Compose service definition
```

