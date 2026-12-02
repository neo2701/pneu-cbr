"""JSON persistence for Case Base and Revise Queue."""

from __future__ import annotations

import json
import uuid
from datetime import datetime
from pathlib import Path
from typing import Any

from app.preprocessing import FEATURE_NAMES, load_excel_cases

DATA_DIR = Path(__file__).resolve().parent.parent / "data"
CASE_BASE_PATH = DATA_DIR / "case_base.json"
REVISE_PATH = DATA_DIR / "revise_cases.json"


def ensure_data_files() -> None:
    """Create data directory and initialize JSON files from Excel if missing."""
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    if not CASE_BASE_PATH.exists():
        cases = load_excel_cases()
        CASE_BASE_PATH.write_text(json.dumps(cases, indent=2), encoding="utf-8")
    if not REVISE_PATH.exists():
        REVISE_PATH.write_text("[]", encoding="utf-8")


def load_case_base() -> list[dict[str, Any]]:
    ensure_data_files()
    return json.loads(CASE_BASE_PATH.read_text(encoding="utf-8"))


def save_case_base(cases: list[dict[str, Any]]) -> None:
    ensure_data_files()
    CASE_BASE_PATH.write_text(json.dumps(cases, indent=2), encoding="utf-8")


def load_revise_cases() -> list[dict[str, Any]]:
    ensure_data_files()
    return json.loads(REVISE_PATH.read_text(encoding="utf-8"))


def save_revise_cases(items: list[dict[str, Any]]) -> None:
    ensure_data_files()
    REVISE_PATH.write_text(json.dumps(items, indent=2), encoding="utf-8")


def add_revise_case(
    attributes: dict[str, Any],
    diagnosis: str,
    confidence_pct: float,
) -> dict[str, Any]:
    """Append a newly diagnosed case to the Revise table."""
    items = load_revise_cases()
    entry: dict[str, Any] = {
        "id": str(uuid.uuid4())[:8],
        "created_at": datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
        "status": "Revise",
        "retained_patient_id": None,
        "confidence_pct": confidence_pct,
        "Diagnosis": diagnosis,
    }
    for feat in FEATURE_NAMES:
        entry[feat] = attributes[feat]
    items.append(entry)
    save_revise_cases(items)
    return entry


def update_revise_case(case_id: str, payload: dict[str, Any]) -> dict[str, Any] | None:
    """Update attributes or Diagnosis of a case in the Revise table."""
    items = load_revise_cases()
    for item in items:
        if item["id"] == case_id:
            for feat in FEATURE_NAMES:
                if feat in payload:
                    item[feat] = payload[feat]
            if "Diagnosis" in payload:
                item["Diagnosis"] = payload["Diagnosis"]
            save_revise_cases(items)
            return item
    return None


def delete_revise_case(case_id: str) -> bool:
    """Delete a case from the Revise table."""
    items = load_revise_cases()
    filtered = [item for item in items if item["id"] != case_id]
    if len(filtered) == len(items):
        return False
    save_revise_cases(filtered)
    return True


def retain_revise_case(case_id: str) -> tuple[dict[str, Any], dict[str, Any]] | None:
    """Move/copy a verified case from Revise into the Case Base (+1 row) and mark Retained."""
    items = load_revise_cases()
    target = next((item for item in items if item["id"] == case_id), None)
    if target is None:
        return None

    cases = load_case_base()
    next_num = len(cases) + 1
    patient_id = target.get("retained_patient_id") or f"NEW{next_num:04d}"

    new_case: dict[str, Any] = {"PatientID": patient_id}
    for feat in FEATURE_NAMES:
        new_case[feat] = target[feat]
    new_case["Diagnosis"] = target["Diagnosis"]

    if target["status"] != "Retained":
        cases.append(new_case)
        save_case_base(cases)
        target["status"] = "Retained"
        target["retained_patient_id"] = patient_id
        save_revise_cases(items)

    return target, new_case

