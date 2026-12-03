"""Inference wrapper for the trained Lab Abnormality & Clinical-Review ML Model."""

from __future__ import annotations

from pathlib import Path
from typing import Any, Dict, List, Optional

import joblib
import pandas as pd

MODEL_PATH = Path(__file__).resolve().parents[1] / "model_artifacts" / "lab_abnormality_model.joblib"
_CACHED_ARTIFACT: Optional[Dict[str, Any]] = None


def _load_artifact() -> Optional[Dict[str, Any]]:
    global _CACHED_ARTIFACT
    if _CACHED_ARTIFACT is not None:
        return _CACHED_ARTIFACT
    if MODEL_PATH.exists():
        _CACHED_ARTIFACT = joblib.load(MODEL_PATH)
        return _CACHED_ARTIFACT
    return None


def predict_lab_abnormality_profile(analyzed_tests: List[Dict[str, Any]]) -> Dict[str, Any]:
    """Run ML inference on verified/analyzed lab parameters to classify abnormality tier."""
    artifact = _load_artifact()
    if artifact is None:
        return {
            "available": False,
            "reason": "Lab abnormality ML artifact not trained yet.",
        }

    total = len(analyzed_tests)
    normal_count = sum(1 for t in analyzed_tests if t.get("status") == "normal")
    low_count = sum(1 for t in analyzed_tests if t.get("status") == "low")
    high_count = sum(1 for t in analyzed_tests if t.get("status") == "high")

    z_devs: List[float] = []
    crit_count = 0
    for t in analyzed_tests:
        val = t.get("value")
        lo = t.get("ref_low")
        hi = t.get("ref_high")
        if isinstance(val, (int, float)) and isinstance(lo, (int, float)) and isinstance(hi, (int, float)) and hi > lo:
            mid = (lo + hi) / 2.0
            half_span = max((hi - lo) / 2.0, 1e-6)
            z = abs(float(val) - mid) / half_span
            z_devs.append(z)
            if z >= 2.2:
                crit_count += 1

    max_z = max(z_devs) if z_devs else (1.5 if (low_count + high_count) > 0 else 0.2)
    mean_z = (sum(z_devs) / len(z_devs)) if z_devs else max_z
    abn_ratio = (low_count + high_count) / max(1, total)

    features = pd.DataFrame(
        [
            {
                "total_tests": float(total),
                "normal_count": float(normal_count),
                "low_count": float(low_count),
                "high_count": float(high_count),
                "abnormality_ratio": float(round(abn_ratio, 4)),
                "max_abs_z_deviation": float(round(max_z, 4)),
                "mean_abs_z_deviation": float(round(mean_z, 4)),
                "critical_deviation_count": float(crit_count),
            }
        ],
        columns=artifact["feature_names"],
    )

    model = artifact["model"]
    pred_idx = int(model.predict(features)[0])
    probs = model.predict_proba(features)[0]
    labels = artifact["class_labels"]

    return {
        "available": True,
        "model_name": artifact["model_name"],
        "model_version": artifact["version"],
        "predicted_tier": labels[pred_idx],
        "confidence": round(float(probs[pred_idx]), 4),
        "class_probabilities": {
            labels[i]: round(float(probs[i]), 4) for i in range(len(labels))
        },
        "metrics": artifact.get("metrics", {}),
        "disclaimer": artifact.get("disclaimer"),
    }
