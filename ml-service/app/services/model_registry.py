"""Model registry, symptom canonicalization, local/global explainability, and OOD detector.

Loads the Phase 1–3 dataset-trained champion model bundle (`model_artifacts/triage_classifier.joblib`)
trained on the leak-free deduplicated 60-disease, 179-symptom cohort from
Disease-Symptom-Extensive-Clean (56,762 unique records across 12 medical specializations).
"""

from __future__ import annotations

import json
import os
import re
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

import joblib
import numpy as np
from scipy.special import logsumexp

ML_SERVICE_ROOT = Path(__file__).resolve().parents[2]
REPO_ROOT = ML_SERVICE_ROOT.parent
DEFAULT_ARTIFACT_PATH = ML_SERVICE_ROOT / "model_artifacts" / "triage_classifier.joblib"
EVAL_REPORT_PATH = REPO_ROOT / "reports" / "phase5_6_7_evaluation_report.json"

CLINICAL_LIMITATIONS_TEXT = (
    "Educational research decision-support output trained on the deduplicated 60-disease, "
    "179-symptom Disease-Symptom-Extensive-Clean cohort (56,762 unique records). "
    "Model scores represent symptom-pattern similarity within these 60 conditions only."
)

SAFETY_DISCLAIMER_TEXT = (
    "NOT a medical diagnosis or clinically validated diagnostic tool. "
    "Never overrides deterministic emergency safety red-flag rules or licensed physician judgment."
)

CAUSATION_DISCLAIMER_TEXT = (
    "Feature attributions reflect statistical log-odds and permutation associations learned from "
    "curated symptom-disease tables — they do NOT demonstrate clinical or biological causation."
)


def normalize_symptom_token(raw: str) -> str:
    """Normalize an input symptom string into canonical lowercase snake_case."""
    cleaned = raw.strip().lower()
    cleaned = re.sub(r"[^a-z0-9]+", "_", cleaned)
    cleaned = re.sub(r"_+", "_", cleaned).strip("_")
    return cleaned


# Common natural-language & Hindi/Hinglish clinical synonyms -> canonical 179-symptom vocabulary
COMMON_SYNONYM_MAP: Dict[str, List[str]] = {
    "body_pain": ["ache_all_over", "muscle_pain"],
    "body_ache": ["ache_all_over", "muscle_pain"],
    "badan_dard": ["ache_all_over", "muscle_pain"],
    "bukhar": ["fever"],
    "tez_bukhar": ["fever"],
    "high_fever": ["fever"],
    "mild_fever": ["fever"],
    "khansi": ["cough"],
    "sukhi_khansi": ["cough"],
    "dry_cough": ["cough"],
    "sar_dard": ["headache"],
    "sir_dard": ["headache"],
    "pet_dard": ["sharp_abdominal_pain"],
    "stomach_ache": ["sharp_abdominal_pain"],
    "stomach_pain": ["sharp_abdominal_pain"],
    "gala_kharab": ["sore_throat"],
    "seene_me_dard": ["sharp_chest_pain"],
    "seene_mein_dard": ["sharp_chest_pain"],
    "chest_discomfort": ["chest_tightness"],
    "sans_phoolna": ["shortness_of_breath"],
    "saans_phoolna": ["shortness_of_breath"],
    "breathing_difficulty": ["shortness_of_breath"],
    "chakkar": ["dizziness"],
    "chakkar_aana": ["dizziness"],
    "ulti": ["vomiting"],
    "ji_machlana": ["nausea"],
    "kabz": ["constipation"],
    "loose_motion": ["diarrhea"],
    "dast": ["diarrhea"],
    "khujli": ["itching_of_skin"],
    "jalan": ["heartburn"],
    "acidity": ["heartburn"],
    "acid_reflux": ["heartburn"],
    "gas": ["abdominal_distention"],
    "bloating": ["abdominal_distention"],
    "tiredness": ["fatigue"],
    "thakan": ["fatigue"],
    "kamzori": ["weakness"],
    "kamar_dard": ["low_back_pain"],
    "back_ache": ["back_pain"],
    "joint_ache": ["joint_pain"],
    "jodon_me_dard": ["joint_pain"],
    "cold": ["nasal_congestion", "coryza"],
    "zukam": ["nasal_congestion", "coryza"],
    "sardi": ["nasal_congestion", "coryza"],
    "sneezing": ["sneezing"],
    "chheenk": ["sneezing"],
    "eye_redness": ["itchiness_of_eye"],
    "blurred_vision": ["diminished_vision"],
    "sleeplessness": ["insomnia"],
    "neend_na_aana": ["insomnia"],
    "lower_back_pain": ["low_back_pain"],
    "itching": ["itching_of_skin"],
    "rash": ["skin_rash"],
    "chest_pain": ["sharp_chest_pain"],
    "breathing_problem": ["shortness_of_breath"],
    "migraine": ["headache"],
}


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
        self.test_metrics_summary: Dict[str, Any] = {}
        self.specialization_top1_accuracy: Optional[float] = None
        self.calibration_summary: Dict[str, Any] = {}
        self.ood_thresholds: Dict[str, Any] = {}
        self.global_top_features: List[Dict[str, Any]] = []
        self.backup_models: Dict[str, Any] = {}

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
            self.test_metrics_summary = dict(bundle.get("test_metrics_summary", {}))
            self.specialization_top1_accuracy = bundle.get("specialization_top1_accuracy")
            self.calibration_summary = dict(bundle.get("calibration_summary", {}))
            self.ood_thresholds = dict(bundle.get("ood_thresholds", {}))
            self.global_top_features = list(bundle.get("global_top_features", []))
            self.backup_models = dict(bundle.get("backup_models", {}))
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
        self.test_metrics_summary = {}
        self.specialization_top1_accuracy = None
        self.calibration_summary = {}
        self.ood_thresholds = {}
        self.global_top_features = []
        self.backup_models = {}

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
            elif token in COMMON_SYNONYM_MAP:
                for target in COMMON_SYNONYM_MAP[token]:
                    if target in self.feature_index:
                        resolved_targets.append(target)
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
                    unmatched.append(str(raw_sym).strip())

        return vec, matched, unmatched

    def _compute_ood_diagnostics(
        self,
        vec: np.ndarray,
        matched: List[str],
        unmatched: List[str],
    ) -> Tuple[float, bool, List[str]]:
        """Assess whether the input symptom vector is Out-of-Distribution (OOD)."""
        reasons: List[str] = []
        joint_ll = 0.0

        nb_clf = getattr(self.model, "named_steps", {}).get("clf") if hasattr(self.model, "named_steps") else None
        if nb_clf is not None and hasattr(nb_clf, "_joint_log_likelihood"):
            jll = nb_clf._joint_log_likelihood(vec)
            joint_ll = float(logsumexp(jll, axis=1)[0])
        elif hasattr(self.model, "predict_proba"):
            joint_ll = 0.0

        total_tokens = len(matched) + len(unmatched)
        if len(matched) == 0:
            reasons.append("Zero submitted symptoms matched the canonical 179-symptom training vocabulary.")
        elif total_tokens > 0 and (len(unmatched) / total_tokens) > 0.5:
            reasons.append(
                f"Majority of submitted symptoms ({len(unmatched)}/{total_tokens}) are outside the trained vocabulary."
            )

        max_expected = int(self.ood_thresholds.get("max_expected_symptoms", 14))
        if len(matched) > max_expected:
            reasons.append(
                f"Active symptom count ({len(matched)}) exceeds training cohort maximum ({max_expected})."
            )

        p01 = self.ood_thresholds.get("joint_log_likelihood_p01")
        if len(matched) > 0 and p01 is not None and joint_ll < float(p01):
            reasons.append(
                f"Symptom combination joint log-likelihood ({joint_ll:.2f}) falls below the 1st percentile training distribution ({float(p01):.2f})."
            )

        return round(joint_ll, 4), len(reasons) > 0, reasons

    def _compute_local_contributions(
        self,
        matched: List[str],
        class_idx: int,
        limit: int = 8,
    ) -> List[Dict[str, Any]]:
        """Exact additive log-odds contrast for matched symptoms on BernoulliNB."""
        nb_clf = getattr(self.model, "named_steps", {}).get("clf") if hasattr(self.model, "named_steps") else None
        if nb_clf is None or not hasattr(nb_clf, "feature_log_prob_"):
            return [
                {
                    "symptom": sym,
                    "contribution_score": 0.0,
                    "direction": "supports",
                    "note": "Matched canonical input symptom (exact log-odds attribution unavailable for current estimator).",
                }
                for sym in matched[:limit]
            ]

        log_p1 = nb_clf.feature_log_prob_[class_idx]  # log P(x_j=1 | c)
        log_p0 = np.log(np.maximum(1.0 - np.exp(log_p1), 1e-12))  # log P(x_j=0 | c)
        mean_log_p1 = np.mean(nb_clf.feature_log_prob_, axis=0)
        mean_log_p0 = np.mean(np.log(np.maximum(1.0 - np.exp(nb_clf.feature_log_prob_), 1e-12)), axis=0)

        # Differential log-odds for switching x_j from 0 -> 1 for class c relative to average class
        class_log_odds = (log_p1 - log_p0) - (mean_log_p1 - mean_log_p0)

        items: List[Dict[str, Any]] = []
        for sym in matched:
            idx = self.feature_index.get(sym)
            if idx is None:
                continue
            score = float(class_log_odds[idx])
            items.append(
                {
                    "symptom": sym,
                    "contribution_score": round(score, 4),
                    "direction": "supports" if score >= 0 else "opposes",
                    "note": "Log-odds shift relative to 60-disease average (associational, non-causal).",
                }
            )

        items.sort(key=lambda item: abs(item["contribution_score"]), reverse=True)
        return items[:limit]

    def predict_top_k(self, raw_symptoms: List[str], top_k: int = 5) -> Dict[str, Any]:
        """Run inference and return calibrated predictions, uncertainty, OOD & insufficient-info checks."""
        if not self.is_loaded or self.model is None:
            raise RuntimeError("Model artifact is not loaded.")

        vec, matched, unmatched = self.vectorize_symptoms(raw_symptoms)
        probs = self.model.predict_proba(vec)[0]

        clipped = np.clip(probs, 1e-12, 1.0)
        entropy_bits = float(-np.sum(clipped * np.log2(clipped)))
        max_entropy = float(np.log2(max(len(self.classes), 2)))
        normalized_entropy = min(max(entropy_bits / max_entropy, 0.0), 1.0)

        sorted_indices = np.argsort(probs)[::-1]
        top1_prob = float(probs[int(sorted_indices[0])])
        top2_prob = float(probs[int(sorted_indices[1])]) if len(sorted_indices) > 1 else 0.0
        margin = max(0.0, top1_prob - top2_prob)

        if top1_prob >= 0.75 and entropy_bits < 1.2:
            confidence_tier = "HIGH"
        elif top1_prob >= 0.40 and entropy_bits < 2.5:
            confidence_tier = "MODERATE"
        else:
            confidence_tier = "LOW"

        _, ood_detected, ood_reasons = self._compute_ood_diagnostics(vec, matched, unmatched)

        min_matched = int(self.ood_thresholds.get("min_matched_symptoms_for_confident_inference", 2))
        insufficient_info = False
        insufficient_reason: Optional[str] = None
        if len(matched) == 0:
            insufficient_info = True
            insufficient_reason = "No recognized symptoms matched the model vocabulary; defaulting specialist guidance to General Physician."
        elif len(matched) < min_matched:
            insufficient_info = True
            insufficient_reason = (
                f"Only {len(matched)} canonical symptom matched (minimum {min_matched} recommended for differential specificity)."
            )
        elif entropy_bits > 2.5 or top1_prob < 0.35:
            insufficient_info = True
            insufficient_reason = (
                f"High prediction uncertainty (entropy={entropy_bits:.2f} bits, top score={top1_prob:.2f}); "
                "symptoms overlap multiple conditions."
            )

        top_indices = sorted_indices[:top_k]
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
        alt_spec = "General Physician"
        for pred in predictions[1:]:
            if pred["recommended_specialization"] != top_spec:
                alt_spec = pred["recommended_specialization"]
                break

        # Specialization consensus across top-5: if >=2 symptoms matched and predictions
        # favor a specific organ specialty, keep that specialist instead of defaulting to GP
        # just because individual conditions within that specialty split probability.
        spec_scores: Dict[str, float] = {}
        for pred in predictions[:5]:
            s = pred["recommended_specialization"]
            spec_scores[s] = spec_scores.get(s, 0.0) + float(pred["score"])
        non_gp_scores = {k: v for k, v in spec_scores.items() if k != "General Physician"}
        best_non_gp = max(non_gp_scores.items(), key=lambda kv: kv[1]) if non_gp_scores else (top_spec, 0.0)
        best_consensus_spec = max(spec_scores.items(), key=lambda kv: kv[1])[0] if spec_scores else top_spec
        best_consensus_prob = spec_scores.get(best_consensus_spec, 0.0)

        chosen_spec = best_non_gp[0] if best_non_gp[1] >= 0.35 else best_consensus_spec
        chosen_prob = best_non_gp[1] if best_non_gp[1] >= 0.35 else best_consensus_prob

        has_specialist_consensus = (
            len(matched) >= min_matched
            and not ood_detected
            and (chosen_prob >= 0.38 or (top1_prob >= 0.25 and entropy_bits <= 3.0))
        )

        if has_specialist_consensus:
            top_spec = chosen_spec
            if insufficient_info and entropy_bits <= 3.2:
                insufficient_info = False
                insufficient_reason = None
        elif insufficient_info or ood_detected:
            if top_spec != "General Physician":
                alt_spec = top_spec
            top_spec = "General Physician"

        contributing_features = self._compute_local_contributions(matched, int(sorted_indices[0]), limit=8)

        return {
            "predictions": predictions,
            "model_name": self.model_name or "BernoulliNB_alpha0.1",
            "model_version": self.model_version or "unknown",
            "calibrated_probabilities": bool(self.calibration_summary.get("calibrated", True)),
            "calibration_method": str(
                self.calibration_summary.get("method", "BernoulliNB calibrated posterior (Laplace alpha=0.1)")
            ),
            "uncertainty": {
                "entropy_bits": round(entropy_bits, 4),
                "normalized_entropy": round(normalized_entropy, 4),
                "top1_top2_margin": round(margin, 4),
                "confidence_tier": confidence_tier,
            },
            "insufficient_information": insufficient_info,
            "insufficient_information_reason": insufficient_reason,
            "ood_detected": ood_detected,
            "ood_reasons": ood_reasons,
            "contributing_features": contributing_features,
            "matched_symptoms": matched,
            "unmatched_symptoms": unmatched,
            "recommended_specialization": top_spec,
            "alternative_specialization": alt_spec,
            "prediction_entropy_bits": round(entropy_bits, 4),
            "limitations": CLINICAL_LIMITATIONS_TEXT,
            "safety_disclaimer": SAFETY_DISCLAIMER_TEXT,
        }

    def explain_prediction(self, raw_symptoms: List[str], top_k: int = 3) -> Dict[str, Any]:
        """Return detailed local symptom attributions and global permutation importances."""
        if not self.is_loaded or self.model is None:
            raise RuntimeError("Model artifact is not loaded.")

        vec, matched, unmatched = self.vectorize_symptoms(raw_symptoms)
        probs = self.model.predict_proba(vec)[0]
        clipped = np.clip(probs, 1e-12, 1.0)
        entropy_bits = float(-np.sum(clipped * np.log2(clipped)))
        joint_ll, ood_detected, ood_reasons = self._compute_ood_diagnostics(vec, matched, unmatched)

        sorted_indices = np.argsort(probs)[::-1]
        top1_prob = float(probs[int(sorted_indices[0])])
        insufficient_info = len(matched) < 2 or entropy_bits > 2.5 or top1_prob < 0.35

        explanations = []
        for cls_idx in sorted_indices[:top_k]:
            cond_name = self.classes[int(cls_idx)]
            spec_name = self.disease_to_specialization.get(cond_name, "General Physician")
            explanations.append(
                {
                    "condition": cond_name,
                    "score": round(float(probs[int(cls_idx)]), 4),
                    "recommended_specialization": spec_name,
                    "local_symptom_contributions": self._compute_local_contributions(
                        matched, int(cls_idx), limit=8
                    ),
                }
            )

        return {
            "model_name": self.model_name or "BernoulliNB_alpha0.1",
            "model_version": self.model_version or "unknown",
            "matched_symptoms": matched,
            "unmatched_symptoms": unmatched,
            "joint_log_likelihood": joint_ll,
            "ood_detected": ood_detected,
            "ood_reasons": ood_reasons,
            "insufficient_information": insufficient_info,
            "condition_explanations": explanations,
            "global_top_features": self.global_top_features[:15],
            "causation_disclaimer": CAUSATION_DISCLAIMER_TEXT,
        }

    def get_model_info(self) -> Dict[str, Any]:
        specializations = sorted(list(set(self.disease_to_specialization.values())))
        return {
            "model_loaded": self.is_loaded,
            "model_name": self.model_name,
            "model_version": self.model_version,
            "num_classes": len(self.classes),
            "num_features": len(self.feature_names),
            "classes": self.classes,
            "specializations": specializations,
            "calibrated_probabilities": bool(self.calibration_summary.get("calibrated", False)),
            "calibration_summary": self.calibration_summary,
            "ood_thresholds": self.ood_thresholds,
            "backup_models": self.backup_models,
            "dataset_summary": {
                "source": "Disease-Symptom-Extensive-Clean (MIT License)",
                "raw_records": 246945,
                "curated_cohort_unique_records": 56762,
                "train_records": 40544,
                "val_records": 8109,
                "test_records": 8109,
                "split_method": "StratifiedGroupKFold (zero feature-vector leakage across splits)",
            },
        }

    def get_metrics(self) -> Dict[str, Any]:
        if EVAL_REPORT_PATH.exists():
            with open(EVAL_REPORT_PATH, "r", encoding="utf-8") as f:
                report = json.load(f)
            raw_comp = report.get("phase5_and_6_all_9_models_comparison", {})
            compact_comp = {
                k: {
                    "cv_3fold_macro_f1_mean": v.get("cv_3fold_macro_f1_mean"),
                    "train_macro_f1": v.get("train_metrics", {}).get("macro_f1"),
                    "val_macro_f1": v.get("validation_metrics", {}).get("macro_f1"),
                    "test_accuracy": v.get("test_metrics", {}).get("accuracy"),
                    "test_balanced_accuracy": v.get("test_metrics", {}).get("balanced_accuracy"),
                    "test_macro_f1": v.get("test_metrics", {}).get("macro_f1"),
                    "test_top_3_accuracy": v.get("test_metrics", {}).get("top_3_accuracy"),
                    "test_log_loss": v.get("test_metrics", {}).get("log_loss"),
                    "test_ece": v.get("test_metrics", {}).get("expected_calibration_error_ece"),
                }
                for k, v in raw_comp.items()
            }
            return {
                "champion_model_name": report.get("champion_model_name", self.model_name or "unknown"),
                "champion_model_version": self.model_version or report.get("champion_model_version", "unknown"),
                "champion_independent_test_metrics": report.get("champion_independent_test_metrics", self.test_metrics_summary),
                "specialization_recommendation_metrics": report.get("specialization_recommendation_metrics", {}),
                "model_comparison_summary": compact_comp,
                "hyperparameter_tuning_trials": report.get("phase7_hyperparameter_tuning_trials", []),
                "global_top_features": self.global_top_features[:15],
            }

        return {
            "champion_model_name": self.model_name or "unknown",
            "champion_model_version": self.model_version or "unknown",
            "champion_independent_test_metrics": self.test_metrics_summary,
            "specialization_recommendation_metrics": {
                "top_1_accuracy": self.specialization_top1_accuracy,
            },
            "model_comparison_summary": {},
            "hyperparameter_tuning_trials": [],
            "global_top_features": self.global_top_features[:15],
        }


model_registry = ModelRegistry()
