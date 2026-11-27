"""Structured Medical Report Parser & Accuracy Validation Engine.

Covers CBC, LFT, KFT, Lipid Profile, Thyroid, Blood Sugar, Vitamin D / B12,
Electrolytes, and Vitals/Spirometry reports.

Strict Safety Rules:
1. NEVER invent missing numeric values or missing reference ranges.
   When a reference range is not explicitly printed in the report,
   `reference_range` MUST be None and `status` MUST be "needs_reference_range".
2. Detect duplicate tests, malformed numeric tokens, missing/unexpected units,
   implausible physiological values (for OCR typo warning only), unreadable text,
   and low OCR confidence (< 0.75).
"""

from __future__ import annotations

import re
from typing import Any, Dict, List, Optional, Tuple, Union

LOW_CONFIDENCE_THRESHOLD = 0.75

# Each catalog entry uses strict longest-alias priority during matching and does NOT contain default ranges.
LAB_TEST_CATALOG: List[Dict[str, Any]] = [
    # --- Complete Blood Count (CBC) ---
    {
        "canonical_name": "hemoglobin",
        "display_name": "Hemoglobin",
        "panel": "CBC",
        "aliases": [r"ha?emoglobin(?:\s*\(?hb\)?)?", r"\bhb\b"],
        "valid_units": ["g/dL", "g/dl", "gm/dL", "gm/dl", "gm%", "g%", "g/L"],
        "bounds": (1.0, 30.0),
    },
    {
        "canonical_name": "wbc",
        "display_name": "WBC",
        "panel": "CBC",
        "aliases": [
            r"total\s+leukocyte\s+count(?:\s*\(?tlc\)?)?",
            r"total\s+wbc(?:\s+count)?",
            r"wbc(?:\s+count)?",
            r"white\s+blood\s+cells?",
            r"\btlc\b",
        ],
        "valid_units": ["cells/cumm", "/cumm", "cells/uL", "/uL", "/mm3", "10^3/uL", "K/uL", "x10^9/L", "10^9/L"],
        "bounds": (0.2, 500000.0),
    },
    {
        "canonical_name": "platelets",
        "display_name": "Platelets",
        "panel": "CBC",
        "aliases": [r"platelet\s+count", r"platelets?", r"\bplt\b"],
        "valid_units": [
            "cells/cumm",
            "/cumm",
            "cells/uL",
            "/uL",
            "/mm3",
            "lakh/cumm",
            "lakh/uL",
            "lakhs/cumm",
            "10^3/uL",
            "K/uL",
            "10^9/L",
        ],
        "bounds": (1.0, 2_500_000.0),
    },
    {
        "canonical_name": "rbc",
        "display_name": "RBC Count",
        "panel": "CBC",
        "aliases": [r"total\s+rbc(?:\s+count)?", r"rbc(?:\s+count)?", r"red\s+blood\s+cells?"],
        "valid_units": ["million/uL", "mill/cumm", "millions/cumm", "M/uL", "10^6/uL", "10^12/L"],
        "bounds": (0.5, 15.0),
    },
    {
        "canonical_name": "hematocrit",
        "display_name": "Hematocrit (PCV)",
        "panel": "CBC",
        "aliases": [r"packed\s+cell\s+volume", r"ha?ematocrit(?:\s*\(?pcv\)?)?", r"\bpcv\b", r"\bhct\b"],
        "valid_units": ["%"],
        "bounds": (5.0, 80.0),
    },
    {
        "canonical_name": "mcv",
        "display_name": "MCV",
        "panel": "CBC",
        "aliases": [r"mean\s+corpuscular\s+volume", r"\bmcv\b"],
        "valid_units": ["fL", "fl"],
        "bounds": (30.0, 160.0),
    },
    {
        "canonical_name": "mch",
        "display_name": "MCH",
        "panel": "CBC",
        "aliases": [r"mean\s+corpuscular\s+ha?emoglobin(?!\s+concentration)", r"\bmch\b"],
        "valid_units": ["pg"],
        "bounds": (10.0, 60.0),
    },
    {
        "canonical_name": "mchc",
        "display_name": "MCHC",
        "panel": "CBC",
        "aliases": [r"mean\s+corpuscular\s+ha?emoglobin\s+concentration", r"\bmchc\b"],
        "valid_units": ["g/dL", "g/dl", "%"],
        "bounds": (15.0, 50.0),
    },
    {
        "canonical_name": "neutrophils",
        "display_name": "Neutrophils",
        "panel": "CBC",
        "aliases": [r"neutrophils?", r"polymorphs"],
        "valid_units": ["%", "cells/uL", "/uL"],
        "bounds": (0.0, 100000.0),
    },
    {
        "canonical_name": "lymphocytes",
        "display_name": "Lymphocytes",
        "panel": "CBC",
        "aliases": [r"lymphocytes?"],
        "valid_units": ["%", "cells/uL", "/uL"],
        "bounds": (0.0, 100000.0),
    },
    {
        "canonical_name": "eosinophils",
        "display_name": "Eosinophils",
        "panel": "CBC",
        "aliases": [r"eosinophils?"],
        "valid_units": ["%", "cells/uL", "/uL"],
        "bounds": (0.0, 50000.0),
    },
    {
        "canonical_name": "monocytes",
        "display_name": "Monocytes",
        "panel": "CBC",
        "aliases": [r"monocytes?"],
        "valid_units": ["%", "cells/uL", "/uL"],
        "bounds": (0.0, 50000.0),
    },
    {
        "canonical_name": "basophils",
        "display_name": "Basophils",
        "panel": "CBC",
        "aliases": [r"basophils?"],
        "valid_units": ["%", "cells/uL", "/uL"],
        "bounds": (0.0, 20000.0),
    },
    {
        "canonical_name": "rdw",
        "display_name": "RDW",
        "panel": "CBC",
        "aliases": [r"red\s+cell\s+distribution\s+width", r"rdw(?:\s*-\s*(?:cv|sd))?", r"\brdw\b"],
        "valid_units": ["%", "fL", "fl"],
        "bounds": (8.0, 80.0),
    },
    {
        "canonical_name": "esr",
        "display_name": "ESR",
        "panel": "CBC",
        "aliases": [r"erythrocyte\s+sedimentation\s+rate", r"\besr\b"],
        "valid_units": ["mm/hr", "mm/1st hr"],
        "bounds": (0.0, 200.0),
    },
    # --- Liver Function Test (LFT) ---
    {
        "canonical_name": "direct_bilirubin",
        "display_name": "Direct Bilirubin",
        "panel": "LFT",
        "aliases": [r"direct\s+bilirubin", r"bilirubin\s*\(?\s*direct\s*\)?", r"conjugated\s+bilirubin"],
        "valid_units": ["mg/dL", "mg/dl", "umol/L"],
        "bounds": (0.0, 40.0),
    },
    {
        "canonical_name": "indirect_bilirubin",
        "display_name": "Indirect Bilirubin",
        "panel": "LFT",
        "aliases": [r"indirect\s+bilirubin", r"bilirubin\s*\(?\s*indirect\s*\)?", r"unconjugated\s+bilirubin"],
        "valid_units": ["mg/dL", "mg/dl", "umol/L"],
        "bounds": (0.0, 40.0),
    },
    {
        "canonical_name": "total_bilirubin",
        "display_name": "Total Bilirubin",
        "panel": "LFT",
        "aliases": [r"total\s+bilirubin", r"bilirubin\s*\(?\s*total\s*\)?", r"serum\s+bilirubin"],
        "valid_units": ["mg/dL", "mg/dl", "umol/L"],
        "bounds": (0.0, 60.0),
    },
    {
        "canonical_name": "alt_sgpt",
        "display_name": "ALT (SGPT)",
        "panel": "LFT",
        "aliases": [r"alanine\s+(?:amino)?transferase", r"alt\s*\(?sgpt\)?", r"sgpt\s*\(?alt\)?", r"\bsgpt\b", r"\balt\b"],
        "valid_units": ["U/L", "IU/L", "u/l"],
        "bounds": (0.0, 10000.0),
    },
    {
        "canonical_name": "ast_sgot",
        "display_name": "AST (SGOT)",
        "panel": "LFT",
        "aliases": [r"aspartate\s+(?:amino)?transferase", r"ast\s*\(?sgot\)?", r"sgot\s*\(?ast\)?", r"\bsgot\b", r"\bast\b"],
        "valid_units": ["U/L", "IU/L", "u/l"],
        "bounds": (0.0, 10000.0),
    },
    {
        "canonical_name": "alp",
        "display_name": "Alkaline Phosphatase (ALP)",
        "panel": "LFT",
        "aliases": [r"alkaline\s+phosphatase", r"\balp\b"],
        "valid_units": ["U/L", "IU/L"],
        "bounds": (0.0, 5000.0),
    },
    {
        "canonical_name": "ggt",
        "display_name": "GGT",
        "panel": "LFT",
        "aliases": [r"gamma\s+glutamyl\s+transferase", r"\bggt\b"],
        "valid_units": ["U/L", "IU/L"],
        "bounds": (0.0, 5000.0),
    },
    {
        "canonical_name": "total_protein",
        "display_name": "Total Protein",
        "panel": "LFT",
        "aliases": [r"total\s+protein", r"serum\s+total\s+protein"],
        "valid_units": ["g/dL", "g/dl", "g/L"],
        "bounds": (1.0, 20.0),
    },
    {
        "canonical_name": "albumin",
        "display_name": "Serum Albumin",
        "panel": "LFT",
        "aliases": [r"serum\s+albumin", r"\balbumin\b"],
        "valid_units": ["g/dL", "g/dl", "g/L"],
        "bounds": (0.5, 12.0),
    },
    # --- Kidney Function Test (KFT) & Electrolytes ---
    {
        "canonical_name": "creatinine",
        "display_name": "Serum Creatinine",
        "panel": "KFT",
        "aliases": [r"serum\s+creatinine", r"\bcreatinine\b"],
        "valid_units": ["mg/dL", "mg/dl", "umol/L"],
        "bounds": (0.05, 50.0),
    },
    {
        "canonical_name": "bun",
        "display_name": "BUN",
        "panel": "KFT",
        "aliases": [r"blood\s+urea\s+nitrogen", r"\bbun\b"],
        "valid_units": ["mg/dL", "mg/dl", "mmol/L"],
        "bounds": (0.5, 250.0),
    },
    {
        "canonical_name": "blood_urea",
        "display_name": "Blood Urea",
        "panel": "KFT",
        "aliases": [r"blood\s+urea(?!\s+nitrogen)", r"serum\s+urea", r"\burea\b"],
        "valid_units": ["mg/dL", "mg/dl", "mmol/L"],
        "bounds": (1.0, 400.0),
    },
    {
        "canonical_name": "uric_acid",
        "display_name": "Uric Acid",
        "panel": "KFT",
        "aliases": [r"serum\s+uric\s+acid", r"uric\s+acid"],
        "valid_units": ["mg/dL", "mg/dl", "umol/L"],
        "bounds": (0.2, 30.0),
    },
    {
        "canonical_name": "egfr",
        "display_name": "eGFR",
        "panel": "KFT",
        "aliases": [r"estimated\s+gfr", r"\begfr\b"],
        "valid_units": ["mL/min/1.73m2", "ml/min/1.73m2", "mL/min"],
        "bounds": (1.0, 250.0),
    },
    {
        "canonical_name": "sodium",
        "display_name": "Sodium",
        "panel": "KFT",
        "aliases": [r"serum\s+sodium", r"sodium(?:\s*\(?na\+?\s*\)?)?"],
        "valid_units": ["mEq/L", "mmol/L"],
        "bounds": (80.0, 200.0),
    },
    {
        "canonical_name": "potassium",
        "display_name": "Potassium",
        "panel": "KFT",
        "aliases": [r"serum\s+potassium", r"potassium(?:\s*\(?k\+?\s*\)?)?"],
        "valid_units": ["mEq/L", "mmol/L"],
        "bounds": (1.0, 12.0),
    },
    {
        "canonical_name": "chloride",
        "display_name": "Chloride",
        "panel": "KFT",
        "aliases": [r"serum\s+chloride", r"chloride(?:\s*\(?cl-?\s*\)?)?"],
        "valid_units": ["mEq/L", "mmol/L"],
        "bounds": (50.0, 160.0),
    },
    # --- Lipid Profile (order specific sub-fractions before Total Cholesterol) ---
    {
        "canonical_name": "hdl_cholesterol",
        "display_name": "HDL Cholesterol",
        "panel": "LIPID_PROFILE",
        "aliases": [r"hdl\s*-?\s*cholesterol", r"\bhdl\b"],
        "valid_units": ["mg/dL", "mg/dl", "mmol/L"],
        "bounds": (5.0, 200.0),
    },
    {
        "canonical_name": "ldl_cholesterol",
        "display_name": "LDL Cholesterol",
        "panel": "LIPID_PROFILE",
        "aliases": [r"ldl\s*-?\s*cholesterol", r"\bldl\b"],
        "valid_units": ["mg/dL", "mg/dl", "mmol/L"],
        "bounds": (5.0, 600.0),
    },
    {
        "canonical_name": "vldl_cholesterol",
        "display_name": "VLDL Cholesterol",
        "panel": "LIPID_PROFILE",
        "aliases": [r"vldl\s*-?\s*cholesterol", r"\bvldl\b"],
        "valid_units": ["mg/dL", "mg/dl", "mmol/L"],
        "bounds": (1.0, 300.0),
    },
    {
        "canonical_name": "triglycerides",
        "display_name": "Triglycerides",
        "panel": "LIPID_PROFILE",
        "aliases": [r"triglycerides?", r"\btg\b"],
        "valid_units": ["mg/dL", "mg/dl", "mmol/L"],
        "bounds": (10.0, 3000.0),
    },
    {
        "canonical_name": "total_cholesterol",
        "display_name": "Total Cholesterol",
        "panel": "LIPID_PROFILE",
        "aliases": [r"total\s+cholesterol", r"serum\s+cholesterol", r"\bcholesterol\b"],
        "valid_units": ["mg/dL", "mg/dl", "mmol/L"],
        "bounds": (30.0, 1000.0),
    },
    # --- Thyroid Profile (Free T3/T4 before Total T3/T4) ---
    {
        "canonical_name": "tsh",
        "display_name": "TSH",
        "panel": "THYROID",
        "aliases": [r"thyroid\s+stimulating\s+hormone(?:\s*\(?tsh\)?)?", r"ultra\s*-?\s*sensitive\s+tsh", r"\btsh\b"],
        "valid_units": ["uIU/mL", "mIU/L", "uIU/ml", "mIU/mL"],
        "bounds": (0.001, 200.0),
    },
    {
        "canonical_name": "free_t3",
        "display_name": "Free T3 (FT3)",
        "panel": "THYROID",
        "aliases": [r"free\s+t3", r"free\s+triiodothyronine", r"\bft3\b"],
        "valid_units": ["pg/mL", "pmol/L"],
        "bounds": (0.1, 40.0),
    },
    {
        "canonical_name": "free_t4",
        "display_name": "Free T4 (FT4)",
        "panel": "THYROID",
        "aliases": [r"free\s+t4", r"free\s+thyroxine", r"\bft4\b"],
        "valid_units": ["ng/dL", "pmol/L"],
        "bounds": (0.05, 60.0),
    },
    {
        "canonical_name": "t3_total",
        "display_name": "Total T3",
        "panel": "THYROID",
        "aliases": [r"total\s+t3", r"triiodothyronine(?:\s*\(?t3\)?)?", r"\bt3\b"],
        "valid_units": ["ng/dL", "ng/mL", "nmol/L"],
        "bounds": (0.1, 1000.0),
    },
    {
        "canonical_name": "t4_total",
        "display_name": "Total T4",
        "panel": "THYROID",
        "aliases": [r"total\s+t4", r"thyroxine(?:\s*\(?t4\)?)?", r"\bt4\b"],
        "valid_units": ["ug/dL", "mcg/dL", "nmol/L"],
        "bounds": (0.1, 500.0),
    },
    # --- Blood Sugar / Diabetes Panel ---
    {
        "canonical_name": "hba1c",
        "display_name": "HbA1c",
        "panel": "BLOOD_SUGAR",
        "aliases": [r"glycated\s+ha?emoglobin", r"glycosylated\s+ha?emoglobin", r"\bhba1c\b", r"\ba1c\b"],
        "valid_units": ["%", "mmol/mol"],
        "bounds": (2.0, 25.0),
    },
    {
        "canonical_name": "fasting_glucose",
        "display_name": "Fasting Blood Glucose",
        "panel": "BLOOD_SUGAR",
        "aliases": [r"fasting\s+blood\s+(?:glucose|sugar)", r"fasting\s+(?:plasma\s+)?glucose", r"\bfbs\b", r"\bfpg\b"],
        "valid_units": ["mg/dL", "mg/dl", "mmol/L"],
        "bounds": (15.0, 1200.0),
    },
    {
        "canonical_name": "pp_glucose",
        "display_name": "Post-Prandial Blood Glucose",
        "panel": "BLOOD_SUGAR",
        "aliases": [r"post\s*-?\s*prandial\s+(?:blood\s+)?(?:glucose|sugar)", r"\bppbs\b", r"\bppg\b"],
        "valid_units": ["mg/dL", "mg/dl", "mmol/L"],
        "bounds": (15.0, 1200.0),
    },
    {
        "canonical_name": "random_glucose",
        "display_name": "Random Blood Glucose",
        "panel": "BLOOD_SUGAR",
        "aliases": [r"random\s+(?:blood\s+)?(?:glucose|sugar)", r"\brbs\b"],
        "valid_units": ["mg/dL", "mg/dl", "mmol/L"],
        "bounds": (15.0, 1200.0),
    },
    {
        "canonical_name": "blood_glucose",
        "display_name": "Glucose",
        "panel": "BLOOD_SUGAR",
        "aliases": [r"blood\s+(?:glucose|sugar)", r"\bglucose\b"],
        "valid_units": ["mg/dL", "mg/dl", "mmol/L"],
        "bounds": (15.0, 1200.0),
    },
    # --- Vitamins & Minerals ---
    {
        "canonical_name": "vitamin_d",
        "display_name": "Vitamin D (25-OH)",
        "panel": "VITAMINS",
        "aliases": [r"25\s*-?\s*(?:oh|hydroxy)\s*vitamin\s*d", r"vitamin\s*d3?", r"vit\.?\s*d\b"],
        "valid_units": ["ng/mL", "nmol/L", "ng/ml"],
        "bounds": (1.0, 500.0),
    },
    {
        "canonical_name": "vitamin_b12",
        "display_name": "Vitamin B12",
        "panel": "VITAMINS",
        "aliases": [r"vitamin\s*b\s*-?\s*12", r"vit\.?\s*b12\b", r"cyanocobalamin", r"\bb12\b"],
        "valid_units": ["pg/mL", "pg/ml", "pmol/L"],
        "bounds": (20.0, 10000.0),
    },
    {
        "canonical_name": "ferritin",
        "display_name": "Serum Ferritin",
        "panel": "VITAMINS",
        "aliases": [r"serum\s+ferritin", r"\bferritin\b"],
        "valid_units": ["ng/mL", "ug/L"],
        "bounds": (1.0, 10000.0),
    },
    {
        "canonical_name": "serum_iron",
        "display_name": "Serum Iron",
        "panel": "VITAMINS",
        "aliases": [r"serum\s+iron", r"\biron\b"],
        "valid_units": ["ug/dL", "mcg/dL", "umol/L"],
        "bounds": (5.0, 1000.0),
    },
    {
        "canonical_name": "calcium",
        "display_name": "Serum Calcium",
        "panel": "VITAMINS",
        "aliases": [r"serum\s+calcium", r"\bcalcium\b"],
        "valid_units": ["mg/dL", "mg/dl", "mmol/L"],
        "bounds": (2.0, 25.0),
    },
    # --- Vitals / Pulmonary ---
    {
        "canonical_name": "spo2",
        "display_name": "SpO2",
        "panel": "VITALS",
        "aliases": [r"oxygen\s+saturation", r"\bspo2\b"],
        "valid_units": ["%"],
        "bounds": (40.0, 100.0),
    },
    {
        "canonical_name": "fev1",
        "display_name": "FEV1",
        "panel": "VITALS",
        "aliases": [r"\bfev1\b"],
        "valid_units": ["%", "L", "% predicted"],
        "bounds": (0.2, 200.0),
    },
    {
        "canonical_name": "fvc",
        "display_name": "FVC",
        "panel": "VITALS",
        "aliases": [r"\bfvc\b"],
        "valid_units": ["%", "L", "% predicted"],
        "bounds": (0.2, 200.0),
    },
]

_KNOWN_UNITS_REGEX = (
    r"mL/min/1\.73m2|ml/min/1\.73m2|cells/cumm|lakhs?/cumm|lakh/uL|million/uL|millions?/cumm|"
    r"mill/cumm|cells/uL|10\^3/uL|10\^6/uL|10\^9/L|10\^12/L|x10\^9/L|%\s*predicted|"
    r"mm/1st\s*hr|mg/dL|mg/dl|gm/dL|gm/dl|g/dL|g/dl|ug/dL|mcg/dL|ng/dL|pg/mL|pg/ml|ng/mL|ng/ml|"
    r"uIU/mL|uIU/ml|mIU/mL|mIU/L|IU/L|mEq/L|mmol/mol|mmol/L|umol/L|pmol/L|nmol/L|mm/hr|"
    r"mmHg|/cumm|/mm3|/uL|K/uL|M/uL|U/L|u/l|g/L|ug/L|gm%|g%|fL|fl|pg|mL/min|L|%"
)

_COMPILED_TEST_PATTERNS: List[Tuple[Dict[str, Any], re.Pattern[str]]] = [
    (
        spec,
        re.compile(r"(?i)^(?:[-*\u2022]\s*)?(?:" + "|".join(spec["aliases"]) + r")\b"),
    )
    for spec in LAB_TEST_CATALOG
]

_ANY_TEST_SEARCH: List[Tuple[Dict[str, Any], re.Pattern[str]]] = [
    (
        spec,
        re.compile(r"(?i)\b(?:" + "|".join(spec["aliases"]) + r")\b"),
    )
    for spec in LAB_TEST_CATALOG
]


def _format_num(val: float) -> Union[int, float]:
    return int(val) if float(val).is_integer() else round(float(val), 4)


def parse_number_token(token: str) -> Optional[float]:
    """Parse numeric token cleanly while rejecting OCR-corrupted multi-dot numbers."""
    cleaned = token.strip().replace(",", "").replace(" ", "")
    if not cleaned:
        return None
    if cleaned.startswith((".", "+")):
        return None
    if cleaned.count(".") > 1:
        return None
    try:
        val = float(cleaned)
    except ValueError:
        return None
    if not (val == val):  # NaN guard
        return None
    return val


def parse_reference_range(range_text: Optional[str]) -> Tuple[Optional[float], Optional[float], Optional[str]]:
    """Parse ONLY explicitly printed reference range bounds; return (None, None, None) if absent."""
    if not range_text or not str(range_text).strip():
        return None, None, None

    text = str(range_text).strip()
    # Range form: 13.0 - 17.0, 4,000–11,000, 12 to 17.5
    m_band = re.search(
        r"(\d[\d,]*(?:\.\d+)?)\s*(?:-|–|—|\bto\b)\s*(\d[\d,]*(?:\.\d+)?)",
        text,
        flags=re.IGNORECASE,
    )
    if m_band:
        low = parse_number_token(m_band.group(1))
        high = parse_number_token(m_band.group(2))
        if low is not None and high is not None and low <= high:
            return low, high, f"{_format_num(low)} - {_format_num(high)}"

    # Upper-bound form: < 200, <= 5.7, Up to 40, Below 150
    m_upper = re.search(
        r"(?:<=?|up\s+to|below|under|desirable\s*<?)\s*(\d[\d,]*(?:\.\d+)?)",
        text,
        flags=re.IGNORECASE,
    )
    if m_upper:
        high = parse_number_token(m_upper.group(1))
        if high is not None:
            op = "<=" if "<=" in m_upper.group(0) else "<"
            return None, high, f"{op} {_format_num(high)}"

    # Lower-bound form: > 40, >= 60, Above 30
    m_lower = re.search(
        r"(?:>=?|above|over)\s*(\d[\d,]*(?:\.\d+)?)",
        text,
        flags=re.IGNORECASE,
    )
    if m_lower:
        low = parse_number_token(m_lower.group(1))
        if low is not None:
            op = ">=" if ">=" in m_lower.group(0) else ">"
            return low, None, f"{op} {_format_num(low)}"

    return None, None, None


def compute_test_status(
    value: Optional[Union[float, int, str]],
    ref_low: Optional[float],
    ref_high: Optional[float],
) -> str:
    """Determine NORMAL / HIGH / LOW / NEEDS_REFERENCE_RANGE / UNREADABLE strictly against printed ref bounds."""
    if value is None or isinstance(value, str):
        if isinstance(value, str):
            num = parse_number_token(value)
            if num is None:
                return "unreadable"
            value = num
        else:
            return "unreadable"

    if ref_low is None and ref_high is None:
        return "needs_reference_range"

    num_val = float(value)
    if ref_high is not None and num_val > ref_high:
        return "high"
    if ref_low is not None and num_val < ref_low:
        return "low"
    return "normal"


def classify_document_type(text: str) -> str:
    lower = text.lower()
    if any(k in lower for k in ["rx", "prescription", "tablet", "tab.", "capsule", "dosage", "twice daily", "bd", "od"]):
        return "PRESCRIPTION"
    if any(
        k in lower
        for k in [
            "complete blood count",
            "cbc",
            "hemoglobin",
            "wbc",
            "platelets",
            "hba1c",
            "glucose",
            "lipid",
            "cholesterol",
            "triglycerides",
            "bilirubin",
            "sgpt",
            "sgot",
            "creatinine",
            "urea",
            "tsh",
            "thyroid",
            "vitamin d",
            "vitamin b12",
            "reference",
            "lab report",
            "pathology",
        ]
    ):
        return "LAB_REPORT"
    if any(k in lower for k in ["discharge summary", "admitted on", "discharge advice", "hospital course"]):
        return "DISCHARGE_SUMMARY"
    if any(k in lower for k in ["x-ray", "ct scan", "mri", "ultrasound", "radiology", "impression"]):
        return "IMAGING_REPORT"
    return "OTHER"


def infer_panel_type(tests: List[Dict[str, Any]], raw_text: str) -> str:
    panels = {t.get("panel") for t in tests if t.get("panel") and t.get("panel") != "OTHER"}
    if len(panels) == 1:
        return next(iter(panels))
    if len(panels) > 1:
        return "COMPREHENSIVE_LAB"
    lower = raw_text.lower()
    if "complete blood count" in lower or "cbc" in lower:
        return "CBC"
    if "liver function" in lower or "lft" in lower:
        return "LFT"
    if "kidney function" in lower or "renal" in lower or "kft" in lower:
        return "KFT"
    if "lipid" in lower:
        return "LIPID_PROFILE"
    if "thyroid" in lower:
        return "THYROID"
    if "glucose" in lower or "hba1c" in lower or "sugar" in lower:
        return "BLOOD_SUGAR"
    if "vitamin" in lower:
        return "VITAMINS"
    return "OTHER"


def extract_report_date(text: str) -> Optional[str]:
    patterns = [
        r"(?:report\s+date|date\s+of\s+report|collected\s+on|sample\s+date|date)\s*[:\-]?\s*(\d{4}-\d{2}-\d{2}|\d{1,2}[/-]\d{1,2}[/-]\d{2,4}|\d{1,2}\s+(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s+\d{4})",
        r"\b(\d{4}-\d{2}-\d{2})\b",
        r"\b(\d{1,2}[/-]\d{1,2}[/-]\d{2,4})\b",
        r"\b(\d{1,2}\s+(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s+\d{4})\b",
    ]
    for pat in patterns:
        m = re.search(pat, text, flags=re.IGNORECASE)
        if m:
            return m.group(1).strip()
    return None


def extract_patient_and_lab_info(raw_text: str) -> Tuple[Dict[str, Optional[str]], Dict[str, Optional[str]]]:
    patient_name = None
    age = None
    gender = None
    patient_id = None
    lab_name = None
    report_id = None
    referred_by = None

    m_name = re.search(
        r"(?:patient\s*name|pt\.?\s*name)\s*[:\-]\s*([A-Za-z][A-Za-z.\s]{1,50}?)(?=\s+(?:age|sex|gender|date|lab|id|ref)\b|\r|\n|$)",
        raw_text,
        flags=re.IGNORECASE,
    )
    if m_name:
        patient_name = m_name.group(1).strip(" :-,\t")

    m_age = re.search(r"\bage\s*[:\-]\s*(\d{1,3}\s*(?:yrs?|years?|y|months?|m)?)\b", raw_text, flags=re.IGNORECASE)
    if m_age:
        age = m_age.group(1).strip()

    m_gender = re.search(r"\b(?:sex|gender)\s*[:\-]\s*(male|female|other|m|f)\b", raw_text, flags=re.IGNORECASE)
    if m_gender:
        g = m_gender.group(1).upper()
        gender = "Male" if g == "M" else ("Female" if g == "F" else g.title())

    m_pid = re.search(r"(?:patient\s*id|uhid|mrn)\s*[:\-]\s*([A-Za-z0-9\-/]+)", raw_text, flags=re.IGNORECASE)
    if m_pid:
        patient_id = m_pid.group(1).strip()

    m_lab = re.search(
        r"(?:lab(?:oratory)?\s*name|diagnostic\s*cent(?:er|re)|pathology\s*lab)\s*[:\-]\s*([^\r\n]+)",
        raw_text,
        flags=re.IGNORECASE,
    )
    if m_lab:
        lab_name = m_lab.group(1).strip()
    else:
        for line in raw_text.splitlines()[:5]:
            stripped = line.strip()
            if any(tok in stripped.lower() for tok in ("diagnostics", "pathology", "laboratory", "labs", "hospital", "clinic")):
                if len(stripped) <= 90 and not re.search(r"(?i)\b(hemoglobin|patient|glucose|wbc|date)\b", stripped):
                    lab_name = stripped
                    break

    m_rid = re.search(r"(?:report\s*id|sample\s*id|accession\s*(?:no|id))\s*[:\-]\s*([A-Za-z0-9\-/]+)", raw_text, flags=re.IGNORECASE)
    if m_rid:
        report_id = m_rid.group(1).strip()

    m_ref = re.search(r"(?:ref(?:erred)?\s*by|doctor|dr\.)\s*[:\-]\s*([A-Za-z.\s]{2,50})", raw_text, flags=re.IGNORECASE)
    if m_ref:
        referred_by = m_ref.group(1).strip(" :-,\t")

    return (
        {
            "patient_name": patient_name,
            "age": age,
            "gender": gender,
            "patient_id": patient_id,
        },
        {
            "lab_name": lab_name,
            "report_id": report_id,
            "referred_by": referred_by,
        },
    )


def _match_line_to_spec(line: str) -> Optional[Tuple[Dict[str, Any], re.Match[str]]]:
    for spec, pat in _COMPILED_TEST_PATTERNS:
        m = pat.match(line)
        if m:
            return spec, m
    # Also allow match after numbered prefix e.g. "1. Hemoglobin: ..." or short prefix
    cleaned = re.sub(r"^\s*\d{1,2}[.)]\s*", "", line)
    if cleaned != line:
        for spec, pat in _COMPILED_TEST_PATTERNS:
            m = pat.match(cleaned)
            if m:
                # Re-anchor match in original line if needed via search
                return spec, m
    for spec, pat in _ANY_TEST_SEARCH:
        m = pat.search(line)
        if m:
            return spec, m
    return None


def _parse_single_test_line(
    line: str,
    spec: Dict[str, Any],
    match_end_idx: int,
    line_conf: Optional[float],
) -> Dict[str, Any]:
    remainder = line[match_end_idx:].strip()
    remainder = re.sub(r"^[:\-=\s]+", "", remainder)

    flags: List[str] = []
    if line_conf is not None and line_conf < LOW_CONFIDENCE_THRESHOLD:
        flags.append("low_ocr_confidence")

    value_out: Optional[Union[int, float, str]] = None
    unit_out: Optional[str] = None
    ref_range_str: Optional[str] = None
    ref_low: Optional[float] = None
    ref_high: Optional[float] = None
    after_val = remainder

    # 1. Extract leading numeric token (allowing OCR-corrupted multi-dot tokens like 8..5)
    m_num = re.match(r"^([<>]?\s*\d[\d.,]*)(?=\s|$|[A-Za-z/(%\[])(.*)$", remainder)
    if m_num:
        raw_num_tok = m_num.group(1).replace("<", "").replace(">", "").strip()
        parsed_num = parse_number_token(raw_num_tok)
        after_val = m_num.group(2).strip()
        if parsed_num is None:
            value_out = raw_num_tok
            flags.append("malformed_number")
        else:
            value_out = _format_num(parsed_num)
            lo_b, hi_b = spec["bounds"]
            if parsed_num < lo_b or parsed_num > hi_b:
                flags.append("implausible_numeric_value")
    else:
        # Non-numeric garbled / unreadable reading (e.g. "###", "N/A", "O.5", "err")
        first_tok = remainder.split()[0] if remainder.split() else ""
        if first_tok:
            flags.append("malformed_number")
        flags.append("unreadable_value")

    # 2. Extract unit immediately after value
    if after_val:
        m_unit = re.match(rf"^({_KNOWN_UNITS_REGEX})(?=\s|$|\(|\[|,|;)", after_val, flags=re.IGNORECASE)
        if m_unit:
            unit_out = m_unit.group(1).strip()
            after_val = after_val[m_unit.end() :].strip()
        else:
            # Capture short alphabetic unit token before ref range or parenthetical if any
            m_other_unit = re.match(r"^([A-Za-z/%][A-Za-z0-9/^\-.%]{0,14})(?=\s+(?:ref|\(|\d|<|>|$))", after_val, flags=re.IGNORECASE)
            if m_other_unit and not re.match(r"^(?:ref|reference|normal|range|low|high)$", m_other_unit.group(1), flags=re.I):
                unit_out = m_other_unit.group(1).strip()
                after_val = after_val[m_other_unit.end() :].strip()

    if unit_out:
        norm_valid = {u.lower() for u in spec["valid_units"]}
        if unit_out.lower() not in norm_valid:
            flags.append("unexpected_unit")
    elif value_out is not None and not isinstance(value_out, str):
        flags.append("missing_unit")

    # 3. Extract ONLY explicitly printed reference range on the same line (never invent!)
    ref_candidates: List[str] = []
    paren_match = re.search(r"\(\s*(?:ref(?:erence)?(?:\s*range)?\s*[:\-]?\s*)?([^)]+)\)", line, flags=re.IGNORECASE)
    if paren_match:
        ref_candidates.append(paren_match.group(1))
    explicit_ref = re.search(r"(?:ref(?:erence)?(?:\s*range)?|normal(?:\s*range)?)\s*[:\-]\s*(.+)$", line, flags=re.IGNORECASE)
    if explicit_ref:
        ref_candidates.append(explicit_ref.group(1))
    if after_val:
        # Remaining tabular column after value & unit (e.g. "13.0 - 17.0" or "< 200 mg/dL")
        cleaned_tail = re.sub(r"^(?:low|high|normal|abnormal|ref\.?:?)\s+", "", after_val, flags=re.IGNORECASE)
        ref_candidates.append(cleaned_tail)

    for cand in ref_candidates:
        r_lo, r_hi, r_str = parse_reference_range(cand)
        if r_str is not None:
            ref_low, ref_high, ref_range_str = r_lo, r_hi, r_str
            break

    status = compute_test_status(value_out, ref_low, ref_high)

    return {
        "canonical_name": spec["canonical_name"],
        "test_name": spec["display_name"],
        "panel": spec["panel"],
        "value": value_out,
        "unit": unit_out,
        "reference_range": ref_range_str,
        "ref_low": ref_low,
        "ref_high": ref_high,
        "status": status,
        "ocr_confidence": round(float(line_conf), 4) if line_conf is not None else None,
        "flags": flags,
        "source_line": line.strip(),
    }


def _check_unreadable_text(raw_text: str) -> bool:
    stripped = raw_text.strip()
    if not stripped:
        return True
    alnum_count = sum(ch.isalnum() for ch in stripped)
    non_ws_count = sum(not ch.isspace() for ch in stripped)
    if alnum_count < 6:
        return True
    if non_ws_count > 0 and (alnum_count / non_ws_count) < 0.35:
        return True
    return False


def parse_medical_report(
    raw_text: str,
    line_confidences: Optional[List[Tuple[str, float]]] = None,
) -> Dict[str, Any]:
    """Parse OCR or PDF text into validated, strictly non-fabricated structured JSON."""
    warnings: List[str] = []
    unreadable_text = _check_unreadable_text(raw_text)
    if unreadable_text and raw_text.strip():
        warnings.append("Extracted text has very low alphanumeric readability; verify manually against the original report.")

    patient_info, lab_info = extract_patient_and_lab_info(raw_text) if raw_text else (
        {"patient_name": None, "age": None, "gender": None, "patient_id": None},
        {"lab_name": None, "report_id": None, "referred_by": None},
    )
    report_date = extract_report_date(raw_text) if raw_text else None
    document_type = classify_document_type(raw_text) if raw_text else "OTHER"

    lines_with_conf: List[Tuple[str, Optional[float]]]
    if line_confidences:
        lines_with_conf = [(str(txt), float(c) if c is not None else None) for txt, c in line_confidences if str(txt).strip()]
    else:
        lines_with_conf = [(ln, None) for ln in raw_text.splitlines() if ln.strip()]

    tests: List[Dict[str, Any]] = []
    seen_counts: Dict[str, int] = {}
    duplicate_tests: List[str] = []

    for line_text, line_conf in lines_with_conf:
        cleaned_line = re.sub(r"^\s*\d{1,2}[.)]\s*", "", line_text.strip())
        matched = _match_line_to_spec(cleaned_line)
        if not matched:
            continue
        spec, m = matched
        item = _parse_single_test_line(cleaned_line, spec, m.end(), line_conf)

        cname = spec["canonical_name"]
        seen_counts[cname] = seen_counts.get(cname, 0) + 1
        if seen_counts[cname] > 1:
            item["flags"].append("duplicate_test_detected")
            if spec["display_name"] not in duplicate_tests:
                duplicate_tests.append(spec["display_name"])

        tests.append(item)

    if duplicate_tests:
        warnings.append(
            f"Duplicate test entries detected ({', '.join(duplicate_tests)}); review and remove repeated rows before confirming."
        )

    missing_ref_count = sum(1 for t in tests if t["reference_range"] is None)
    unreadable_count = sum(1 for t in tests if t["status"] == "unreadable")
    unit_issue_count = sum(1 for t in tests if "unexpected_unit" in t["flags"] or "missing_unit" in t["flags"])
    malformed_count = sum(1 for t in tests if "malformed_number" in t["flags"])
    outlier_count = sum(1 for t in tests if "implausible_numeric_value" in t["flags"])
    low_conf_tests = sum(1 for t in tests if "low_ocr_confidence" in t["flags"])

    if missing_ref_count > 0:
        warnings.append(
            f"{missing_ref_count} extracted test(s) did not list a printed reference range and remain marked 'needs_reference_range' (ranges are never invented)."
        )
    if unreadable_count > 0 or malformed_count > 0:
        warnings.append(
            f"{max(unreadable_count, malformed_count)} test value(s) could not be reliably parsed as numbers and require manual verification."
        )
    if outlier_count > 0:
        warnings.append(
            f"{outlier_count} value(s) fell outside typical physiological ranges — check for missing decimal points or OCR digit misreads."
        )

    conf_values = [c for _, c in lines_with_conf if c is not None]
    avg_conf = round(sum(conf_values) / len(conf_values), 4) if conf_values else None
    low_confidence_warning = bool(
        (avg_conf is not None and avg_conf < LOW_CONFIDENCE_THRESHOLD) or low_conf_tests > 0
    )
    if low_confidence_warning:
        warnings.append(
            f"Low OCR confidence detected (threshold < {LOW_CONFIDENCE_THRESHOLD:.0%}). Please verify highlighted parameters carefully."
        )

    panel_type = infer_panel_type(tests, raw_text) if raw_text else "OTHER"

    # Legacy concise structured_fields list preserved for /api/reports & Triage UI badges
    structured_fields = [
        {
            "test_name": t["test_name"],
            "value": str(t["value"]) if t["value"] is not None else "Unreadable",
            "unit": t["unit"],
            "reference_range": t["reference_range"],
        }
        for t in tests
    ]

    validation_summary = {
        "total_extracted_tests": len(tests),
        "needs_reference_range_count": missing_ref_count,
        "duplicate_tests": duplicate_tests,
        "malformed_number_count": malformed_count,
        "unit_issue_count": unit_issue_count,
        "implausible_value_count": outlier_count,
        "unreadable_value_count": unreadable_count,
        "unreadable_text_detected": unreadable_text,
        "low_confidence_threshold": LOW_CONFIDENCE_THRESHOLD,
        "low_confidence_warning": low_confidence_warning,
    }

    return {
        "patient_name": patient_info["patient_name"],
        "patient_info": patient_info,
        "lab_info": lab_info,
        "report_date": report_date,
        "document_type": document_type,
        "panel_type": panel_type,
        "tests": tests,
        "structured_fields": structured_fields,
        "validation_summary": validation_summary,
        "low_confidence_warning": low_confidence_warning,
        "warnings": warnings,
    }
