"""FastAPI application for Pneumonia CBR with pure NumPy Random Forest."""

from __future__ import annotations

import os
import threading
from pathlib import Path
from typing import Any, Literal

from fastapi import BackgroundTasks, Depends, FastAPI, HTTPException, Query, Request, Response
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

from app.auth import (
    authenticate_user,
    clear_session_cookie,
    create_session_token,
    ensure_users_file,
    require_user,
    set_session_cookie,
)
from app.cbr_rf import RandomForestCBR
from app.preprocessing import FEATURE_NAMES
from app.storage import (
    CaseBaseFullError,
    CaseBaseMinRowsError,
    RetainedCaseImmutableError,
    add_revise_case,
    delete_case_base_entry,
    delete_revise_case,
    load_case_base,
    load_revise_cases,
    retain_revise_case,
    update_case_base_entry,
    update_revise_case,
)

STATIC_DIR = Path(__file__).resolve().parent.parent / "static"
DIST_DIR = STATIC_DIR / "dist"
ENABLE_DOCS = os.environ.get("PNEUCBR_ENABLE_DOCS") == "1"

app = FastAPI(
    title="CBR Pneumonia - Random Forest (Pure NumPy)",
    docs_url="/docs" if ENABLE_DOCS else None,
    redoc_url="/redoc" if ENABLE_DOCS else None,
    openapi_url="/openapi.json" if ENABLE_DOCS else None,
)

if (DIST_DIR / "assets").exists():
    app.mount("/assets", StaticFiles(directory=DIST_DIR / "assets"), name="assets")
app.mount("/static", StaticFiles(directory=STATIC_DIR), name="static")

_MODEL_LOCK = threading.RLock()
_RETRAIN_LOCK = threading.Lock()

rf_engine = RandomForestCBR(n_trees=15, max_depth=6, min_samples_split=5, random_state=42)


def _get_engine() -> RandomForestCBR:
    with _MODEL_LOCK:
        return rf_engine


def _retrain_model() -> None:
    """Fit a fresh RandomForestCBR instance and atomically swap the global reference."""
    global rf_engine
    with _RETRAIN_LOCK:
        cases = load_case_base()
        fresh_engine = RandomForestCBR(
            n_trees=15,
            max_depth=6,
            min_samples_split=5,
            random_state=42,
        )
        fresh_engine.fit(cases)
        with _MODEL_LOCK:
            rf_engine = fresh_engine


@app.middleware("http")
async def add_security_headers(request: Request, call_next: Any) -> Response:
    response = await call_next(request)
    response.headers.setdefault("X-Content-Type-Options", "nosniff")
    response.headers.setdefault("X-Frame-Options", "DENY")
    response.headers.setdefault("Referrer-Policy", "strict-origin-when-cross-origin")
    return response


class LoginInput(BaseModel):
    username: str = Field(..., min_length=1, max_length=64)
    password: str = Field(..., min_length=1, max_length=128)


class CaseInput(BaseModel):
    Gender: Literal["F", "M"]
    Age: float = Field(..., ge=0, le=120)
    Cough: Literal["None", "Dry", "Wet", "Bloody"]
    Fever: Literal["None", "Low", "Moderate", "High"]
    Shortness_of_breath: Literal["None", "Mild", "Moderate", "Severe"]
    Chest_pain: Literal["None", "Mild", "Moderate", "Severe"]
    Fatigue: Literal["None", "Mild", "Moderate", "Severe"]
    Confusion: Literal["No", "Yes"]
    Oxygen_saturation: float = Field(..., ge=50, le=100)
    Crackles: Literal["No", "Yes"]
    Sputum_color: Literal["Clear", "Yellow", "Green", "Bloody"]
    Temperature: float = Field(..., ge=34.0, le=45.0)


class ReviseUpdate(CaseInput):
    Diagnosis: Literal["Yes", "No"]


@app.on_event("startup")
def startup_event() -> None:
    ensure_users_file()
    _retrain_model()


def _serve_spa(fallback_filename: str) -> FileResponse:
    dist_index = DIST_DIR / "index.html"
    if dist_index.exists():
        return FileResponse(dist_index)
    return FileResponse(STATIC_DIR / fallback_filename)


@app.get("/")
def serve_index() -> FileResponse:
    return _serve_spa("index.html")


@app.get("/diagnosis")
def serve_diagnosis() -> FileResponse:
    return _serve_spa("diagnosis.html")


@app.get("/revise")
def serve_revise() -> FileResponse:
    return _serve_spa("revise.html")


@app.get("/cases")
def serve_cases() -> FileResponse:
    return _serve_spa("cases.html")


@app.post("/api/auth/login")
def login(payload: LoginInput, request: Request, response: Response) -> dict[str, Any]:
    user = authenticate_user(payload.username.strip(), payload.password)
    if user is None:
        raise HTTPException(status_code=401, detail="Username atau kata sandi salah.")
    token = create_session_token(user)
    is_https = request.url.scheme == "https"
    set_session_cookie(response, token, secure=is_https)
    return {"user": user}


@app.post("/api/auth/logout")
def logout(response: Response) -> dict[str, str]:
    clear_session_cookie(response)
    return {"message": "Berhasil keluar."}


@app.get("/api/auth/me")
def get_me(user: dict[str, str] = Depends(require_user)) -> dict[str, Any]:
    return {"user": user}


@app.get("/api/meta")
def get_meta(_user: dict[str, str] = Depends(require_user)) -> dict[str, Any]:
    cases = load_case_base()
    engine = _get_engine()
    return {
        "total_cases": len(cases),
        "n_trees": engine.n_trees,
        "train_accuracy": engine.train_accuracy,
        "oob_accuracy": engine.oob_accuracy,
        "split_eval": engine.split_eval,
        "features": FEATURE_NAMES,
        "feature_importances": engine.feature_importances,
    }


@app.post("/api/diagnose")
def diagnose_case(
    payload: CaseInput,
    _user: dict[str, str] = Depends(require_user),
) -> dict[str, Any]:
    attrs = payload.model_dump()
    engine = _get_engine()
    cbr_result = engine.diagnose_cbr(attrs, top_k=5)
    revise_entry = add_revise_case(
        attributes=attrs,
        diagnosis=cbr_result["diagnosis"],
        confidence_pct=cbr_result["confidence_pct"],
    )
    return {
        "cbr": cbr_result,
        "revise_entry": revise_entry,
        "message": "Diagnosis selesai (Retrieve & Reuse). Kasus otomatis masuk ke Tabel Revise.",
    }


@app.get("/api/revise")
def list_revise(_user: dict[str, str] = Depends(require_user)) -> dict[str, Any]:
    return {"items": load_revise_cases()}


@app.put("/api/revise/{case_id}")
def edit_revise(
    case_id: str,
    payload: ReviseUpdate,
    background_tasks: BackgroundTasks,
    _user: dict[str, str] = Depends(require_user),
) -> dict[str, Any]:
    updated = update_revise_case(case_id, payload.model_dump())
    if updated is None:
        raise HTTPException(status_code=404, detail="Kasus tidak ditemukan di Tabel Revise.")
    if updated.get("status") == "Retained":
        background_tasks.add_task(_retrain_model)
        return {
            "item": updated,
            "retrained": True,
            "message": "Kasus Retained berhasil diperbarui & disinkronkan ke Basis Kasus. Random Forest dijadwalkan untuk dilatih ulang.",
        }
    return {"item": updated, "retrained": False, "message": "Kasus di Tabel Revise berhasil diperbarui."}


@app.delete("/api/revise/{case_id}")
def remove_revise(
    case_id: str,
    background_tasks: BackgroundTasks,
    _user: dict[str, str] = Depends(require_user),
) -> dict[str, Any]:
    try:
        deleted, case_base_modified = delete_revise_case(case_id)
    except CaseBaseMinRowsError as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc
    if not deleted:
        raise HTTPException(status_code=404, detail="Kasus tidak ditemukan di Tabel Revise.")
    if case_base_modified:
        background_tasks.add_task(_retrain_model)
        return {
            "retrained": True,
            "message": "Kasus berhasil dihapus dari Tabel Revise dan Basis Kasus. Random Forest dijadwalkan untuk dilatih ulang.",
        }
    return {"retrained": False, "message": "Kasus berhasil dihapus dari Tabel Revise."}


@app.post("/api/revise/{case_id}/retain")
def retain_case(
    case_id: str,
    background_tasks: BackgroundTasks,
    _user: dict[str, str] = Depends(require_user),
) -> dict[str, Any]:
    try:
        res = retain_revise_case(case_id)
    except RetainedCaseImmutableError as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc
    except CaseBaseFullError as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc

    if res is None:
        raise HTTPException(status_code=404, detail="Kasus tidak ditemukan di Tabel Revise.")
    revise_item, new_case = res

    cases = load_case_base()
    engine = _get_engine()
    background_tasks.add_task(_retrain_model)

    return {
        "revise_item": revise_item,
        "retained_case": new_case,
        "total_cases": len(cases),
        "oob_accuracy": engine.oob_accuracy,
        "train_accuracy": engine.train_accuracy,
        "cbr_status": "STOPPED_RETAINED",
        "message": (
            f"Retain berhasil! Kasus {new_case['PatientID']} ditambahkan ke Basis Kasus "
            f"(Total: {len(cases)} baris) & Random Forest dijadwalkan untuk dilatih ulang."
        ),
    }


@app.get("/api/cases")
def list_cases(
    limit: int = Query(100, ge=1, le=500),
    offset: int = Query(0, ge=0),
    _user: dict[str, str] = Depends(require_user),
) -> dict[str, Any]:
    cases = load_case_base()
    total = len(cases)
    reversed_cases = list(reversed(cases))
    sliced = reversed_cases[offset : offset + limit]
    return {
        "total": total,
        "items": sliced,
    }


@app.put("/api/cases/{patient_id}")
def edit_case_base(
    patient_id: str,
    payload: ReviseUpdate,
    background_tasks: BackgroundTasks,
    _user: dict[str, str] = Depends(require_user),
) -> dict[str, Any]:
    updated = update_case_base_entry(patient_id, payload.model_dump())
    if updated is None:
        raise HTTPException(status_code=404, detail="Kasus tidak ditemukan di Basis Kasus.")
    background_tasks.add_task(_retrain_model)
    return {
        "item": updated,
        "message": f"Kasus {patient_id} di Basis Kasus diperbarui & Random Forest dijadwalkan untuk dilatih ulang.",
    }


@app.delete("/api/cases/{patient_id}")
def remove_case_base(
    patient_id: str,
    background_tasks: BackgroundTasks,
    _user: dict[str, str] = Depends(require_user),
) -> dict[str, Any]:
    try:
        deleted = delete_case_base_entry(patient_id)
    except CaseBaseMinRowsError as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc
    if not deleted:
        raise HTTPException(status_code=404, detail="Kasus tidak ditemukan di Basis Kasus.")
    background_tasks.add_task(_retrain_model)
    cases = load_case_base()
    return {
        "total_cases": len(cases),
        "message": f"Kasus {patient_id} berhasil dihapus dari Basis Kasus (Total: {len(cases)} baris) & Random Forest dijadwalkan untuk dilatih ulang.",
    }
