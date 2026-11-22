"""Model registry and symptom canonicalization engine for Smart Health Triage ML Service.

Loads the Phase 5–7 dataset-trained model bundle (`model_artifacts/triage_classifier.joblib`)
trained on the leak-free deduplicated 60-disease, 179-symptom cohort from
Disease-Symptom-Extensive-Clean (56,762 unique records across 12 medical specializations).
"""

from __future__ import annotations

import os
import re
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

import joblib
import numpy as np

ML_SERVICE_ROOT = Path(__file__).resolve().parents[2]
DEFAULT_ARTIFACT_PATH = ML_SERVICE_ROOT / "model_artifacts" / "triage_classifier.joblib"


def normalize_symptom_token(raw: str) -> str:
    """Normalize an input symptom string into canonical lowercase snake_case."""
    cleaned = raw.strip().lower()
    cleaned = re.sub(r"[^a-z0-9]+", "_", cleaned)
    cleaned = re.sub(r"_+", "_", cleaned).strip("_")
    return cleaned


class ModelRegistry:
    def __init__(self) -> None:
        self.model: Optional[Any] = None
        self.model_name: Optional[str] = None
        self.model_version: Optional[str] = None
        self.classes: List[str] = []
        self.feature_names: List[str] = []
        self.feature_index: Dict[str, int] = {}
        self.disease_to_specialization: Dict[str, str] = {}
        self.frontend_lexicon_to_canonical: Dict[str, List[str]] = {}
        self.historical_to_canonical: Dict[str, str] = {}

    def try_load(self, artifact_path: str | Path | None = None) -> bool:
        env_path = os.getenv("ML_MODEL_ARTIFACT_PATH")
        if artifact_path is not None:
            path = Path(artifact_path)
        elif env_path:
            path = Path(env_path)
            if not path.is_absolute():
                path = ML_SERVICE_ROOT / path
        else:
            path = DEFAULT_ARTIFACT_PATH

        if not path.exists():
            self.reset()
            return False

        bundle = joblib.load(path)
        if isinstance(bundle, dict) and "model" in bundle:
            self.model = bundle["model"]
            self.model_name = str(bundle.get("model_name", "BernoulliNB_alpha0.1"))
            self.model_version = str(bundle.get("version", "unknown"))
            self.classes = [str(c) for c in bundle.get("classes", [])]
            self.feature_names = [str(f) for f in bundle.get("feature_names", [])]
            self.feature_index = {f: idx for idx, f in enumerate(self.feature_names)}
            self.disease_to_specialization = dict(bundle.get("disease_to_specialization", {}))
            self.frontend_lexicon_to_canonical = dict(bundle.get("frontend_lexicon_to_canonical", {}))
            self.historical_to_canonical = dict(bundle.get("historical_to_canonical", {}))
            return True

        self.reset()
        return False

    def reset(self) -> None:
        self.model = None
        self.model_name = None
        self.model_version = None
        self.classes = []
        self.feature_names = []
        self.feature_index = {}
        self.disease_to_specialization = {}
        self.frontend_lexicon_to_canonical = {}
        self.historical_to_canonical = {}

    @property
    def is_loaded(self) -> bool:
        return self.model is not None and len(self.feature_names) > 0 and len(self.classes) > 0

    def vectorize_symptoms(self, raw_symptoms: List[str]) -> Tuple[np.ndarray, List[str], List[str]]:
        """Map raw/lexicon/historical symptom names to the 179-dimensional canonical binary vector."""
        vec = np.zeros((1, len(self.feature_names)), dtype=np.float32)
        matched: List[str] = []
        unmatched: List[str] = []

        for raw_sym in raw_symptoms:
            if not raw_sym or not str(raw_sym).strip():
                continue
            token = normalize_symptom_token(str(raw_sym))
            resolved_targets: List[str] = []

            if token in self.feature_index:
                resolved_targets.append(token)
            elif token in self.frontend_lexicon_to_canonical:
                for target in self.frontend_lexicon_to_canonical[token]:
                    if target in self.feature_index:
                        resolved_targets.append(target)
            elif token in self.historical_to_canonical:
                target = self.historical_to_canonical[token]
                if target in self.feature_index:
                    resolved_targets.append(target)

            if resolved_targets:
                for target in resolved_targets:
                    vec[0, self.feature_index[target]] = 1.0
                    if target not in matched:
                        matched.append(target)
            else:
                if raw_sym not in unmatched:
                    unmatched.append(raw_sym)

        return vec, matched, unmatched

    def predict_top_k(self, raw_symptoms: List[str], top_k: int = 3) -> Dict[str, Any]:
        """Run inference and return top-k conditions, specializations, and Shannon entropy."""
        if not self.is_loaded or self.model is None:
            raise RuntimeError("Model artifact is not loaded.")

        vec, matched, unmatched = self.vectorize_symptoms(raw_symptoms)
        probs = self.model.predict_proba(vec)[0]

        clipped = np.clip(probs, 1e-12, 1.0)
        entropy_bits = float(-np.sum(clipped * np.log2(clipped)))

        top_indices = np.argsort(probs)[::-1][:top_k]
        predictions = []
        for rank_idx, cls_idx in enumerate(top_indices, start=1):
            cond_name = self.classes[int(cls_idx)]
            spec_name = self.disease_to_specialization.get(cond_name, "General Physician")
            predictions.append(
                {
                    "condition": cond_name,
                    "score": round(float(probs[int(cls_idx)]), 4),
                    "rank": rank_idx,
                    "recommended_specialization": spec_name,
                }
            )

        top_spec = predictions[0]["recommended_specialization"] if predictions else "General Physician"
        if not matched or entropy_bits > 3.2:
            top_spec = "General Physician"

        return {
            "predictions": predictions,
            "model_name": self.model_name or "BernoulliNB_alpha0.1",
            "model_version": self.model_version or "unknown",
            "matched_symptoms": matched,
            "unmatched_symptoms": unmatched,
            "recommended_specialization": top_spec,
            "prediction_entropy_bits": round(entropy_bits, 4),
        }


model_registry = ModelRegistry()
