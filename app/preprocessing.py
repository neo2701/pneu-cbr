"""Dataset loading, validation, and encoding for Pneumonia CBR."""

from __future__ import annotations

from pathlib import Path
from typing import Any

import numpy as np
import openpyxl

EXCEL_PATH = Path(__file__).resolve().parent.parent / "pneumonia dataset (1).xlsx"

FEATURE_NAMES: list[str] = [
    "Gender",
    "Age",
    "Cough",
    "Fever",
    "Shortness_of_breath",
    "Chest_pain",
    "Fatigue",
    "Confusion",
    "Oxygen_saturation",
    "Crackles",
    "Sputum_color",
    "Temperature",
]

FEATURE_LABELS_ID: dict[str, str] = {
    "Gender": "Jenis Kelamin",
    "Age": "Usia (Tahun)",
    "Cough": "Batuk",
    "Fever": "Demam",
    "Shortness_of_breath": "Sesak Napas",
    "Chest_pain": "Nyeri Dada",
    "Fatigue": "Kelelahan",
    "Confusion": "Linglung / Disorientasi",
    "Oxygen_saturation": "Saturasi Oksigen (%)",
    "Crackles": "Suara Napas Ronki (Crackles)",
    "Sputum_color": "Warna Dahak",
    "Temperature": "Suhu Tubuh (°C)",
}

CATEGORICAL_ENCODINGS: dict[str, dict[str, float]] = {
    "Gender": {"F": 0.0, "M": 1.0},
    "Cough": {"None": 0.0, "Dry": 1.0, "Wet": 2.0, "Bloody": 3.0},
    "Fever": {"None": 0.0, "Low": 1.0, "Moderate": 2.0, "High": 3.0},
    "Shortness_of_breath": {"None": 0.0, "Mild": 1.0, "Moderate": 2.0, "Severe": 3.0},
    "Chest_pain": {"None": 0.0, "Mild": 1.0, "Moderate": 2.0, "Severe": 3.0},
    "Fatigue": {"None": 0.0, "Mild": 1.0, "Moderate": 2.0, "Severe": 3.0},
    "Confusion": {"No": 0.0, "Yes": 1.0},
    "Crackles": {"No": 0.0, "Yes": 1.0},
    "Sputum_color": {"Clear": 0.0, "Yellow": 1.0, "Green": 2.0, "Bloody": 3.0},
}

NUMERIC_FEATURES = {"Age", "Oxygen_saturation", "Temperature"}


def load_excel_cases(excel_path: Path = EXCEL_PATH) -> list[dict[str, Any]]:
    """Load clean pneumonia cases (excluding Xray & WBC_count) from Excel."""
    wb = openpyxl.load_workbook(excel_path, data_only=True, read_only=True)
    try:
        ws = wb["cleaning data"]
        rows = list(ws.iter_rows(values_only=True))
    finally:
        wb.close()

    headers = list(rows[0][:14])
    cases: list[dict[str, Any]] = []
    for row in rows[1:]:
        if row[0] is None:
            continue
        record: dict[str, Any] = {}
        for idx, col in enumerate(headers):
            val = row[idx]
            if col in NUMERIC_FEATURES:
                record[col] = float(val)
            else:
                record[col] = str(val).strip()
        cases.append(record)
    return cases


def encode_case(case: dict[str, Any]) -> np.ndarray:
    """Convert a single case dict (12 features) into a NumPy float64 vector."""
    vec = np.zeros(len(FEATURE_NAMES), dtype=np.float64)
    for i, feat in enumerate(FEATURE_NAMES):
        val = case[feat]
        if feat in NUMERIC_FEATURES:
            vec[i] = float(val)
        else:
            mapping = CATEGORICAL_ENCODINGS[feat]
            if str(val) not in mapping:
                raise ValueError(f"Nilai tidak valid untuk {feat}: {val}")
            vec[i] = mapping[str(val)]
    return vec


def encode_dataset(cases: list[dict[str, Any]]) -> tuple[np.ndarray, np.ndarray]:
    """Encode a list of case dicts into feature matrix X and binary label vector y."""
    X = np.vstack([encode_case(c) for c in cases])
    y = np.array([1 if c["Diagnosis"] == "Yes" else 0 for c in cases], dtype=np.int64)
    return X, y


def format_threshold_hint(feature_name: str, threshold: float) -> str:
    """Format a split threshold with human-readable category names when applicable."""
    if feature_name in NUMERIC_FEATURES:
        return f"{threshold:.2f}"
    mapping = CATEGORICAL_ENCODINGS[feature_name]
    left_cats = [k for k, v in mapping.items() if v <= threshold]
    return f"{threshold:.2f} ({'/'.join(left_cats)})"

