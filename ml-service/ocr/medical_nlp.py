"""Medical Document NLP & Terminology Normalization Engine.

Extracts structured patient metadata (name, age, gender, report date, lab name)
and normalizes laboratory test names across CBC, LFT, KFT, Lipid Profile, Thyroid,
Diabetes, Vitamins, and Minerals while strictly preserving original values and
reference ranges.
"""

from __future__ import annotations

import re
from typing import Any, Dict, List, Optional

TEST_SYNONYMS: Dict[str, List[str]] = {
    # CBC
    "hemoglobin": ["hemoglobin", "haemoglobin", "hb", "hgb"],
    "rbc": ["rbc", "red blood cell", "total rbc", "erythrocyte count"],
    "wbc": ["wbc", "white blood cell", "total leucocyte count", "tlc", "leukocyte count"],
    "platelets": ["platelet", "platelets", "platelet count", "plt"],
    "mcv": ["mcv", "mean corpuscular volume"],
    "mch": ["mch", "mean corpuscular hemoglobin"],
    "mchc": ["mchc", "mean corpuscular hemoglobin concentration"],
    "rdw": ["rdw", "rdw-cv", "red cell distribution width"],
    "neutrophils": ["neutrophils", "neutrophil", "polymorphs"],
    "lymphocytes": ["lymphocytes", "lymphocyte"],
    # LFT
    "alt_sgpt": ["alt", "sgpt", "alanine aminotransferase", "alanine transaminase"],
    "ast_sgot": ["ast", "sgot", "aspartate aminotransferase", "aspartate transaminase"],
    "alp": ["alp", "alkaline phosphatase"],
    "total_bilirubin": ["total bilirubin", "bilirubin total", "t. bilirubin"],
    "albumin": ["albumin", "serum albumin"],
    "total_protein": ["total protein", "serum protein"],
    # KFT
    "creatinine": ["creatinine", "serum creatinine", "s. creatinine"],
    "urea": ["urea", "blood urea", "serum urea"],
    "bun": ["bun", "blood urea nitrogen"],
    "uric_acid": ["uric acid", "serum uric acid"],
    "egfr": ["egfr", "estimated gfr", "glomerular filtration rate"],
    # Lipid Profile
    "total_cholesterol": ["total cholesterol", "cholesterol total", "serum cholesterol"],
    "hdl_cholesterol": ["hdl", "hdl cholesterol", "hdl-c"],
    "ldl_cholesterol": ["ldl", "ldl cholesterol", "ldl-c"],
    "triglycerides": ["triglycerides", "triglyceride", "tg"],
    "vldl": ["vldl", "vldl cholesterol"],
    # Thyroid
    "tsh": ["tsh", "thyroid stimulating hormone"],
    "t3": ["t3", "total t3", "triiodothyronine"],
    "t4": ["t4", "total t4", "thyroxine"],
    "free_t3": ["free t3", "ft3"],
    "free_t4": ["free t4", "ft4"],
    # Other
    "fasting_glucose": ["fasting blood sugar", "fbs", "fasting glucose", "blood glucose fasting"],
    "hba1c": ["hba1c", "glycated hemoglobin", "a1c"],
    "vitamin_b12": ["vitamin b12", "vit b12", "cyanocobalamin", "b12"],
    "vitamin_d": ["vitamin d", "vit d", "25-oh vitamin d", "25 hydroxy vitamin d"],
    "calcium": ["calcium", "serum calcium"],
    "iron": ["iron", "serum iron"],
    "ferritin": ["ferritin", "serum ferritin"],
}


def extract_patient_demographics(raw_text: str) -> Dict[str, Optional[str]]:
    """Extract age and gender from medical report header text if present."""
    age: Optional[str] = None
    gender: Optional[str] = None

    age_match = re.search(
        r"(?:age|age/sex|age\s*&\s*sex)\s*[:\-]?\s*(\d{1,3})\s*(?:yrs?|years?|y)?",
        raw_text,
        re.IGNORECASE,
    )
    if age_match:
        val = int(age_match.group(1))
        if 0 < val <= 120:
            age = f"{val} years"

    gender_match = re.search(
        r"(?:sex|gender|age/sex)\s*[:\-/]?\s*(?:\d{1,3}\s*(?:yrs?|y)?\s*[/\-]?\s*)?(male|female|m|f|other)\b",
        raw_text,
        re.IGNORECASE,
    )
    if gender_match:
        g = gender_match.group(1).strip().lower()
        if g in {"m", "male"}:
            gender = "Male"
        elif g in {"f", "female"}:
            gender = "Female"
        else:
            gender = "Other"

    return {"age": age, "gender": gender}


def normalize_test_name(raw_name: str) -> str:
    """Map a raw extracted test name to its canonical key if recognized."""
    cleaned = re.sub(r"[^a-z0-9\s\.\-]", " ", (raw_name or "").lower()).strip()
    cleaned = re.sub(r"\s+", " ", cleaned)
    for canonical, aliases in TEST_SYNONYMS.items():
        for alias in aliases:
            if cleaned == alias or re.search(rf"\b{re.escape(alias)}\b", cleaned):
                return canonical
    return re.sub(r"\s+", "_", cleaned) or "unknown_test"


def enrich_parsed_report(parsed_report: Dict[str, Any], raw_text: str) -> Dict[str, Any]:
    """Attach NLP-extracted demographics and canonical test keys without altering values."""
    demographics = extract_patient_demographics(raw_text or "")
    enriched = dict(parsed_report)
    enriched.setdefault("age", demographics["age"])
    enriched.setdefault("gender", demographics["gender"])
    if not enriched.get("age"):
        enriched["age"] = demographics["age"]
    if not enriched.get("gender"):
        enriched["gender"] = demographics["gender"]

    tests: List[Dict[str, Any]] = []
    for t in enriched.get("tests", []):
        item = dict(t)
        if not item.get("canonical_name"):
            item["canonical_name"] = normalize_test_name(item.get("test_name", ""))
        tests.append(item)
    enriched["tests"] = tests
    return enriched
