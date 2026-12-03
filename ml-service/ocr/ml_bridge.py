"""Verified OCR-to-ML Bridge.

Enforces three strict invariants:
1. Verification Gate: Unverified OCR extractions NEVER enter the ML prediction pipeline.
2. Zero Fabrication: If the trained 179-symptom BernoulliNB model requires symptom features
   that are absent, those symptoms are NEVER fabricated from lab values.
3. Strict Confidence Separation: EasyOCR text-recognition confidence is always returned
   separately from ML prediction posterior confidence.
"""

from __future__ import annotations

from typing import Any, Dict, List, Optional, Tuple

from app.services.model_registry import model_registry
from ocr.lab_ml_model import predict_lab_abnormality_profile
from ocr.parser import parse_number_token

# Standardized numerical medical features produced from verified OCR lab values
STANDARD_LAB_FEATURES: Dict[str, Dict[str, Any]] = {
    "hemoglobin": {"feature_name": "lab_hemoglobin_g_dl", "standard_unit": "g/dL"},
    "wbc": {"feature_name": "lab_wbc_cells_ul", "standard_unit": "cells/uL"},
    "platelets": {"feature_name": "lab_platelets_cells_ul", "standard_unit": "cells/uL"},
    "rbc": {"feature_name": "lab_rbc_million_ul", "standard_unit": "million/uL"},
    "hematocrit": {"feature_name": "lab_hematocrit_pct", "standard_unit": "%"},
    "mcv": {"feature_name": "lab_mcv_fl", "standard_unit": "fL"},
    "fasting_glucose": {"feature_name": "lab_fasting_glucose_mg_dl", "standard_unit": "mg/dL"},
    "pp_glucose": {"feature_name": "lab_pp_glucose_mg_dl", "standard_unit": "mg/dL"},
    "random_glucose": {"feature_name": "lab_random_glucose_mg_dl", "standard_unit": "mg/dL"},
    "blood_glucose": {"feature_name": "lab_glucose_mg_dl", "standard_unit": "mg/dL"},
    "hba1c": {"feature_name": "lab_hba1c_pct", "standard_unit": "%"},
    "total_bilirubin": {"feature_name": "lab_total_bilirubin_mg_dl", "standard_unit": "mg/dL"},
    "direct_bilirubin": {"feature_name": "lab_direct_bilirubin_mg_dl", "standard_unit": "mg/dL"},
    "alt_sgpt": {"feature_name": "lab_alt_sgpt_u_l", "standard_unit": "U/L"},
    "ast_sgot": {"feature_name": "lab_ast_sgot_u_l", "standard_unit": "U/L"},
    "alp": {"feature_name": "lab_alp_u_l", "standard_unit": "U/L"},
    "albumin": {"feature_name": "lab_albumin_g_dl", "standard_unit": "g/dL"},
    "creatinine": {"feature_name": "lab_creatinine_mg_dl", "standard_unit": "mg/dL"},
    "bun": {"feature_name": "lab_bun_mg_dl", "standard_unit": "mg/dL"},
    "uric_acid": {"feature_name": "lab_uric_acid_mg_dl", "standard_unit": "mg/dL"},
    "egfr": {"feature_name": "lab_egfr_ml_min", "standard_unit": "mL/min/1.73m2"},
    "sodium": {"feature_name": "lab_sodium_meq_l", "standard_unit": "mEq/L"},
    "potassium": {"feature_name": "lab_potassium_meq_l", "standard_unit": "mEq/L"},
    "total_cholesterol": {"feature_name": "lab_total_cholesterol_mg_dl", "standard_unit": "mg/dL"},
    "hdl_cholesterol": {"feature_name": "lab_hdl_mg_dl", "standard_unit": "mg/dL"},
    "ldl_cholesterol": {"feature_name": "lab_ldl_mg_dl", "standard_unit": "mg/dL"},
    "triglycerides": {"feature_name": "lab_triglycerides_mg_dl", "standard_unit": "mg/dL"},
    "tsh": {"feature_name": "lab_tsh_uiu_ml", "standard_unit": "uIU/mL"},
    "vitamin_d": {"feature_name": "lab_vitamin_d_ng_ml", "standard_unit": "ng/mL"},
    "vitamin_b12": {"feature_name": "lab_vitamin_b12_pg_ml", "standard_unit": "pg/mL"},
    "calcium": {"feature_name": "lab_calcium_mg_dl", "standard_unit": "mg/dL"},
}


def _convert_to_standard_unit(canonical: str, value: float, raw_unit: Optional[str]) -> Tuple[float, str, bool]:
    """Normalize verified numeric units cleanly; returns (converted_val, standard_unit, converted_flag)."""
    spec = STANDARD_LAB_FEATURES[canonical]
    std_unit = spec["standard_unit"]
    unit = (raw_unit or "").strip().lower()

    if not unit or unit == std_unit.lower():
        return round(value, 4), std_unit, False

    if canonical in {"hemoglobin", "albumin", "total_protein"} and unit == "g/l":
        return round(value / 10.0, 4), std_unit, True

    if canonical in {"wbc", "platelets"}:
        if unit in {"k/ul", "10^3/ul", "x10^9/l", "10^9/l"}:
            return round(value * 1000.0, 4), std_unit, True
        if "lakh" in unit:
            return round(value * 100_000.0, 4), std_unit, True

    if canonical in {"fasting_glucose", "pp_glucose", "random_glucose", "blood_glucose"} and unit == "mmol/l":
        return round(value * 18.0182, 4), std_unit, True

    if canonical in {"total_cholesterol", "hdl_cholesterol", "ldl_cholesterol"} and unit == "mmol/l":
        return round(value * 38.67, 4), std_unit, True

    if canonical == "triglycerides" and unit == "mmol/l":
        return round(value * 88.57, 4), std_unit, True

    if canonical == "creatinine" and unit == "umol/l":
        return round(value / 88.4, 4), std_unit, True

    if canonical in {"total_bilirubin", "direct_bilirubin"} and unit == "umol/l":
        return round(value / 17.1, 4), std_unit, True

    if canonical == "vitamin_d" and unit == "nmol/l":
        return round(value / 2.496, 4), std_unit, True

    return round(value, 4), std_unit, False


def _canonicalize_test_key(test: Dict[str, Any]) -> str:
    canonical = str(test.get("canonical_name") or "").strip().lower()
    if canonical in STANDARD_LAB_FEATURES:
        return canonical
    name = str(test.get("test_name") or "").strip().lower()
    alias_map = {
        "hemoglobin": "hemoglobin",
        "hb": "hemoglobin",
        "wbc": "wbc",
        "wbc count": "wbc",
        "platelets": "platelets",
        "platelet count": "platelets",
        "rbc": "rbc",
        "rbc count": "rbc",
        "glucose": "blood_glucose",
        "fasting blood glucose": "fasting_glucose",
        "hba1c": "hba1c",
        "total cholesterol": "total_cholesterol",
        "hdl cholesterol": "hdl_cholesterol",
        "ldl cholesterol": "ldl_cholesterol",
        "triglycerides": "triglycerides",
        "serum creatinine": "creatinine",
        "creatinine": "creatinine",
        "tsh": "tsh",
        "alt (sgpt)": "alt_sgpt",
        "ast (sgot)": "ast_sgot",
        "total bilirubin": "total_bilirubin",
        "vitamin d (25-oh)": "vitamin_d",
        "vitamin b12": "vitamin_b12",
    }
    return alias_map.get(name, canonical or name.replace(" ", "_"))


def build_normalized_lab_features(tests: List[Dict[str, Any]]) -> Dict[str, Any]:
    """Convert verified lab tests into cleaned, standardized numerical features with explicit missing tracking."""
    normalized: Dict[str, Dict[str, Any]] = {}
    for test in tests:
        canonical = _canonicalize_test_key(test)
        if canonical not in STANDARD_LAB_FEATURES:
            continue
        raw_val = test.get("value")
        if isinstance(raw_val, (int, float)) and not isinstance(raw_val, bool):
            num_val = float(raw_val)
        elif isinstance(raw_val, str):
            num_val = parse_number_token(raw_val)
        else:
            num_val = None

        if num_val is None:
            continue

        conv_val, std_unit, converted = _convert_to_standard_unit(canonical, num_val, test.get("unit"))
        feat_key = STANDARD_LAB_FEATURES[canonical]["feature_name"]
        normalized[feat_key] = {
            "value": conv_val,
            "standard_unit": std_unit,
            "original_value": raw_val,
            "original_unit": test.get("unit"),
            "unit_converted": converted,
            "source_test": test.get("test_name") or canonical,
        }

    all_feature_keys = [cfg["feature_name"] for cfg in STANDARD_LAB_FEATURES.values()]
    missing_features = [k for k in all_feature_keys if k not in normalized]
    present_count = len(normalized)
    total_count = len(all_feature_keys)

    return {
        "normalized_lab_features": normalized,
        "numeric_feature_vector": {k: v["value"] for k, v in normalized.items()},
        "missing_lab_features": missing_features,
        "present_feature_count": present_count,
        "total_standard_lab_features": total_count,
        "feature_completeness_ratio": round(present_count / max(total_count, 1), 4),
    }


def integrate_verified_ocr_with_ml(
    tests: List[Dict[str, Any]],
    is_verified: bool,
    ocr_confidence: Optional[float] = None,
    symptoms: Optional[List[str]] = None,
    top_k: int = 5,
) -> Dict[str, Any]:
    """Integrate verified OCR lab values with the existing symptom ML pipeline without fabrication."""
    ocr_conf_summary = {
        "average_ocr_confidence": round(float(ocr_confidence), 4) if ocr_confidence is not None else None,
        "low_confidence_flag": bool(ocr_confidence is not None and float(ocr_confidence) < 0.75),
        "confidence_source": "EasyOCR text recognition score (document legibility, NOT clinical probability)",
    }

    if not is_verified:
        return {
            "verified_gate_passed": False,
            "block_reason": (
                "Unverified OCR values are strictly blocked from entering the ML pipeline. "
                "Please review, correct, and confirm your extracted values first."
            ),
            "normalized_lab_features": {},
            "numeric_feature_vector": {},
            "missing_lab_features": [],
            "feature_completeness_ratio": 0.0,
            "ml_model_invoked": False,
            "ml_model_not_invoked_reason": "Awaiting patient verification before ML feature generation.",
            "ml_predictions": None,
            "ocr_confidence_summary": ocr_conf_summary,
            "ml_confidence_summary": None,
            "confidence_separation_note": (
                "OCR recognition confidence measures character legibility only and is kept strictly separate from ML model posterior probabilities."
            ),
        }

    feature_bundle = build_normalized_lab_features(tests)
    clean_symptoms = [str(s).strip() for s in (symptoms or []) if str(s).strip()]

    ml_predictions: Optional[Dict[str, Any]] = None
    ml_invoked = False
    ml_reason: Optional[str] = None
    ml_conf_summary: Dict[str, Any] = {
        "ml_model_invoked": False,
        "model_name": model_registry.model_name,
        "model_version": model_registry.model_version,
        "top_prediction_score": None,
        "confidence_tier": None,
        "entropy_bits": None,
        "ood_detected": None,
        "missing_required_symptom_features": len(model_registry.feature_names),
        "confidence_source": "Symptom classifier not invoked without patient-reported symptoms",
    }

    if not model_registry.is_loaded:
        ml_reason = "Trained symptom classification artifact is currently not loaded."
    elif len(clean_symptoms) == 0:
        ml_reason = (
            f"Existing trained ML model ({model_registry.model_name or 'BernoulliNB_alpha0.1'}) expects "
            f"{len(model_registry.feature_names)} binary symptom features. Missing symptom features were NOT "
            "fabricated from lab tests; submit reported symptoms or link a triage session to run ML prediction."
        )
    else:
        ml_predictions = model_registry.predict_top_k(clean_symptoms, top_k=top_k)
        ml_invoked = True
        top_pred = (ml_predictions.get("predictions") or [{}])[0]
        unc = ml_predictions.get("uncertainty") or {}
        matched_count = len(ml_predictions.get("matched_symptoms") or [])
        ml_conf_summary = {
            "ml_model_invoked": True,
            "model_name": ml_predictions.get("model_name"),
            "model_version": ml_predictions.get("model_version"),
            "top_prediction_condition": top_pred.get("condition"),
            "top_prediction_score": top_pred.get("score"),
            "confidence_tier": unc.get("confidence_tier"),
            "entropy_bits": unc.get("entropy_bits"),
            "ood_detected": ml_predictions.get("ood_detected"),
            "matched_symptom_features": matched_count,
            "missing_or_absent_symptom_features": max(0, len(model_registry.feature_names) - matched_count),
            "confidence_source": "BernoulliNB_alpha0.1 calibrated symptom posterior (strictly separate from EasyOCR score)",
        }

    lab_abnormality_ml = predict_lab_abnormality_profile(tests)

    return {
        "verified_gate_passed": True,
        "block_reason": None,
        **feature_bundle,
        "ml_model_invoked": ml_invoked,
        "ml_model_not_invoked_reason": ml_reason,
        "ml_predictions": ml_predictions,
        "lab_abnormality_ml": lab_abnormality_ml,
        "ocr_confidence_summary": ocr_conf_summary,
        "ml_confidence_summary": ml_conf_summary,
        "confidence_separation_note": (
            "OCR extraction confidence reflects EasyOCR character legibility; ML prediction confidence "
            "reflects calibrated symptom-disease posterior entropy and is computed separately."
        ),
    }
