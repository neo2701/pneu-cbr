"""JSON persistence for Case Base and Revise Queue with locking and atomic writes."""

from __future__ import annotations

import contextlib
import fcntl
import json
import os
import tempfile
import threading
import uuid
from datetime import datetime
from pathlib import Path
from typing import Any, Iterator

from app.preprocessing import FEATURE_NAMES, load_excel_cases

DATA_DIR = Path(__file__).resolve().parent.parent / "data"
CASE_BASE_PATH = DATA_DIR / "case_base.json"
REVISE_PATH = DATA_DIR / "revise_cases.json"
LOCK_PATH = DATA_DIR / ".storage.lock"
MAX_CASE_BASE_ROWS = 10000

_STORAGE_LOCK = threading.RLock()
_LOCK_DEPTH = 0
_LOCK_FILE: Any = None


class RetainedCaseImmutableError(Exception):
    """Raised when attempting to modify, delete, or re-retain a Retained case."""


class CaseBaseFullError(Exception):
    """Raised when Case Base reaches MAX_CASE_BASE_ROWS."""


@contextlib.contextmanager
def _storage_guard() -> Iterator[None]:
    """Serialize storage operations across threads and worker processes (re-entrant)."""
    global _LOCK_DEPTH, _LOCK_FILE
    with _STORAGE_LOCK:
        if _LOCK_DEPTH == 0:
            DATA_DIR.mkdir(parents=True, exist_ok=True)
            _LOCK_FILE = open(LOCK_PATH, "a+", encoding="utf-8")
            fcntl.flock(_LOCK_FILE.fileno(), fcntl.LOCK_EX)
        _LOCK_DEPTH += 1
        try:
            yield
        finally:
            _LOCK_DEPTH -= 1
            if _LOCK_DEPTH == 0 and _LOCK_FILE is not None:
                try:
                    fcntl.flock(_LOCK_FILE.fileno(), fcntl.LOCK_UN)
                finally:
                    _LOCK_FILE.close()
                    _LOCK_FILE = None


def _atomic_write_text(path: Path, content: str) -> None:
    """Write text atomically via a temporary file in the same directory + os.replace."""
    path.parent.mkdir(parents=True, exist_ok=True)
    fd, tmp_name = tempfile.mkstemp(
        dir=path.parent,
        prefix=f".{path.name}.",
        suffix=".tmp",
    )
    try:
        with os.fdopen(fd, "w", encoding="utf-8") as f:
            f.write(content)
            f.flush()
            os.fsync(f.fileno())
        os.replace(tmp_name, path)
    except BaseException:
        if os.path.exists(tmp_name):
            os.unlink(tmp_name)
        raise


def ensure_data_files() -> None:
    """Create data directory and initialize JSON files from Excel if missing."""
    with _storage_guard():
        DATA_DIR.mkdir(parents=True, exist_ok=True)
        if not CASE_BASE_PATH.exists():
            cases = load_excel_cases()
            _atomic_write_text(CASE_BASE_PATH, json.dumps(cases, indent=2))
        if not REVISE_PATH.exists():
            _atomic_write_text(REVISE_PATH, "[]")


def load_case_base() -> list[dict[str, Any]]:
    with _storage_guard():
        ensure_data_files()
        return json.loads(CASE_BASE_PATH.read_text(encoding="utf-8"))


def save_case_base(cases: list[dict[str, Any]]) -> None:
    with _storage_guard():
        ensure_data_files()
        _atomic_write_text(CASE_BASE_PATH, json.dumps(cases, indent=2))


def load_revise_cases() -> list[dict[str, Any]]:
    with _storage_guard():
        ensure_data_files()
        return json.loads(REVISE_PATH.read_text(encoding="utf-8"))


def save_revise_cases(items: list[dict[str, Any]]) -> None:
    with _storage_guard():
        ensure_data_files()
        _atomic_write_text(REVISE_PATH, json.dumps(items, indent=2))


def add_revise_case(
    attributes: dict[str, Any],
    diagnosis: str,
    confidence_pct: float,
) -> dict[str, Any]:
    """Append a newly diagnosed case to the Revise table."""
    with _storage_guard():
        items = load_revise_cases()
        existing_ids = {str(item.get("id")) for item in items}
        case_id = str(uuid.uuid4())[:8]
        while case_id in existing_ids:
            case_id = str(uuid.uuid4())[:8]

        entry: dict[str, Any] = {
            "id": case_id,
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
    """Update attributes or Diagnosis of a non-Retained case in the Revise table."""
    with _storage_guard():
        items = load_revise_cases()
        for item in items:
            if item["id"] == case_id:
                if item.get("status") == "Retained":
                    raise RetainedCaseImmutableError(
                        "Kasus yang sudah di-Retain tidak dapat disunting."
                    )
                for feat in FEATURE_NAMES:
                    if feat in payload:
                        item[feat] = payload[feat]
                if "Diagnosis" in payload:
                    item["Diagnosis"] = payload["Diagnosis"]
                save_revise_cases(items)
                return item
        return None


def delete_revise_case(case_id: str) -> bool:
    """Delete a non-Retained case from the Revise table."""
    with _storage_guard():
        items = load_revise_cases()
        target = next((item for item in items if item["id"] == case_id), None)
        if target is None:
            return False
        if target.get("status") == "Retained":
            raise RetainedCaseImmutableError(
                "Kasus yang sudah di-Retain tidak dapat dihapus dari antrean."
            )
        filtered = [item for item in items if item["id"] != case_id]
        save_revise_cases(filtered)
        return True


def retain_revise_case(case_id: str) -> tuple[dict[str, Any], dict[str, Any]] | None:
    """Move/copy a verified case from Revise into the Case Base (+1 row) and mark Retained."""
    with _storage_guard():
        items = load_revise_cases()
        target = next((item for item in items if item["id"] == case_id), None)
        if target is None:
            return None
        if target.get("status") == "Retained":
            raise RetainedCaseImmutableError(
                "Kasus ini sudah pernah di-Retain ke Basis Kasus."
            )

        cases = load_case_base()
        if len(cases) >= MAX_CASE_BASE_ROWS:
            raise CaseBaseFullError(
                f"Kapasitas maksimum Basis Kasus ({MAX_CASE_BASE_ROWS} baris) tercapai."
            )

        next_num = len(cases) + 1
        patient_id = target.get("retained_patient_id") or f"NEW{next_num:04d}"

        new_case: dict[str, Any] = {"PatientID": patient_id}
        for feat in FEATURE_NAMES:
            new_case[feat] = target[feat]
        new_case["Diagnosis"] = target["Diagnosis"]

        cases.append(new_case)
        save_case_base(cases)
        target["status"] = "Retained"
        target["retained_patient_id"] = patient_id
        save_revise_cases(items)

        return target, new_case
