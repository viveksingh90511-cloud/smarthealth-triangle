"""Phase 3: Dataset Harmonization & Preprocessing Pipeline.

Standardizes symptom names, normalizes capitalization and spelling, creates a canonical
symptom dictionary, maps equivalent symptom terms with explicit documented justification,
handles missing values, detects duplicate records and conflicting disease labels,
identifies symptom-count outliers, preserves source-dataset metadata, performs
group-aware stratified splitting (preventing identical symptom vectors from crossing
train/val/test boundaries), and outputs comprehensive preprocessing reports.
"""

from __future__ import annotations

import json
import re
from pathlib import Path
from typing import Any, Dict, List, Tuple

import numpy as np
import pandas as pd
from sklearn.model_selection import StratifiedGroupKFold

ROOT_DIR = Path(__file__).resolve().parents[3]
ML_SERVICE_DIR = ROOT_DIR / "ml-service"
RAW_PRIMARY_PATH = ML_SERVICE_DIR / "data" / "raw" / "primary_246k" / "Final_Augmented_dataset_Diseases_and_Symptoms.csv"
RAW_HIST_TRAIN_PATH = ML_SERVICE_DIR / "data" / "raw" / "historical_benchmark" / "training_data.csv"
RAW_HIST_TEST_PATH = ML_SERVICE_DIR / "data" / "raw" / "historical_benchmark" / "test_data.csv"
PROCESSED_DIR = ML_SERVICE_DIR / "data" / "processed"
REPORTS_DIR = ROOT_DIR / "reports"


# ---------------------------------------------------------------------------
# 1. Curated 60-Disease High-Support Triage Cohort across 12 Specializations
# ---------------------------------------------------------------------------
SPECIALIZATION_COHORT: Dict[str, List[str]] = {
    "General Physician": [
        "common cold",
        "hypoglycemia",
        "sepsis",
        "drug reaction",
        "allergy",
    ],
    "Cardiologist": [
        "heart attack",
        "heart failure",
        "angina",
        "hypertensive heart disease",
        "ischemic heart disease",
    ],
    "Pulmonologist": [
        "asthma",
        "pneumonia",
        "acute bronchitis",
        "chronic obstructive pulmonary disease (copd)",
        "pulmonary embolism",
    ],
    "Neurologist": [
        "multiple sclerosis",
        "concussion",
        "peripheral nerve disorder",
        "brachial neuritis",
        "carpal tunnel syndrome",
    ],
    "Dermatologist": [
        "eczema",
        "psoriasis",
        "contact dermatitis",
        "pyogenic skin infection",
        "seborrheic dermatitis",
    ],
    "Gastroenterologist": [
        "infectious gastroenteritis",
        "noninfectious gastroenteritis",
        "esophagitis",
        "diverticulitis",
        "cholecystitis",
    ],
    "Orthopedist": [
        "spondylosis",
        "osteoarthritis",
        "herniated disk",
        "spinal stenosis",
        "gout",
    ],
    "ENT Specialist": [
        "strep throat",
        "acute sinusitis",
        "otitis media",
        "seasonal allergies (hay fever)",
        "nose disorder",
    ],
    "Ophthalmologist": [
        "conjunctivitis",
        "conjunctivitis due to allergy",
        "macular degeneration",
        "cornea infection",
        "blepharitis",
    ],
    "Psychiatrist": [
        "anxiety",
        "depression",
        "panic disorder",
        "schizophrenia",
        "psychotic disorder",
    ],
    "Gynecologist": [
        "vaginitis",
        "pelvic inflammatory disease",
        "vulvodynia",
        "hyperemesis gravidarum",
        "idiopathic painful menstruation",
    ],
    "Pediatrician": [
        "acute bronchiolitis",
        "croup",
        "diaper rash",
        "developmental disability",
        "ear drum damage",
    ],
}

DISEASE_TO_SPECIALIZATION: Dict[str, str] = {
    disease: spec
    for spec, diseases in SPECIALIZATION_COHORT.items()
    for disease in diseases
}

# ---------------------------------------------------------------------------
# 2. Historical Benchmark Typo Normalization & Cross-Dataset Mappings
# ---------------------------------------------------------------------------
HISTORICAL_DISEASE_NORMALIZATION: Dict[str, str] = {
    "(vertigo) paroymsal  positional vertigo": "paroxysmal positional vertigo",
    "dimorphic hemmorhoids(piles)": "hemorrhoids",
    "osteoarthristis": "osteoarthritis",
    "peptic ulcer diseae": "peptic ulcer disease",
    "hepatitis a": "hepatitis a",
    "diabetes": "diabetes",
    "hypertension": "hypertension",
    "bronchial asthma": "asthma",
    "gerd": "gastroesophageal reflux disease (gerd)",
    "gastroenteritis": "infectious gastroenteritis",
    "cervical spondylosis": "spondylosis",
}

HISTORICAL_SYMPTOM_TYPO_FIXES: Dict[str, str] = {
    "spotting_ urination": "spotting_urination",
    "foul_smell_of urine": "foul_smell_of_urine",
    "dischromic _patches": "dischromic_patches",
    "cold_hands_and_feets": "cold_hands_and_feet",
    "swollen_extremeties": "swollen_extremities",
}

# Documented cross-dataset symptom alignments (only where clinically well-justified)
HISTORICAL_TO_PRIMARY_SYMPTOM_MAP: Dict[str, Dict[str, str]] = {
    "itching": {
        "canonical_primary": "itching_of_skin",
        "justification": "Cutaneous pruritus is termed 'itching' in historical dataset and 'itching of skin' in primary 246K dataset.",
    },
    "skin_rash": {
        "canonical_primary": "skin_rash",
        "justification": "Exact clinical term match.",
    },
    "continuous_sneezing": {
        "canonical_primary": "sneezing",
        "justification": "Sneezing reflex symptom indicator.",
    },
    "chills": {
        "canonical_primary": "chills",
        "justification": "Exact clinical term match.",
    },
    "joint_pain": {
        "canonical_primary": "joint_pain",
        "justification": "Exact clinical term match (arthralgia).",
    },
    "stomach_pain": {
        "canonical_primary": "sharp_abdominal_pain",
        "justification": "Mapped alongside abdominal_pain to primary abdominal pain indicator for cross-source projection.",
    },
    "abdominal_pain": {
        "canonical_primary": "sharp_abdominal_pain",
        "justification": "Primary dataset represents acute abdominal pain under 'sharp abdominal pain' / 'burning abdominal pain' / 'lower abdominal pain'.",
    },
    "acidity": {
        "canonical_primary": "heartburn",
        "justification": "Gastric acid reflux sensation is termed 'acidity' in South Asian clinical intake and 'heartburn' in primary dataset.",
    },
    "ulcers_on_tongue": {
        "canonical_primary": "mouth_ulcer",
        "justification": "Oral/lingual mucosal ulceration.",
    },
    "vomiting": {
        "canonical_primary": "vomiting",
        "justification": "Exact clinical term match (emesis).",
    },
    "burning_micturition": {
        "canonical_primary": "painful_urination",
        "justification": "Dysuria ('burning micturition' vs 'painful urination').",
    },
    "fatigue": {
        "canonical_primary": "fatigue",
        "justification": "Exact clinical term match.",
    },
    "weight_gain": {
        "canonical_primary": "weight_gain",
        "justification": "Exact clinical term match.",
    },
    "anxiety": {
        "canonical_primary": "anxiety_and_nervousness",
        "justification": "Primary dataset encodes anxiety symptom as 'anxiety and nervousness'.",
    },
    "weight_loss": {
        "canonical_primary": "recent_weight_loss",
        "justification": "Unintentional/recent weight loss symptom.",
    },
    "restlessness": {
        "canonical_primary": "restlessness",
        "justification": "Exact clinical term match.",
    },
    "cough": {
        "canonical_primary": "cough",
        "justification": "Exact clinical term match.",
    },
    "high_fever": {
        "canonical_primary": "fever",
        "justification": "Primary binary symptom schema does not stratify fever by temperature threshold; both high_fever and mild_fever project to 'fever'.",
    },
    "mild_fever": {
        "canonical_primary": "fever",
        "justification": "Projected to canonical binary 'fever' with granularity difference documented.",
    },
    "breathlessness": {
        "canonical_primary": "shortness_of_breath",
        "justification": "Dyspnea ('breathlessness' vs 'shortness of breath').",
    },
    "sweating": {
        "canonical_primary": "sweating",
        "justification": "Exact clinical term match (diaphoresis).",
    },
    "headache": {
        "canonical_primary": "headache",
        "justification": "Exact clinical term match (cephalalgia).",
    },
    "yellowish_skin": {
        "canonical_primary": "jaundice",
        "justification": "Cutaneous icterus / jaundice.",
    },
    "nausea": {
        "canonical_primary": "nausea",
        "justification": "Exact clinical term match.",
    },
    "loss_of_appetite": {
        "canonical_primary": "decreased_appetite",
        "justification": "Anorexia / decreased appetite.",
    },
    "back_pain": {
        "canonical_primary": "back_pain",
        "justification": "Exact clinical term match.",
    },
    "constipation": {
        "canonical_primary": "constipation",
        "justification": "Exact clinical term match.",
    },
    "diarrhoea": {
        "canonical_primary": "diarrhea",
        "justification": "British ('diarrhoea') vs American ('diarrhea') spelling normalization.",
    },
    "swelling_of_stomach": {
        "canonical_primary": "abdominal_distention",
        "justification": "Abdominal swelling/distention.",
    },
    "distention_of_abdomen": {
        "canonical_primary": "abdominal_distention",
        "justification": "Abdominal distention.",
    },
    "swelled_lymph_nodes": {
        "canonical_primary": "swollen_lymph_nodes",
        "justification": "Lymphadenopathy ('swelled' vs 'swollen' lymph nodes).",
    },
    "blurred_and_distorted_vision": {
        "canonical_primary": "diminished_vision",
        "justification": "Visual acuity impairment.",
    },
    "phlegm": {
        "canonical_primary": "coughing_up_sputum",
        "justification": "Productive sputum expectoration.",
    },
    "redness_of_eyes": {
        "canonical_primary": "eye_redness",
        "justification": "Conjunctival injection / eye redness.",
    },
    "runny_nose": {
        "canonical_primary": "coryza",
        "justification": "Rhinorrhea / runny nose is encoded as 'coryza' in primary dataset.",
    },
    "congestion": {
        "canonical_primary": "nasal_congestion",
        "justification": "Upper airway/nasal congestion.",
    },
    "chest_pain": {
        "canonical_primary": "sharp_chest_pain",
        "justification": "Thoracic pain indicator in primary dataset.",
    },
    "fast_heart_rate": {
        "canonical_primary": "increased_heart_rate",
        "justification": "Tachycardia ('fast heart rate' vs 'increased heart rate').",
    },
    "pain_in_anal_region": {
        "canonical_primary": "pain_of_the_anus",
        "justification": "Anorectal pain.",
    },
    "bloody_stool": {
        "canonical_primary": "blood_in_stool",
        "justification": "Hematochezia ('bloody stool' vs 'blood in stool').",
    },
    "irritation_in_anus": {
        "canonical_primary": "itching_of_the_anus",
        "justification": "Pruritus ani / anal irritation.",
    },
    "neck_pain": {
        "canonical_primary": "neck_pain",
        "justification": "Exact clinical term match.",
    },
    "dizziness": {
        "canonical_primary": "dizziness",
        "justification": "Exact clinical term match.",
    },
    "cramps": {
        "canonical_primary": "cramps_and_spasms",
        "justification": "Muscle/abdominal cramping.",
    },
    "swollen_legs": {
        "canonical_primary": "leg_swelling",
        "justification": "Lower extremity edema.",
    },
    "excessive_hunger": {
        "canonical_primary": "excessive_appetite",
        "justification": "Polyphagia ('excessive hunger' vs 'excessive appetite').",
    },
    "slurred_speech": {
        "canonical_primary": "slurring_words",
        "justification": "Dysarthria ('slurred speech' vs 'slurring words').",
    },
    "knee_pain": {
        "canonical_primary": "knee_pain",
        "justification": "Exact clinical term match.",
    },
    "hip_joint_pain": {
        "canonical_primary": "hip_pain",
        "justification": "Hip arthralgia.",
    },
    "muscle_weakness": {
        "canonical_primary": "muscle_weakness",
        "justification": "Exact clinical term match.",
    },
    "stiff_neck": {
        "canonical_primary": "neck_stiffness_or_tightness",
        "justification": "Cervical stiffness.",
    },
    "swelling_joints": {
        "canonical_primary": "joint_swelling",
        "justification": "Articular effusion/swelling.",
    },
    "movement_stiffness": {
        "canonical_primary": "problems_with_movement",
        "justification": "Motor stiffness / movement impairment.",
    },
    "depression": {
        "canonical_primary": "depression",
        "justification": "Exact clinical term match.",
    },
    "muscle_pain": {
        "canonical_primary": "muscle_pain",
        "justification": "Exact clinical term match (myalgia).",
    },
    "watering_from_eyes": {
        "canonical_primary": "lacrimation",
        "justification": "Epiphora / tearing ('watering from eyes' vs 'lacrimation').",
    },
    "increased_appetite": {
        "canonical_primary": "excessive_appetite",
        "justification": "Increased appetite / polyphagia.",
    },
    "blood_in_sputum": {
        "canonical_primary": "hemoptysis",
        "justification": "Expectoration of blood ('blood in sputum' vs 'hemoptysis').",
    },
    "palpitations": {
        "canonical_primary": "palpitations",
        "justification": "Exact clinical term match.",
    },
    "pus_filled_pimples": {
        "canonical_primary": "acne_or_pimples",
        "justification": "Pustular acne lesions.",
    },
    "skin_peeling": {
        "canonical_primary": "skin_dryness_peeling_scaliness_or_roughness",
        "justification": "Desquamation / skin peeling.",
    },
}

# Frontend Triage Chat Lexicon alignment (`frontend/src/features/triage/engine/lexicon.js`)
FRONTEND_LEXICON_TO_CANONICAL: Dict[str, List[str]] = {
    "fever": ["fever"],
    "dry_cough": ["cough"],
    "cough": ["cough"],
    "chest_tightness": ["chest_tightness"],
    "chest_pain": ["sharp_chest_pain"],
    "shortness_of_breath": ["shortness_of_breath", "difficulty_breathing"],
    "headache": ["headache", "frontal_headache"],
    "dizziness": ["dizziness"],
    "nausea_vomiting": ["nausea", "vomiting"],
    "abdominal_pain": ["sharp_abdominal_pain", "lower_abdominal_pain", "upper_abdominal_pain", "burning_abdominal_pain"],
    "sore_throat": ["sore_throat"],
    "fatigue": ["fatigue", "weakness"],
    "body_ache": ["ache_all_over", "muscle_pain"],
    "diarrhea": ["diarrhea"],
    "rash": ["skin_rash", "itching_of_skin"],
    "wheezing": ["wheezing"],
    "runny_nose": ["coryza", "nasal_congestion"],
    "back_pain": ["back_pain", "low_back_pain"],
    "joint_pain": ["joint_pain"],
    "sweating": ["sweating"],
}


def to_canonical_snake_case(name: str) -> str:
    """Normalize a raw symptom column name into canonical lowercase snake_case."""
    cleaned = name.strip().lower()
    cleaned = re.sub(r"[^a-z0-9]+", "_", cleaned)
    cleaned = re.sub(r"_+", "_", cleaned).strip("_")
    return cleaned


def preprocess_historical_dataset() -> Tuple[pd.DataFrame, Dict[str, Any]]:
    """Inspect, clean, deduplicate, and harmonize the historical 4,920-row dataset."""
    df_tr = pd.read_csv(RAW_HIST_TRAIN_PATH)
    df_te = pd.read_csv(RAW_HIST_TEST_PATH)

    raw_train_shape = list(df_tr.shape)
    raw_test_shape = list(df_te.shape)

    # 1. Identify and drop trailing empty Unnamed column
    unnamed_tr = [c for c in df_tr.columns if "Unnamed" in c]
    unnamed_te = [c for c in df_te.columns if "Unnamed" in c]
    df_tr = df_tr.drop(columns=unnamed_tr)
    df_te = df_te.drop(columns=unnamed_te)

    # 2. Merge duplicate column fluid_overload (all 0s) and fluid_overload.1
    if "fluid_overload" in df_tr.columns and "fluid_overload.1" in df_tr.columns:
        df_tr["fluid_overload"] = np.maximum(df_tr["fluid_overload"], df_tr["fluid_overload.1"])
        df_tr = df_tr.drop(columns=["fluid_overload.1"])
    if "fluid_overload" in df_te.columns and "fluid_overload.1" in df_te.columns:
        df_te["fluid_overload"] = np.maximum(df_te["fluid_overload"], df_te["fluid_overload.1"])
        df_te = df_te.drop(columns=["fluid_overload.1"])

    # 3. Fix column typos & whitespace
    df_tr = df_tr.rename(columns=HISTORICAL_SYMPTOM_TYPO_FIXES)
    df_te = df_te.rename(columns=HISTORICAL_SYMPTOM_TYPO_FIXES)
    df_tr.columns = [to_canonical_snake_case(c) if c != "prognosis" else "disease" for c in df_tr.columns]
    df_te.columns = [to_canonical_snake_case(c) if c != "prognosis" else "disease" for c in df_te.columns]

    # 4. Normalize disease labels
    def clean_hist_disease(val: str) -> str:
        s = re.sub(r"\s+", " ", str(val).strip().lower())
        return HISTORICAL_DISEASE_NORMALIZATION.get(s, s)

    df_tr["disease"] = df_tr["disease"].apply(clean_hist_disease)
    df_te["disease"] = df_te["disease"].apply(clean_hist_disease)

    feat_cols = [c for c in df_tr.columns if c != "disease"]

    # 5. Measure train-test leakage before deduplication
    df_tr_dedup = df_tr.drop_duplicates().copy()
    df_te_dedup = df_te.drop_duplicates().copy()
    leaked_test = pd.merge(df_te_dedup, df_tr_dedup, on=feat_cols + ["disease"], how="inner")

    # 6. Check conflicting labels
    label_conflicts = int((df_tr_dedup.groupby(feat_cols)["disease"].nunique() > 1).sum())

    df_tr_dedup["source_dataset"] = "historical_columbia_4920"

    report = {
        "dataset_name": "historical_columbia_4920",
        "raw_train_shape": raw_train_shape,
        "raw_test_shape": raw_test_shape,
        "dropped_empty_columns": unnamed_tr,
        "merged_duplicate_columns": ["fluid_overload + fluid_overload.1 -> fluid_overload"],
        "fixed_column_typos": HISTORICAL_SYMPTOM_TYPO_FIXES,
        "normalized_disease_typos": HISTORICAL_DISEASE_NORMALIZATION,
        "clean_feature_count": len(feat_cols),
        "disease_class_count": int(df_tr_dedup["disease"].nunique()),
        "raw_train_rows": int(len(df_tr)),
        "exact_duplicate_train_rows": int(len(df_tr) - len(df_tr_dedup)),
        "duplication_percentage": round((len(df_tr) - len(df_tr_dedup)) / len(df_tr) * 100, 2),
        "deduplicated_unique_rows": int(len(df_tr_dedup)),
        "conflicting_label_groups": label_conflicts,
        "test_set_total_rows": int(len(df_te)),
        "test_rows_leaked_from_train": int(len(leaked_test)),
        "test_leakage_percentage": round(len(leaked_test) / len(df_te) * 100, 2),
    }
    return df_tr_dedup, report


def preprocess_primary_dataset() -> Tuple[pd.DataFrame, pd.DataFrame, Dict[str, Any], Dict[str, Any]]:
    """Clean, harmonize, deduplicate, and split the primary 246K dataset."""
    df_raw = pd.read_csv(RAW_PRIMARY_PATH)
    raw_shape = list(df_raw.shape)
    raw_missing = int(df_raw.isna().sum().sum())

    # 1. Merge regurgitation and regurgitation.1 before renaming
    regurg_merged = False
    if "regurgitation" in df_raw.columns and "regurgitation.1" in df_raw.columns:
        df_raw["regurgitation"] = np.maximum(df_raw["regurgitation"], df_raw["regurgitation.1"])
        df_raw = df_raw.drop(columns=["regurgitation.1"])
        regurg_merged = True

    # 2. Build raw-to-canonical symptom mapping
    raw_symptom_cols = [c for c in df_raw.columns if c != "diseases"]
    raw_to_canonical: Dict[str, str] = {}
    canonical_to_raw: Dict[str, str] = {}
    for col in raw_symptom_cols:
        can = to_canonical_snake_case(col)
        raw_to_canonical[col] = can
        canonical_to_raw[can] = col

    df_raw = df_raw.rename(columns={"diseases": "disease", **raw_to_canonical})
    df_raw["disease"] = df_raw["disease"].astype(str).str.strip().str.lower()

    all_canonical_cols = [c for c in df_raw.columns if c != "disease"]

    # 3. Identify all-zero columns across full 246,945 dataset
    col_sums_full = df_raw[all_canonical_cols].sum(axis=0)
    all_zero_full = col_sums_full[col_sums_full == 0].index.tolist()

    # 4. Exact deduplication on full 773-class dataset
    df_full_dedup = df_raw.drop_duplicates().copy()
    exact_dups_full = int(len(df_raw) - len(df_full_dedup))

    # 5. Filter to Curated High-Support 60-Disease Cohort across 12 Specializations
    cohort_diseases = set(DISEASE_TO_SPECIALIZATION.keys())
    df_cohort_raw = df_raw[df_raw["disease"].isin(cohort_diseases)].copy()
    df_cohort = df_full_dedup[df_full_dedup["disease"].isin(cohort_diseases)].copy()

    # 6. Identify active vs inactive features in the 60-class cohort
    cohort_col_sums = df_cohort[all_canonical_cols].sum(axis=0)
    active_cohort_features = sorted(cohort_col_sums[cohort_col_sums > 0].index.tolist())
    inactive_cohort_features = sorted(cohort_col_sums[cohort_col_sums == 0].index.tolist())

    # Keep only active features for the 60-class cohort modeling table
    df_cohort = df_cohort[["disease"] + active_cohort_features].copy()

    # Re-deduplicate on active_cohort_features + disease ( identical since inactive were 0 )
    df_cohort = df_cohort.drop_duplicates().reset_index(drop=True)

    # 7. Check for empty symptom rows (0 active symptoms) and symptom count outliers (IQR method)
    symptom_counts = df_cohort[active_cohort_features].sum(axis=1)
    zero_symptom_rows = int((symptom_counts == 0).sum())
    if zero_symptom_rows > 0:
        df_cohort = df_cohort[symptom_counts > 0].reset_index(drop=True)
        symptom_counts = df_cohort[active_cohort_features].sum(axis=1)

    q25, q50, q75 = np.percentile(symptom_counts, [25, 50, 75])
    iqr = q75 - q25
    lower_bound = max(1.0, q25 - 1.5 * iqr)
    upper_bound = q75 + 1.5 * iqr
    outlier_high_rows = int((symptom_counts > upper_bound).sum())
    outlier_low_rows = int((symptom_counts < lower_bound).sum())

    # 8. Detect ambiguous / conflicting feature vectors (same symptom pattern across >=2 diseases)
    # Assign a deterministic group ID to every unique binary feature vector so StratifiedGroupKFold
    # guarantees zero feature-vector leakage between Train, Validation, and Test splits!
    feature_hashes = pd.util.hash_pandas_object(df_cohort[active_cohort_features], index=False)
    df_cohort["feature_group_id"] = feature_hashes.astype(str)

    group_sizes = df_cohort.groupby("feature_group_id")["disease"].nunique()
    conflicting_group_ids = set(group_sizes[group_sizes > 1].index)
    df_cohort["is_ambiguous_vector"] = df_cohort["feature_group_id"].isin(conflicting_group_ids)
    ambiguous_row_count = int(df_cohort["is_ambiguous_vector"].sum())
    ambiguous_group_count = int(len(conflicting_group_ids))

    # 9. Add Specialization and Source Dataset Metadata
    df_cohort["specialization"] = df_cohort["disease"].map(DISEASE_TO_SPECIALIZATION)
    df_cohort["source_dataset"] = "disease_symptom_extensive_clean_2023"

    # 10. Leak-Free Stratified Group Split: 70% Train, 15% Validation, 15% Test
    # First split into 85% (Train+Val) and 15% Test using StratifiedGroupKFold (n_splits=7 -> ~14.3% test)
    sgkf_outer = StratifiedGroupKFold(n_splits=7, shuffle=True, random_state=42)
    train_val_idx, test_idx = next(
        sgkf_outer.split(df_cohort[active_cohort_features], df_cohort["disease"], df_cohort["feature_group_id"])
    )

    df_train_val = df_cohort.iloc[train_val_idx].reset_index(drop=True)
    df_test = df_cohort.iloc[test_idx].reset_index(drop=True)

    # Next split Train+Val into Train (~83.3% of 85.7% = ~71.4% total) and Val (~14.3% total) via n_splits=6
    sgkf_inner = StratifiedGroupKFold(n_splits=6, shuffle=True, random_state=42)
    train_idx, val_idx = next(
        sgkf_inner.split(df_train_val[active_cohort_features], df_train_val["disease"], df_train_val["feature_group_id"])
    )

    df_train = df_train_val.iloc[train_idx].copy()
    df_val = df_train_val.iloc[val_idx].copy()
    df_test = df_test.copy()

    df_train["split"] = "train"
    df_val["split"] = "val"
    df_test["split"] = "test"

    df_all_splits = pd.concat([df_train, df_val, df_test], ignore_index=True)

    # Verify zero feature_group_id overlap across train, val, and test
    train_groups = set(df_train["feature_group_id"])
    val_groups = set(df_val["feature_group_id"])
    test_groups = set(df_test["feature_group_id"])
    assert len(train_groups & val_groups) == 0, "Leakage between train and val!"
    assert len(train_groups & test_groups) == 0, "Leakage between train and test!"
    assert len(val_groups & test_groups) == 0, "Leakage between val and test!"

    # Build canonical symptom dictionary
    canonical_vocab = {
        "schema_version": "1.0.0",
        "total_raw_primary_columns": 377,
        "merged_duplicate_columns": ["regurgitation + regurgitation.1 -> regurgitation"] if regurg_merged else [],
        "all_zero_columns_in_full_246k": all_zero_full,
        "active_cohort_feature_count": len(active_cohort_features),
        "active_cohort_features": [
            {
                "canonical_name": feat,
                "original_primary_column": canonical_to_raw.get(feat, feat),
                "cohort_frequency": int(df_cohort[feat].sum()),
                "cohort_prevalence_pct": round(float(df_cohort[feat].mean() * 100), 3),
            }
            for feat in active_cohort_features
        ],
        "frontend_lexicon_to_canonical_mapping": FRONTEND_LEXICON_TO_CANONICAL,
        "historical_132_to_primary_canonical_mapping": HISTORICAL_TO_PRIMARY_SYMPTOM_MAP,
        "disease_to_specialization_mapping": DISEASE_TO_SPECIALIZATION,
    }

    report = {
        "dataset_name": "Disease-Symptom-Extensive-Clean (2023)",
        "raw_shape": raw_shape,
        "raw_missing_values": raw_missing,
        "merged_duplicate_symptom_columns": ["regurgitation.1 merged into regurgitation via binary OR"],
        "full_dataset_total_diseases": int(df_raw["disease"].nunique()),
        "full_dataset_exact_duplicates_removed": exact_dups_full,
        "full_dataset_deduplicated_rows": int(len(df_full_dedup)),
        "full_dataset_all_zero_columns_count": len(all_zero_full),
        "curated_cohort_diseases_count": len(cohort_diseases),
        "curated_cohort_specializations_count": len(SPECIALIZATION_COHORT),
        "curated_cohort_raw_rows": int(len(df_cohort_raw)),
        "curated_cohort_deduplicated_rows": int(len(df_cohort)),
        "curated_cohort_active_symptoms": len(active_cohort_features),
        "curated_cohort_inactive_zero_symptoms_dropped": len(inactive_cohort_features),
        "zero_symptom_rows_dropped": zero_symptom_rows,
        "symptom_count_per_record": {
            "min": int(symptom_counts.min()),
            "q25": float(q25),
            "median": float(q50),
            "mean": round(float(symptom_counts.mean()), 2),
            "q75": float(q75),
            "max": int(symptom_counts.max()),
            "iqr": float(iqr),
            "iqr_upper_threshold": float(upper_bound),
            "rows_above_iqr_upper": outlier_high_rows,
            "rows_below_iqr_lower": outlier_low_rows,
        },
        "ambiguous_feature_vectors": {
            "unique_feature_groups_with_multiple_labels": ambiguous_group_count,
            "total_rows_with_ambiguous_vectors": ambiguous_row_count,
            "percentage_of_cohort": round(ambiguous_row_count / len(df_cohort) * 100, 2),
            "handling_strategy": (
                "Retained to reflect authentic clinical symptom overlap across differential diagnoses; "
                "grouped by feature_group_id during StratifiedGroupKFold splitting so identical symptom "
                "vectors never cross train/val/test split boundaries."
            ),
        },
        "class_balance_in_cohort": {
            "min_class_rows": int(df_cohort["disease"].value_counts().min()),
            "max_class_rows": int(df_cohort["disease"].value_counts().max()),
            "median_class_rows": float(df_cohort["disease"].value_counts().median()),
            "imbalance_ratio_max_to_min": round(
                float(df_cohort["disease"].value_counts().max() / df_cohort["disease"].value_counts().min()), 2
            ),
        },
        "splits": {
            "train_rows": int(len(df_train)),
            "val_rows": int(len(df_val)),
            "test_rows": int(len(df_test)),
            "train_val_group_overlap": 0,
            "train_test_group_overlap": 0,
            "val_test_group_overlap": 0,
        },
    }

    return df_all_splits, df_full_dedup, canonical_vocab, report


def run_phase3_pipeline() -> Dict[str, Any]:
    """Execute Phase 3 end-to-end and persist processed datasets and mapping artifacts."""
    PROCESSED_DIR.mkdir(parents=True, exist_ok=True)
    REPORTS_DIR.mkdir(parents=True, exist_ok=True)

    print("[Phase 3] Auditing & preprocessing historical 4,920-row dataset...")
    df_hist_dedup, hist_report = preprocess_historical_dataset()
    hist_out_path = PROCESSED_DIR / "historical_deduplicated_304.csv"
    df_hist_dedup.to_csv(hist_out_path, index=False)

    print("[Phase 3] Auditing, harmonizing & splitting primary 246K dataset...")
    df_cohort_splits, df_full_dedup, canonical_vocab, primary_report = preprocess_primary_dataset()

    cohort_out_path = PROCESSED_DIR / "triage_cohort_60_splits.parquet"
    try:
        df_cohort_splits.to_parquet(cohort_out_path, index=False)
    except Exception:
        cohort_out_path = PROCESSED_DIR / "triage_cohort_60_splits.csv.gz"
        df_cohort_splits.to_csv(cohort_out_path, index=False, compression="gzip")

    # Save train, val, test CSVs for transparent inspection
    df_cohort_splits[df_cohort_splits["split"] == "train"].to_csv(PROCESSED_DIR / "train_60.csv", index=False)
    df_cohort_splits[df_cohort_splits["split"] == "val"].to_csv(PROCESSED_DIR / "val_60.csv", index=False)
    df_cohort_splits[df_cohort_splits["split"] == "test"].to_csv(PROCESSED_DIR / "test_60.csv", index=False)

    vocab_path = PROCESSED_DIR / "canonical_symptom_mapping.json"
    with open(vocab_path, "w", encoding="utf-8") as f:
        json.dump(canonical_vocab, f, indent=2)

    full_report = {
        "phase": "Phase 3 - Dataset Harmonization and Preprocessing",
        "primary_dataset_report": primary_report,
        "historical_dataset_report": hist_report,
        "artifacts_generated": {
            "canonical_symptom_mapping": str(vocab_path.relative_to(ROOT_DIR)),
            "historical_deduplicated_csv": str(hist_out_path.relative_to(ROOT_DIR)),
            "train_split_csv": "ml-service/data/processed/train_60.csv",
            "val_split_csv": "ml-service/data/processed/val_60.csv",
            "test_split_csv": "ml-service/data/processed/test_60.csv",
        },
    }

    report_json_path = REPORTS_DIR / "phase3_preprocessing_report.json"
    with open(report_json_path, "w", encoding="utf-8") as f:
        json.dump(full_report, f, indent=2)

    print(f"[Phase 3] Complete. Saved preprocessing report to {report_json_path}")
    return full_report


if __name__ == "__main__":
    run_phase3_pipeline()
