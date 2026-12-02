"""FastAPI application for Pneumonia CBR with pure NumPy Random Forest."""

from __future__ import annotations

from pathlib import Path
from typing import Any, Literal

from fastapi import FastAPI, HTTPException
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

from app.cbr_rf import RandomForestCBR
from app.preprocessing import FEATURE_NAMES
from app.storage import (
    add_revise_case,
    delete_revise_case,
    load_case_base,
    load_revise_cases,
    retain_revise_case,
    update_revise_case,
)

STATIC_DIR = Path(__file__).resolve().parent.parent / "static"
DIST_DIR = STATIC_DIR / "dist"

app = FastAPI(title="CBR Pneumonia - Random Forest (Pure NumPy)")
if (DIST_DIR / "assets").exists():
    app.mount("/assets", StaticFiles(directory=DIST_DIR / "assets"), name="assets")
app.mount("/static", StaticFiles(directory=STATIC_DIR), name="static")

rf_engine = RandomForestCBR(n_trees=15, max_depth=6, min_samples_split=5, random_state=42)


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
    cases = load_case_base()
    rf_engine.fit(cases)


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


@app.get("/api/meta")
def get_meta() -> dict[str, Any]:
    cases = load_case_base()
    return {
        "total_cases": len(cases),
        "n_trees": rf_engine.n_trees,
        "train_accuracy": rf_engine.train_accuracy,
        "oob_accuracy": rf_engine.oob_accuracy,
        "split_eval": rf_engine.split_eval,
        "features": FEATURE_NAMES,
        "feature_importances": rf_engine.feature_importances,
    }


@app.post("/api/diagnose")
def diagnose_case(payload: CaseInput) -> dict[str, Any]:
    attrs = payload.model_dump()
    cbr_result = rf_engine.diagnose_cbr(attrs, top_k=5)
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
def list_revise() -> dict[str, Any]:
    return {"items": load_revise_cases()}


@app.put("/api/revise/{case_id}")
def edit_revise(case_id: str, payload: ReviseUpdate) -> dict[str, Any]:
    updated = update_revise_case(case_id, payload.model_dump())
    if updated is None:
        raise HTTPException(status_code=404, detail="Kasus tidak ditemukan di Tabel Revise.")
    return {"item": updated, "message": "Kasus di Tabel Revise berhasil diperbarui."}


@app.delete("/api/revise/{case_id}")
def remove_revise(case_id: str) -> dict[str, Any]:
    deleted = delete_revise_case(case_id)
    if not deleted:
        raise HTTPException(status_code=404, detail="Kasus tidak ditemukan di Tabel Revise.")
    return {"message": "Kasus berhasil dihapus dari Tabel Revise."}


@app.post("/api/revise/{case_id}/retain")
def retain_case(case_id: str) -> dict[str, Any]:
    res = retain_revise_case(case_id)
    if res is None:
        raise HTTPException(status_code=404, detail="Kasus tidak ditemukan di Tabel Revise.")
    revise_item, new_case = res

    # Retrain Random Forest with the updated Case Base
    cases = load_case_base()
    rf_engine.fit(cases)

    return {
        "revise_item": revise_item,
        "retained_case": new_case,
        "total_cases": len(cases),
        "oob_accuracy": rf_engine.oob_accuracy,
        "train_accuracy": rf_engine.train_accuracy,
        "cbr_status": "STOPPED_RETAINED",
        "message": (
            f"Retain berhasil! Kasus {new_case['PatientID']} ditambahkan ke Basis Kasus "
            f"(Total: {len(cases)} baris) & Random Forest di-retrain. Siklus CBR selesai."
        ),
    }


@app.get("/api/cases")
def list_cases(limit: int = 100, offset: int = 0) -> dict[str, Any]:
    cases = load_case_base()
    total = len(cases)
    # Show newest cases first so retained cases appear right at the top
    reversed_cases = list(reversed(cases))
    sliced = reversed_cases[offset : offset + limit]
    return {
        "total": total,
        "items": sliced,
    }

