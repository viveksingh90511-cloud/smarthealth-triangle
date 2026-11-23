"""Medical Lab Report Interpretation Engine (Non-Diagnostic).

Compares extracted/verified lab parameters strictly against the printed or
user-verified reference ranges, classifies high/low/normal/missing states,
provides plain-language educational explanations with possible reasons,
and recommends consulting a qualified physician without making a diagnosis.
"""

from __future__ import annotations

from typing import Any, Dict, List, Optional

from ocr.parser import compute_test_status, parse_number_token, parse_reference_range

CLINICAL_ANALYSIS_DISCLAIMER = (
    "Educational interpretation only — NOT a medical diagnosis. Laboratory values must be "
    "interpreted in clinical context by a qualified physician alongside your symptoms and history."
)

TEST_INTERPRETATIONS: Dict[str, Dict[str, Any]] = {
    "hemoglobin": {
        "what_it_measures": "Protein in red blood cells that carries oxygen throughout your body.",
        "low_explanation": "Hemoglobin is below the listed reference range, meaning red blood cell oxygen-carrying capacity may be reduced.",
        "low_reasons": ["Iron, folate, or Vitamin B12 deficiency", "Recent blood loss or heavy menstruation", "Anemia of chronic inflammation"],
        "high_explanation": "Hemoglobin is above the listed reference range.",
        "high_reasons": ["Dehydration / fluid concentration", "Living at high altitude or smoking", "Elevated red cell production requiring evaluation"],
        "specialist": "General Physician",
    },
    "wbc": {
        "what_it_measures": "White blood cells that help defend the body against infection and inflammation.",
        "low_explanation": "WBC count is below the listed reference range.",
        "low_reasons": ["Recent viral infection", "Medication effect or nutritional deficiency", "Bone marrow suppression"],
        "high_explanation": "WBC count is above the listed reference range.",
        "high_reasons": ["Bacterial or acute infection", "Physical stress or inflammation", "Medication such as corticosteroids"],
        "specialist": "General Physician",
    },
    "platelets": {
        "what_it_measures": "Cell fragments that help blood clot properly and prevent excessive bleeding.",
        "low_explanation": "Platelet count is below the listed reference range.",
        "low_reasons": ["Viral fevers (such as dengue or other viral illnesses)", "Medication side effects", "Immune-mediated platelet consumption"],
        "high_explanation": "Platelet count is above the listed reference range.",
        "high_reasons": ["Reactive inflammation or infection", "Iron deficiency", "Recovery after blood loss"],
        "specialist": "General Physician",
    },
    "rbc": {
        "what_it_measures": "Red blood cells responsible for oxygen transport.",
        "low_explanation": "RBC count is below the listed reference range.",
        "low_reasons": ["Anemia (iron or vitamin deficiency)", "Recent bleeding or chronic illness"],
        "high_explanation": "RBC count is above the listed reference range.",
        "high_reasons": ["Dehydration", "Smoking or chronic low oxygen levels"],
        "specialist": "General Physician",
    },
    "fasting_glucose": {
        "what_it_measures": "Blood sugar level after an overnight fast.",
        "low_explanation": "Fasting blood sugar is below the listed reference range (hypoglycemia risk).",
        "low_reasons": ["Prolonged fasting", "Excess diabetes medication or insulin relative to intake"],
        "high_explanation": "Fasting blood sugar is above the listed reference range.",
        "high_reasons": ["Impaired fasting glucose or diabetes mellitus", "Acute illness, stress, or non-fasting sample"],
        "specialist": "Endocrinologist",
    },
    "pp_glucose": {
        "what_it_measures": "Blood sugar level measured 2 hours after a meal.",
        "low_explanation": "Post-meal blood glucose is below the listed reference range.",
        "low_reasons": ["Excess glucose-lowering medication", "Reactive hypoglycemia"],
        "high_explanation": "Post-meal blood glucose is above the listed reference range.",
        "high_reasons": ["Reduced insulin sensitivity or diabetes", "High carbohydrate meal prior to testing"],
        "specialist": "Endocrinologist",
    },
    "blood_glucose": {
        "what_it_measures": "Glucose concentration circulating in the blood.",
        "low_explanation": "Blood glucose is below the listed reference range.",
        "low_reasons": ["Fasting state", "Diabetes medication timing"],
        "high_explanation": "Blood glucose is above the listed reference range.",
        "high_reasons": ["Recent meal before test (non-fasting)", "Insulin resistance or diabetes", "Acute stress or steroid use"],
        "specialist": "Endocrinologist",
    },
    "hba1c": {
        "what_it_measures": "Average blood glucose levels over roughly the past 2–3 months.",
        "low_explanation": "HbA1c is below the listed reference range.",
        "low_reasons": ["Tightly controlled glucose or shortened red-cell lifespan"],
        "high_explanation": "HbA1c is above the listed reference range.",
        "high_reasons": ["Sustained elevated blood glucose over recent months (prediabetes or diabetes)"],
        "specialist": "Endocrinologist",
    },
    "total_bilirubin": {
        "what_it_measures": "Yellow pigment processed by the liver from normal red cell breakdown.",
        "low_explanation": "Total bilirubin is below the listed range (usually not clinically concerning).",
        "low_reasons": ["Normal biological variation"],
        "high_explanation": "Total bilirubin is above the listed reference range.",
        "high_reasons": ["Liver inflammation or sluggish bile flow", "Benign Gilbert syndrome", "Increased red cell breakdown"],
        "specialist": "Gastroenterologist",
    },
    "alt_sgpt": {
        "what_it_measures": "Liver enzyme released into blood when liver cells are stressed or inflamed.",
        "low_explanation": "ALT is below the listed range.",
        "low_reasons": ["Generally non-specific / low clinical concern"],
        "high_explanation": "ALT (SGPT) is above the listed reference range.",
        "high_reasons": ["Fatty liver or viral hepatitis", "Alcohol or certain medications/supplements", "Strenuous exercise"],
        "specialist": "Gastroenterologist",
    },
    "ast_sgot": {
        "what_it_measures": "Enzyme found in liver, heart, and skeletal muscle tissue.",
        "low_explanation": "AST is below the listed range.",
        "low_reasons": ["Generally non-specific / low clinical concern"],
        "high_explanation": "AST (SGOT) is above the listed reference range.",
        "high_reasons": ["Liver stress or inflammation", "Recent intense muscle exertion or injury", "Medication effect"],
        "specialist": "Gastroenterologist",
    },
    "alp": {
        "what_it_measures": "Enzyme associated with bile ducts, liver, and bone turnover.",
        "low_explanation": "Alkaline phosphatase is below the listed reference range.",
        "low_reasons": ["Nutritional deficiencies (such as zinc/protein)", "Hypothyroidism"],
        "high_explanation": "Alkaline phosphatase is above the listed reference range.",
        "high_reasons": ["Bile duct irritation/obstruction", "Active bone remodeling or Vitamin D deficiency"],
        "specialist": "Gastroenterologist",
    },
    "creatinine": {
        "what_it_measures": "Muscle breakdown byproduct filtered out by the kidneys.",
        "low_explanation": "Serum creatinine is below the listed reference range.",
        "low_reasons": ["Lower muscle mass or dilution"],
        "high_explanation": "Serum creatinine is above the listed reference range.",
        "high_reasons": ["Dehydration", "Reduced kidney filtration requiring medical review", "High protein intake or intense exercise"],
        "specialist": "General Physician",
    },
    "bun": {
        "what_it_measures": "Nitrogen from protein metabolism cleared by the kidneys.",
        "low_explanation": "BUN is below the listed range.",
        "low_reasons": ["Low protein intake or overhydration"],
        "high_explanation": "BUN is above the listed range.",
        "high_reasons": ["Dehydration", "Reduced kidney clearance", "High-protein diet"],
        "specialist": "General Physician",
    },
    "uric_acid": {
        "what_it_measures": "Purine breakdown product excreted primarily by the kidneys.",
        "low_explanation": "Uric acid is below the listed range.",
        "low_reasons": ["High fluid intake or certain medications"],
        "high_explanation": "Uric acid is above the listed reference range.",
        "high_reasons": ["Purine-rich diet or dehydration", "Reduced kidney excretion", "Gout risk or metabolic syndrome"],
        "specialist": "General Physician",
    },
    "total_cholesterol": {
        "what_it_measures": "Combined cholesterol carried across HDL, LDL, and VLDL lipoproteins.",
        "low_explanation": "Total cholesterol is lower than the reference cutoff (often favorable unless severely low).",
        "low_reasons": ["Low-fat diet or lipid-lowering therapy", "Malabsorption or hyperthyroidism"],
        "high_explanation": "Total cholesterol exceeds the desirable reference cutoff.",
        "high_reasons": ["Elevated LDL cholesterol", "Dietary saturated fat / genetic predisposition", "Sedentary lifestyle or hypothyroidism"],
        "specialist": "Cardiologist",
    },
    "ldl_cholesterol": {
        "what_it_measures": "'Bad' cholesterol fraction that can deposit inside artery walls.",
        "low_explanation": "LDL cholesterol is below the threshold.",
        "low_reasons": ["Favorable lipid profile or statin therapy"],
        "high_explanation": "LDL cholesterol is above the desirable threshold.",
        "high_reasons": ["Diet high in saturated/trans fats", "Inherited hypercholesterolemia", "Metabolic or thyroid factors"],
        "specialist": "Cardiologist",
    },
    "hdl_cholesterol": {
        "what_it_measures": "'Good' cholesterol that helps clear excess cholesterol from arteries.",
        "low_explanation": "HDL cholesterol is below the desirable reference threshold.",
        "low_reasons": ["Low physical activity", "Smoking", "Insulin resistance or elevated triglycerides"],
        "high_explanation": "HDL cholesterol is above the minimum threshold (typically protective).",
        "high_reasons": ["Regular aerobic exercise and healthy genetics"],
        "specialist": "Cardiologist",
    },
    "triglycerides": {
        "what_it_measures": "Blood fats used for energy storage.",
        "low_explanation": "Triglycerides are below the listed range.",
        "low_reasons": ["Low carbohydrate/fat intake or hyperthyroidism"],
        "high_explanation": "Triglycerides are above the desirable threshold.",
        "high_reasons": ["Non-fasting sample or high sugar/refined-carb diet", "Insulin resistance", "Alcohol intake or thyroid imbalance"],
        "specialist": "Cardiologist",
    },
    "tsh": {
        "what_it_measures": "Pituitary hormone regulating thyroid gland activity.",
        "low_explanation": "TSH is below the reference range (often seen when thyroid hormone activity is high).",
        "low_reasons": ["Overactive thyroid (hyperthyroidism)", "Excess thyroid hormone medication dose"],
        "high_explanation": "TSH is above the reference range (often seen when the thyroid is underactive).",
        "high_reasons": ["Underactive thyroid (hypothyroidism)", "Insufficient thyroid replacement dose", "Recovery phase from thyroiditis"],
        "specialist": "Endocrinologist",
    },
    "vitamin_d": {
        "what_it_measures": "Vitamin D stores important for bone strength, calcium balance, and immunity.",
        "low_explanation": "Vitamin D level is below the listed reference range.",
        "low_reasons": ["Limited sunlight exposure", "Low dietary intake or poor intestinal absorption"],
        "high_explanation": "Vitamin D level is above the listed reference range.",
        "high_reasons": ["Excess high-dose Vitamin D supplementation"],
        "specialist": "General Physician",
    },
    "vitamin_b12": {
        "what_it_measures": "Vitamin essential for healthy nerve function and red blood cell production.",
        "low_explanation": "Vitamin B12 level is below the listed reference range.",
        "low_reasons": ["Plant-based/low-B12 diet", "Reduced stomach absorption (e.g., gastritis or metformin/PPI use)"],
        "high_explanation": "Vitamin B12 level is above the listed reference range.",
        "high_reasons": ["Recent B12 supplements/injections", "Liver or hematologic factors if unsupplemented"],
        "specialist": "General Physician",
    },
}

_PANEL_DEFAULT_SPECIALIST = {
    "CBC": "General Physician",
    "LFT": "Gastroenterologist",
    "KFT": "General Physician",
    "LIPID_PROFILE": "Cardiologist",
    "THYROID": "Endocrinologist",
    "BLOOD_SUGAR": "Endocrinologist",
    "VITAMINS": "General Physician",
    "VITALS": "Pulmonologist",
}


def _resolve_numeric_value(raw_val: Any) -> Optional[float]:
    if isinstance(raw_val, (int, float)) and not isinstance(raw_val, bool):
        return float(raw_val)
    if isinstance(raw_val, str):
        return parse_number_token(raw_val)
    return None


def analyze_medical_parameters(tests: List[Dict[str, Any]]) -> Dict[str, Any]:
    """Compare parameters strictly against printed/verified reference ranges and explain findings."""
    analyzed_tests: List[Dict[str, Any]] = []
    abnormal_findings: List[Dict[str, Any]] = []
    counts = {
        "total_tests": len(tests),
        "normal": 0,
        "high": 0,
        "low": 0,
        "needs_reference_range": 0,
        "unreadable": 0,
    }
    specialist_set: List[str] = []

    for test in tests:
        canonical = str(test.get("canonical_name") or "").strip().lower()
        display_name = str(test.get("test_name") or canonical or "Unknown Test").strip()
        panel = str(test.get("panel") or "OTHER")
        raw_val = test.get("value")
        num_val = _resolve_numeric_value(raw_val)
        unit = test.get("unit")
        ref_str = test.get("reference_range")

        ref_low = test.get("ref_low")
        ref_high = test.get("ref_high")
        if (ref_low is None and ref_high is None) and ref_str:
            ref_low, ref_high, normalized_ref = parse_reference_range(str(ref_str))
            if normalized_ref:
                ref_str = normalized_ref

        status = compute_test_status(num_val, ref_low, ref_high)
        if status in counts:
            counts[status] += 1

        meta = TEST_INTERPRETATIONS.get(canonical, {})
        suggested_spec = meta.get("specialist") or _PANEL_DEFAULT_SPECIALIST.get(panel, "General Physician")

        possible_reasons: List[str] = []
        if status == "unreadable":
            explanation = (
                f"{display_name} value could not be parsed as a valid number. Verify this line directly against your report."
            )
            discussion_prompt = "Confirm the exact printed number on your laboratory sheet."
        elif status == "needs_reference_range":
            explanation = (
                f"{display_name} ({raw_val} {unit or ''}) has no printed reference range in the extracted data. "
                "Because normal ranges vary by lab, age, and sex, enter the lab's printed range or ask a doctor."
            ).strip()
            discussion_prompt = f"Share your {display_name} value alongside the laboratory's printed range with a doctor."
        elif status == "normal":
            explanation = f"{display_name} ({raw_val} {unit or ''}) is within the provided reference range ({ref_str}).".strip()
            discussion_prompt = "Routine review during your next consultation."
        elif status == "high":
            explanation = meta.get(
                "high_explanation",
                f"{display_name} ({raw_val} {unit or ''}) is above the provided reference range ({ref_str}).",
            )
            possible_reasons = list(
                meta.get("high_reasons", ["Temporary physiological variation", "Underlying medical or medication factors requiring review"])
            )
            discussion_prompt = f"Discuss elevated {display_name} with a {suggested_spec} or General Physician to determine whether repeat testing is needed."
            if suggested_spec not in specialist_set:
                specialist_set.append(suggested_spec)
        else:  # low
            explanation = meta.get(
                "low_explanation",
                f"{display_name} ({raw_val} {unit or ''}) is below the provided reference range ({ref_str}).",
            )
            possible_reasons = list(
                meta.get("low_reasons", ["Nutritional or hydration variation", "Underlying condition or medication effect requiring review"])
            )
            discussion_prompt = f"Discuss low {display_name} with a {suggested_spec} or General Physician for clinical correlation."
            if suggested_spec not in specialist_set:
                specialist_set.append(suggested_spec)

        entry = {
            "canonical_name": canonical or display_name.lower().replace(" ", "_"),
            "test_name": display_name,
            "panel": panel,
            "value": raw_val,
            "unit": unit,
            "reference_range": ref_str,
            "ref_low": ref_low,
            "ref_high": ref_high,
            "status": status,
            "what_it_measures": meta.get("what_it_measures", "Laboratory biomarker printed on your medical report."),
            "plain_explanation": explanation,
            "possible_reasons": possible_reasons,
            "doctor_discussion_prompt": discussion_prompt,
            "suggested_specialist": suggested_spec,
        }
        analyzed_tests.append(entry)
        if status in {"high", "low"}:
            abnormal_findings.append(entry)

    if not specialist_set and (counts["high"] > 0 or counts["low"] > 0 or counts["needs_reference_range"] > 0):
        specialist_set.append("General Physician")

    if counts["total_tests"] == 0:
        overall_summary = (
            "No structured laboratory parameters were detected. Verify or enter report values manually before analysis."
        )
    else:
        parts = [f"Analyzed {counts['total_tests']} parameter(s): {counts['normal']} normal"]
        if counts["high"] or counts["low"]:
            parts.append(f"{counts['high']} high, {counts['low']} low")
        if counts["needs_reference_range"]:
            parts.append(f"{counts['needs_reference_range']} missing printed reference range")
        if counts["unreadable"]:
            parts.append(f"{counts['unreadable']} unreadable")
        overall_summary = ", ".join(parts) + "."
        if counts["high"] or counts["low"]:
            overall_summary += " Discuss abnormal findings with a qualified doctor; lab numbers alone are not a diagnosis."
        elif counts["needs_reference_range"]:
            overall_summary += " Add the reference ranges printed on your original report for automatic High/Low flagging."

    return {
        "summary_counts": counts,
        "analyzed_tests": analyzed_tests,
        "abnormal_findings": abnormal_findings,
        "overall_summary": overall_summary,
        "recommended_specialists_to_discuss": specialist_set or ["General Physician"],
        "clinical_disclaimer": CLINICAL_ANALYSIS_DISCLAIMER,
    }
