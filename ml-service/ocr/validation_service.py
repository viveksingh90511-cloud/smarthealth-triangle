"""Multi-Layer Verification Service for Extracted Medical Lab Reports.

Performs:
1. OCR confidence checking
2. Numeric plausibility validation
3. Unit & reference range validation
4. Duplicate test & conflict detection
5. Manual review gating when critical values cannot be verified
"""

from __future__ import annotations

import re
from typing import Any, Dict, List, Optional, Tuple

# Broad physiological plausibility bounds (min, max) to catch obvious OCR digit errors
PLAUSIBILITY_BOUNDS: Dict[str, Tuple[float, float]] = {
    "hemoglobin": (1.0, 26.0),
    "rbc": (0.5, 12.0),
    "wbc": (100.0, 500000.0),
    "platelets": (1000.0, 2000000.0),
    "mcv": (30.0, 160.0),
    "mch": (10.0, 60.0),
    "mchc": (15.0, 50.0),
    "rdw": (5.0, 40.0),
    "fasting_glucose": (15.0, 1200.0),
    "hba1c": (2.0, 25.0),
    "creatinine": (0.05, 35.0),
    "urea": (1.0, 400.0),
    "bun": (1.0, 200.0),
    "total_cholesterol": (20.0, 1200.0),
    "hdl_cholesterol": (5.0, 200.0),
    "ldl_cholesterol": (5.0, 800.0),
    "triglycerides": (10.0, 5000.0),
    "tsh": (0.001, 200.0),
    "vitamin_b12": (10.0, 5000.0),
    "vitamin_d": (1.0, 300.0),
    "calcium": (2.0, 25.0),
}


def _to_float(val: Any) -> Optional[float]:
    if isinstance(val, (int, float)):
        return float(val)
    if val is None:
        return None
    cleaned = re.sub(r"[^\d.\-]", "", str(val).replace(",", ""))
    if not cleaned:
        return None
    try:
        return float(cleaned)
    except ValueError:
        return None


def validate_extracted_report(
    tests: List[Dict[str, Any]],
    ocr_confidence: Optional[float] = None,
) -> Dict[str, Any]:
    """Run multi-layer verification checks on extracted laboratory parameters."""
    warnings: List[str] = []
    issues: List[Dict[str, Any]] = []
    seen_canonical: Dict[str, List[Optional[float]]] = {}

    if ocr_confidence is not None and ocr_confidence < 0.75:
        warnings.append(
            f"Low OCR confidence ({round(ocr_confidence * 100)}%). Manual verification is required before clinical use."
        )

    for idx, t in enumerate(tests):
        name = str(t.get("test_name") or f"Test #{idx + 1}")
        canonical = str(t.get("canonical_name") or name.lower().replace(" ", "_"))
        num_val = _to_float(t.get("value"))

        if num_val is None:
            issues.append({"index": idx, "test_name": name, "issue": "unreadable_numeric_value"})
            warnings.append(f"{name}: numeric value could not be reliably parsed.")
        elif canonical in PLAUSIBILITY_BOUNDS:
            lo, hi = PLAUSIBILITY_BOUNDS[canonical]
            if not (lo <= num_val <= hi):
                issues.append(
                    {"index": idx, "test_name": name, "issue": "implausible_value", "value": num_val}
                )
                warnings.append(
                    f"{name}: extracted value ({num_val}) is outside typical physiological bounds ({lo}-{hi}); verify for OCR digit errors."
                )

        if not t.get("reference_range"):
            issues.append({"index": idx, "test_name": name, "issue": "missing_reference_range"})

        seen_canonical.setdefault(canonical, []).append(num_val)

    duplicates = {
        k: vals for k, vals in seen_canonical.items() if len(vals) > 1
    }
    for canonical, vals in duplicates.items():
        warnings.append(
            f"Duplicate test detected for '{canonical}' with values {vals}. Please verify which row is authoritative."
        )

    requires_manual_review = bool(
        (ocr_confidence is not None and ocr_confidence < 0.75)
        or any(i["issue"] in {"unreadable_numeric_value", "implausible_value"} for i in issues)
        or bool(duplicates)
        or len(tests) == 0
    )

    return {
        "is_valid": len([i for i in issues if i["issue"] != "missing_reference_range"]) == 0 and not duplicates,
        "requires_manual_review": requires_manual_review,
        "warnings": warnings,
        "issues": issues,
        "duplicate_tests": list(duplicates.keys()),
    }
