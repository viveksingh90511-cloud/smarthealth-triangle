# Smart Health Triage — Datasets Directory

This directory documents dataset provenance, external source manifests, and processed splits while preserving original datasets unmodified.

## Structure

- `datasets/raw/`: Immutable copy of the historical benchmark CSVs (`training_data.csv`, `test_data.csv` — 4,920 + 42 rows, 132 symptoms, 41 diseases).
- `datasets/external/`: Source manifest (`disease_symptom_extensive_clean_manifest.json`) pointing to the MIT-licensed 246,945-row primary corpus (`ml-service/data/raw/primary_246k/Final_Augmented_dataset_Diseases_and_Symptoms.csv`).
- `datasets/processed/`: Reproducible group-disjoint splits (`train_60.csv`, `val_60.csv`, `test_60.csv`), `historical_deduplicated_304.csv`, and `canonical_symptom_mapping.json`.

> **Scientific Integrity Policy:** Original raw files are never overwritten or modified in place. All cleaning, deduplication (`23.20%` removed in Primary; `93.82%` removed in Historical), symptom canonicalization, and `StratifiedGroupKFold` splitting happen programmatically via `ml-service/app/training/preprocess.py`.
