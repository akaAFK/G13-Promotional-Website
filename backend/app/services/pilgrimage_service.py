"""Backend bridge to the root `ml` package for The Pilgrimage survival predictor."""

from __future__ import annotations

import sys
from pathlib import Path
from typing import Any

# Support both Docker (/app/ml) and local execution from repo root or backend/.
for candidate in (Path(__file__).resolve().parents[2], Path(__file__).resolve().parents[3]):
    if (candidate / "ml").is_dir() and str(candidate) not in sys.path:
        sys.path.insert(0, str(candidate))

from ml.pilgrimage_data import (  # noqa: E402
    CHARACTER_ORDER,
    FOCUS_OPTIONS,
    ROUTE_CATALOG,
    SQUAD_PROFILES,
    TACTIC_CATALOG,
    THREAT_CATALOG,
)
from ml.pilgrimage_predictor import get_model_bundle, predict_pilgrimage  # noqa: E402


def get_simulator_options() -> dict[str, Any]:
    bundle = get_model_bundle()
    return {
        "characters": [SQUAD_PROFILES[cid] for cid in CHARACTER_ORDER],
        "tactics": list(TACTIC_CATALOG.values()),
        "routes": list(ROUTE_CATALOG.values()),
        "threats": list(THREAT_CATALOG.values()),
        "focus_options": [{"id": k, "label": v} for k, v in FOCUS_OPTIONS.items()],
        "model_metrics": bundle.get("metrics", {}),
    }


def run_prediction(payload: dict[str, Any]) -> dict[str, Any]:
    return predict_pilgrimage(payload)
