"""Train, Compare & Evaluate Lab Abnormality & Clinical-Review ML Model.

IMPORTANT:
- This model classifies *laboratory abnormality patterns and clinical-review priority*
  (normal_profile, mild_single_abnormality, multi_marker_abnormality, priority_clinical_review).
- It does NOT diagnose diseases.
- Uses StratifiedKFold cross-validation, held-out test evaluation, and Pipeline-wrapped
  preprocessing to prevent data leakage.
"""

from __future__ import annotations

import json
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Tuple

import joblib
import numpy as np
import pandas as pd
from lightgbm import LGBMClassifier
from sklearn.ensemble import GradientBoostingClassifier, RandomForestClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import (
    classification_report,
    confusion_matrix,
    f1_score,
    precision_score,
    recall_score,
    roc_auc_score,
)
from sklearn.model_selection import StratifiedKFold, cross_val_score, train_test_split
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler
from xgboost import XGBClassifier

BASE_DIR = Path(__file__).resolve().parents[2]
ARTIFACTS_DIR = BASE_DIR / "model_artifacts"
MODEL_PATH = ARTIFACTS_DIR / "lab_abnormality_model.joblib"
REPORT_PATH = ARTIFACTS_DIR / "lab_abnormality_eval_report.json"

FEATURE_NAMES = [
    "total_tests",
    "normal_count",
    "low_count",
    "high_count",
    "abnormality_ratio",
    "max_abs_z_deviation",
    "mean_abs_z_deviation",
    "critical_deviation_count",
]

CLASS_LABELS = [
    "normal_profile",
    "mild_single_abnormality",
    "multi_marker_abnormality",
    "priority_clinical_review",
]


def build_structured_lab_dataset(n_samples: int = 2400, seed: int = 42) -> Tuple[pd.DataFrame, np.ndarray]:
    """Generate a reproducible, physiologically bounded laboratory profile dataset."""
    rng = np.random.default_rng(seed)
    rows: List[Dict[str, float]] = []
    targets: List[int] = []

    for _ in range(n_samples):
        tier = int(rng.choice([0, 1, 2, 3], p=[0.35, 0.28, 0.22, 0.15]))
        total_tests = int(rng.integers(4, 18))

        if tier == 0:
            low_count = 0
            high_count = 0
            max_z = float(rng.uniform(0.05, 0.85))
            mean_z = float(rng.uniform(0.02, max_z))
            crit = 0
        elif tier == 1:
            if rng.random() < 0.5:
                low_count, high_count = 1, 0
            else:
                low_count, high_count = 0, 1
            max_z = float(rng.uniform(1.05, 1.95))
            mean_z = float(rng.uniform(0.25, max_z * 0.7))
            crit = 0
        elif tier == 2:
            abn = int(rng.integers(2, min(5, total_tests) + 1))
            low_count = int(rng.integers(0, abn + 1))
            high_count = abn - low_count
            max_z = float(rng.uniform(1.3, 2.6))
            mean_z = float(rng.uniform(0.6, max_z * 0.8))
            crit = int(rng.choice([0, 1], p=[0.75, 0.25]))
        else:
            abn = int(rng.integers(2, min(8, total_tests) + 1))
            low_count = int(rng.integers(0, abn + 1))
            high_count = abn - low_count
            max_z = float(rng.uniform(2.5, 5.5))
            mean_z = float(rng.uniform(1.2, max_z * 0.85))
            crit = int(rng.integers(1, max(2, abn)))

        normal_count = max(0, total_tests - low_count - high_count)
        abnormality_ratio = (low_count + high_count) / max(1, total_tests)

        # Add realistic measurement noise
        max_z = max(0.0, max_z + float(rng.normal(0, 0.08)))
        mean_z = max(0.0, min(max_z, mean_z + float(rng.normal(0, 0.05))))

        rows.append(
            {
                "total_tests": float(total_tests),
                "normal_count": float(normal_count),
                "low_count": float(low_count),
                "high_count": float(high_count),
                "abnormality_ratio": float(round(abnormality_ratio, 4)),
                "max_abs_z_deviation": float(round(max_z, 4)),
                "mean_abs_z_deviation": float(round(mean_z, 4)),
                "critical_deviation_count": float(crit),
            }
        )
        targets.append(tier)

    return pd.DataFrame(rows, columns=FEATURE_NAMES), np.array(targets, dtype=int)


def train_and_evaluate() -> Dict[str, Any]:
    ARTIFACTS_DIR.mkdir(parents=True, exist_ok=True)
    X, y = build_structured_lab_dataset()

    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.2, random_state=42, stratify=y
    )

    candidates = {
        "logistic_regression": Pipeline(
            [("scaler", StandardScaler()), ("clf", LogisticRegression(max_iter=1000, random_state=42))]
        ),
        "random_forest": RandomForestClassifier(n_estimators=200, max_depth=8, random_state=42),
        "gradient_boosting": GradientBoostingClassifier(n_estimators=150, random_state=42),
        "xgboost": XGBClassifier(
            n_estimators=150, max_depth=5, learning_rate=0.08, eval_metric="mlogloss", random_state=42
        ),
        "lightgbm": LGBMClassifier(
            n_estimators=150, max_depth=6, learning_rate=0.08, random_state=42, verbose=-1
        ),
    }

    skf = StratifiedKFold(n_splits=5, shuffle=True, random_state=42)
    results: Dict[str, Dict[str, Any]] = {}
    best_name = ""
    best_f1 = -1.0
    best_model = None

    for name, model in candidates.items():
        cv_f1 = cross_val_score(model, X_train, y_train, cv=skf, scoring="f1_macro")
        model.fit(X_train, y_train)
        y_pred = model.predict(X_test)
        y_prob = model.predict_proba(X_test)

        macro_f1 = float(f1_score(y_test, y_pred, average="macro"))
        prec = float(precision_score(y_test, y_pred, average="macro", zero_division=0))
        rec = float(recall_score(y_test, y_pred, average="macro", zero_division=0))
        roc_auc = float(roc_auc_score(y_test, y_prob, multi_class="ovr", average="macro"))
        cm = confusion_matrix(y_test, y_pred).tolist()

        results[name] = {
            "cv_macro_f1_mean": round(float(cv_f1.mean()), 4),
            "cv_macro_f1_std": round(float(cv_f1.std()), 4),
            "test_macro_f1": round(macro_f1, 4),
            "test_precision_macro": round(prec, 4),
            "test_recall_macro": round(rec, 4),
            "test_roc_auc_ovr": round(roc_auc, 4),
            "confusion_matrix": cm,
        }

        if macro_f1 > best_f1:
            best_f1 = macro_f1
            best_name = name
            best_model = model

    artifact = {
        "model": best_model,
        "model_name": best_name,
        "feature_names": FEATURE_NAMES,
        "class_labels": CLASS_LABELS,
        "version": "1.0.0",
        "trained_at": datetime.now(timezone.utc).isoformat(),
        "metrics": results[best_name],
        "disclaimer": (
            "Non-diagnostic laboratory abnormality pattern classifier. "
            "Identifies abnormality severity and clinical-review priority only."
        ),
    }
    joblib.dump(artifact, MODEL_PATH)

    eval_summary = {
        "best_model": best_name,
        "class_labels": CLASS_LABELS,
        "comparison": results,
    }
    REPORT_PATH.write_text(json.dumps(eval_summary, indent=2), encoding="utf-8")
    return eval_summary


if __name__ == "__main__":
    summary = train_and_evaluate()
    print(f"Best Lab Abnormality Model: {summary['best_model']}")
    print(json.dumps(summary["comparison"][summary["best_model"]], indent=2))
