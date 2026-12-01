"""Reproducible scikit-learn training pipeline for The Pilgrimage survival simulator."""

from __future__ import annotations

import csv
import json
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import joblib
import numpy as np
from sklearn.ensemble import GradientBoostingClassifier, GradientBoostingRegressor, RandomForestRegressor
from sklearn.feature_extraction import DictVectorizer
from sklearn.metrics import accuracy_score, mean_absolute_error
from sklearn.model_selection import train_test_split
from sklearn.pipeline import Pipeline

from .pilgrimage_data import (
    DATASET_PATH,
    FEATURE_COLUMNS,
    generate_pilgrimage_dataset,
)

MODELS_DIR = Path(__file__).resolve().parent / "models"
BUNDLE_PATH = MODELS_DIR / "pilgrimage_bundle.joblib"
META_PATH = MODELS_DIR / "pilgrimage_meta.json"

CATEGORICAL_COLS = {"tactic", "route", "threat"}


def _load_dataset(csv_path: Path) -> tuple[list[dict[str, Any]], np.ndarray, np.ndarray, np.ndarray, np.ndarray]:
    if not csv_path.exists():
        generate_pilgrimage_dataset(output_path=csv_path)

    rows: list[dict[str, Any]] = []
    surv_y: list[float] = []
    inj_y: list[float] = []
    loss_y: list[float] = []
    cls_y: list[str] = []

    with csv_path.open("r", encoding="utf-8") as handle:
        reader = csv.DictReader(handle)
        for row in reader:
            feat: dict[str, Any] = {}
            for col in FEATURE_COLUMNS:
                feat[col] = row[col] if col in CATEGORICAL_COLS else float(row[col])
            rows.append(feat)
            surv_y.append(float(row["survival_prob"]))
            inj_y.append(float(row["injury_risk"]))
            loss_y.append(float(row["loss_risk"]))
            cls_y.append(row["outcome_class"])

    return (
        rows,
        np.array(surv_y, dtype=np.float32),
        np.array(inj_y, dtype=np.float32),
        np.array(loss_y, dtype=np.float32),
        np.array(cls_y),
    )


def train_and_save(
    dataset_path: Path = DATASET_PATH,
    bundle_path: Path = BUNDLE_PATH,
    meta_path: Path = META_PATH,
    regenerate: bool = False,
) -> dict[str, Any]:
    """Train outcome classifier and survival/injury/loss regressors, evaluate, and persist."""
    if regenerate or not dataset_path.exists():
        generate_pilgrimage_dataset(output_path=dataset_path)

    X, y_surv, y_inj, y_loss, y_cls = _load_dataset(dataset_path)
    indices = np.arange(len(X))
    train_idx, test_idx = train_test_split(
        indices,
        test_size=0.2,
        random_state=13,
        stratify=y_cls,
    )

    X_train = [X[i] for i in train_idx]
    X_test = [X[i] for i in test_idx]

    vec = DictVectorizer(sparse=False)
    X_train_mat = vec.fit_transform(X_train)
    X_test_mat = vec.transform(X_test)

    outcome_clf = GradientBoostingClassifier(
        n_estimators=160,
        learning_rate=0.07,
        max_depth=3,
        random_state=13,
    )
    outcome_clf.fit(X_train_mat, y_cls[train_idx])

    survival_reg = GradientBoostingRegressor(
        n_estimators=180,
        learning_rate=0.06,
        max_depth=3,
        random_state=13,
    )
    survival_reg.fit(X_train_mat, y_surv[train_idx])

    injury_reg = RandomForestRegressor(
        n_estimators=90,
        max_depth=10,
        min_samples_leaf=3,
        random_state=13,
        n_jobs=-1,
    )
    injury_reg.fit(X_train_mat, y_inj[train_idx])

    loss_reg = RandomForestRegressor(
        n_estimators=90,
        max_depth=10,
        min_samples_leaf=3,
        random_state=13,
        n_jobs=-1,
    )
    loss_reg.fit(X_train_mat, y_loss[train_idx])

    cls_pred = outcome_clf.predict(X_test_mat)
    surv_pred = np.clip(survival_reg.predict(X_test_mat), 0.0, 100.0)
    inj_pred = np.clip(injury_reg.predict(X_test_mat), 0.0, 100.0)
    loss_pred = np.clip(loss_reg.predict(X_test_mat), 0.0, 100.0)

    metrics = {
        "samples": len(X),
        "train_samples": len(train_idx),
        "test_samples": len(test_idx),
        "outcome_accuracy": round(float(accuracy_score(y_cls[test_idx], cls_pred)), 4),
        "survival_mae": round(float(mean_absolute_error(y_surv[test_idx], surv_pred)), 3),
        "injury_mae": round(float(mean_absolute_error(y_inj[test_idx], inj_pred)), 3),
        "loss_mae": round(float(mean_absolute_error(y_loss[test_idx], loss_pred)), 3),
        "trained_at": datetime.now(timezone.utc).isoformat(),
    }

    bundle = {
        "vectorizer": vec,
        "outcome_clf": Pipeline([("est", outcome_clf)]),
        "survival_reg": survival_reg,
        "injury_reg": injury_reg,
        "loss_reg": loss_reg,
        "metrics": metrics,
        "classes": outcome_clf.classes_.tolist(),
    }

    bundle_path.parent.mkdir(parents=True, exist_ok=True)
    joblib.dump(bundle, bundle_path, compress=3)
    meta_path.write_text(json.dumps(metrics, indent=2), encoding="utf-8")
    return metrics


if __name__ == "__main__":
    report = train_and_save(regenerate=True)
    print("G13 Pilgrimage ML trained:", json.dumps(report, indent=2))
