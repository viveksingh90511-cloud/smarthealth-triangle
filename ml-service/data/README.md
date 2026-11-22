# Research Dataset Placement Guide (Phase 5)

Place your real symptom-disease research dataset inside `ml-service/data/raw/` before starting **Phase 5**.

Expected research dataset characteristics (to be verified automatically by the Phase 5 inspection script before any assumptions are made):
- ~4,920 records
- ~132 binary/structured symptom features
- ~41 disease classes

> **Scientific Integrity Policy:** We do **not** fabricate dataset rows or report synthetic training metrics as clinically validated performance. Raw CSV files are ignored by `.gitignore` unless you explicitly choose to version a cleaned public dataset.
