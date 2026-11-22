# Dataset Inspection & Candidate Comparison Report

> **Project:** Smart Health Triage  
> **Policy:** Verified facts from direct inspection of downloaded datasets and official metadata APIs only.

---

## 1. Historical Benchmark Dataset Inspection (`4,920 / 132 / 41`)

- **Files Inspected:** `ml-service/data/raw/historical_benchmark/training_data.csv` (`1,375,335 bytes`) & `test_data.csv` (`13,738 bytes`)
- **Raw Dimensions:** `4,920 × 134` (Train), `42 × 133` (Test). Trailing comma introduces an all-`NaN` `Unnamed: 133` column.
- **Duplicate Feature Column:** `fluid_overload` (index 45) is `0` across all 4,920 rows; `fluid_overload.1` (index 117) holds actual values -> **131 active symptom features** after merging.
- **Typos & Whitespace Defects:** `'spotting_ urination'`, `'foul_smell_of urine'`, `'dischromic _patches'`, `'cold_hands_and_feets'`, `'swollen_extremeties'`; target labels `'Diabetes '`, `'Hypertension '`, `'(vertigo) Paroymsal  Positional Vertigo'`, `'Peptic ulcer diseae'`, `'Osteoarthristis'`, `'Dimorphic hemmorhoids(piles)'`, `'hepatitis A'`.
- **Exact Duplicate Records:** `4,616` of `4,920` rows (**93.82% duplication**) leaving only **304 unique rows** (`5–10` leave-one-symptom-out templates per disease).
- **Train–Test Leakage:** `41` of `42` test rows (**97.62%**) are exact copies of training rows.
- **Provenance:** Synthetic leave-one-out combinations from a 41-disease knowledge table, not observational EHR data.

---

## 2. Public Dataset Comparison Matrix

| Field | Primary Selected: `Disease-Symptom-Extensive-Clean` | Clinical Reference: `DDXPlus` (NeurIPS 2022) | Excluded NLP Corpus: `dux-tecblic/symptom-disease-dataset` | Historical Baseline: `Disease-Prediction-from-Symptoms` |
| :--- | :--- | :--- | :--- | :--- |
| **Source** | Mendeley Data / Hugging Face (`dhivyeshrk/Disease-Symptom-Extensive-Clean`) | Mila Quebec AI Institute & Dialogue (`aai530-group6/ddxplus`) | Hugging Face (`dux-tecblic/symptom-disease-dataset`) | Columbia DBMI derivative via GitHub/Kaggle |
| **Records** | **246,945** raw (`189,647` unique; `56,762` in 60-class cohort) | **1,316,524** synthetic clinical records (`~846 MB`) | **7,043** raw (`2,652` unique) | **4,920** train + `42` test (**304** unique) |
| **Features** | **377** binary symptoms (`179` active in 60-class cohort) | **223** hierarchical evidences + `AGE`, `SEX` | **1** raw text column (no binary matrix) | **132** binary symptoms (`131` active) |
| **Classes** | **773** diseases (curated **60** high-support diseases $\times$ 12 specializations) | **49** ICD-10 pathologies | **866** fragmented text labels | **41** diseases |
| **Data Type** | Probabilistic synthetic/curated symptom profiles | Knowledge-base synthetic patients | Scraped/curated text descriptions | Leave-one-out rule templates |
| **License** | **MIT** / CC BY 4.0 | **CC BY 4.0** | Mixed / Apache-2.0 mirror | Educational / open mirrors |
| **Limitations** | Long-tail rarity below top 164 diseases; no vitals/age; `6.74%` vector overlap | Encoded `E_*` IDs; acute-care focus only | `63%` duplicate rate; `<3` unique rows/class | `93.82%` duplication; `97.62%` test leakage |
| **Integration** | **Primary training & evaluation corpus** (group-disjoint split) | Reference acute taxonomy | Excluded due to extreme sparsity | Deduplicated `304`-row cross-source evaluation slice |

---

## 3. Harmonization & Leakage Prevention Summary

1. **Never blindly concatenate datasets** across mismatched feature schemas (`131` vs `377`), which leaks dataset identity.
2. **Primary training** uses `Disease-Symptom-Extensive-Clean` deduplicated **before** splitting and split via `StratifiedGroupKFold` on `feature_group_id` so **zero identical symptom vectors cross between Train (`40,544`), Val (`8,109`), and Test (`8,109`)**.
3. **Cross-source validation** projects the deduplicated historical dataset (`304` unique rows) onto the 179 canonical features through `canonical_symptom_mapping.json` on the `11` overlapping diseases (`75` unique historical templates), measuring zero-shot cross-source generalization without retraining.
