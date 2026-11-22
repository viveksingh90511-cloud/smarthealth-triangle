# Smart Health Triage — Final Project & Research Completion Report

**Project Title:** Smart Health Triage: A MERN-Based Conversational AI System for Symptom Assessment and Specialist Recommendation  
**Category:** Final-Year B.Tech CSE Capstone & Machine Learning Research Prototype  
**Date:** 2026-11-22  

> **Ethical & Clinical Boundary Statement:** This software is strictly an **educational and pre-consultation decision-support research prototype**. It does **not** issue a medical diagnosis, prescribe medication, or replace licensed clinicians or emergency medical services (`112` / `108` / `911`). Every emergency safety escalation halts automated questioning and directs the user to immediate emergency care.

---

## 1. Executive Summary & System Architecture

Smart Health Triage implements a **three-tier microservice architecture** designed so secrets (`MONGODB_URI`, JWT signing keys, `GEMINI_API_KEY`) and clinical safety guardrails remain strictly server-side:

1. **Frontend (`frontend/` — React 18, Vite 6, Tailwind CSS v4, Recharts, React Hook Form):**
   - Public authentication & verification flows (Gmail OTP + Mobile OTP + Forgot/Reset Password).
   - Patient Portal: Dashboard with live activity charts, Conversational EN/Hindi/Hinglish Triage Assistant, Calibrated ML Triage Report (with feature contributions, uncertainty, OOD & unavailability warnings), Verified Specialist Search, Slot-Locked Appointment Booking/Rescheduling, Medical Report Upload + Mandatory Patient Verification, Profile & Privacy Settings.
   - Doctor Portal: Clinical Dashboard, Appointment Status Queue, Authorized Patient Summary Review (explicitly labelled AI-generated + editable clinician verification + unverified OCR warning), Weekly Availability & Blocked-Date Manager, Consultation Notes, Profile & Fee Settings.
   - Admin Portal: Live Operations Analytics Dashboard, User Account Status Governance, Doctor Verification Queue, System Appointment Audit, Specialization Management.
2. **Backend Gateway (`backend/` — Node.js, Express, Mongoose, Multer, JWT):**
   - Connects to MongoDB (`smart-health-triage`) across **13 Mongoose models**.
   - Runs an **independent rule-based Emergency Safety Engine** (`safetyEngine.service.js`) on every intake turn before conversational logic.
   - Executes strict EN/Hindi/Hinglish multi-turn state transitions (`conversationEngine.service.js`), optionally augmented by Gemini structured entity extraction (`gemini.service.js`), then calls Python FastAPI `/predict` and applies **monotonic conservative urgency escalation** (`SELF_CARE < ROUTINE < URGENT < EMERGENCY`) in `decisionEngine.service.js` + `specialistMapper.service.js`.
3. **ML & OCR Microservice (`ml-service/` — Python 3.14, FastAPI, Scikit-learn, XGBoost, LightGBM, OpenCV, `pypdf`):**
   - Hosts the calibrated dataset-trained `BernoulliNB_alpha0.1` champion (`2.1.0-bernoullinb_alpha0.1-60cls-179sym`) serving `/predict`, `/explain`, `/model-info`, `/metrics`, and `/ocr/extract`.

---

## 2. Dataset Audit, Provenance & Anti-Leakage Methodology

Comprehensive audit findings are archived in [DATASET_COMPARISON_REPORT.md](reports/DATASET_COMPARISON_REPORT.md) and [phase3_preprocessing_report.json](reports/phase3_preprocessing_report.json):

| Dataset | Source & License | Raw Shape | Critical Audit Finding | Usage Decision |
|---|---|---:|---|---|
| **Historical Benchmark** (`training_data.csv` / `test_data.csv`) | Included legacy dataset (`132` features, `41` classes) | `4,920 × 134` train, `42 × 133` test | **`93.82%` exact duplicates** (`304` unique rows); **`97.62%` test overlap leakage** (`41/42` test rows identical to training rows). Zero variance/unrealistic ~100% synthetic split. | Excluded from champion training; retained deduplicated `304`-row benchmark (`datasets/processed/historical_deduplicated_304.csv`) for honest cross-source documentation. |
| **Primary Dataset: `Disease-Symptom-Extensive-Clean`** | Public disease-symptom dataset (**MIT License**) | `246,945 × 378` | After exact deduplication (`189,647` unique rows across `773` diseases), rare conditions had very small support and `377` features included sparse columns. | Curated to high-support cohort of **60 diseases** across **12 medical specializations**, retaining **179 active canonical symptoms**, totaling **`56,762` unique records** (`1.54:1` bounded class imbalance). Split via **`StratifiedGroupKFold`** on symptom-vector hashes into `40,544` train / `8,109` val / `8,109` test with **zero group leakage**. |

---

## 3. Machine Learning Benchmark, Calibration & Explainability

All 9 classifiers plus a Dummy baseline were trained strictly on `train_60.csv`, tuned on `val_60.csv`, and evaluated once on held-out `test_60.csv` ([ML_PIPELINE_EVALUATION_REPORT.md](reports/ML_PIPELINE_EVALUATION_REPORT.md), [phase5_6_7_evaluation_report.json](reports/phase5_6_7_evaluation_report.json), [phase7_explainability_and_ood_report.json](reports/phase7_explainability_and_ood_report.json)):

- **Selected Champion:** `BernoulliNB_alpha0.1` (`ml-service/model_artifacts/triage_classifier.joblib`, `16,369 bytes`)
  - **Test Top-1 Accuracy:** `91.42%` (`95.16%` on unambiguous patterns)
  - **Test Balanced Accuracy:** `91.80%` | **Test Macro-F1:** `91.55%`
  - **Test Top-3 Differential Accuracy:** `99.10%` (`88.48%` even on exact overlapping ambiguous vectors)
  - **Probability Calibration:** Test ECE = `0.0075`, Test Log-Loss = `0.1412`
  - **Clinical Specialization Mapping Accuracy:** `98.03%` Top-1 specialist match across 12 specializations
- **Archived Backup Models (`ml-service/model_artifacts/backups/`):**
  - `logistic_regression_c2.joblib` (`0.9206` Val Acc, `0.9219` Val Macro-F1)
  - `random_forest_200.joblib` (`0.9193` Val Acc, `0.9211` Val Macro-F1)
  - `extra_trees_200.joblib` (`0.9189` Val Acc, `0.9205` Val Macro-F1)
  - `xgboost_hist.joblib` (`0.9180` Val Acc, `0.9198` Val Macro-F1)
  - `lightgbm_balanced.joblib` (`0.9177` Val Acc, `0.9193` Val Macro-F1)
- **Explainability & OOD Guardrails:**
  - Global permutation importance highlights `headache`, `difficulty_breathing`, `allergic_reaction`, `sharp_chest_pain`, `lip_swelling`, `flu_like_syndrome`, `rectal_bleeding`, `chills`, `coughing_up_sputum`, and `disturbance_of_memory` (`reports/figures/08_permutation_importance.png`).
  - Per-prediction local log-odds symptom contributions returned on `/predict` and `/explain`.
  - OOD detector calibrated on training joint log-likelihood (`1st percentile = -12.4402`, `max_expected_symptoms = 14`), plus `min_matched_symptoms = 2` insufficient-information gate enforcing safe `General Physician` fallback without fabricating fake predictions when ML is offline or inputs are empty.

---

## 4. Honest Feature & Implementation Status Matrix

### A. COMPLETED AND TESTED
- End-to-end **Dataset Pipeline** (`preprocess.py`, `eda.py`, `train_and_evaluate.py`, `optimize_and_explain.py`) producing processed CSVs, canonical symptom mappings, EDA plots (`01`–`08`), evaluation JSON/CSVs, backup `.joblib` checkpoints, permutation importance, and OOD thresholds.
- **Python FastAPI ML Microservice (`ml-service/`)**: `GET /health`, `/model-info`, `/metrics`, `POST /predict`, `/explain`, and `/ocr/extract` (`pypdf` digital PDF parsing + OpenCV image preprocessing + lab biomarker/medication parser) — **`8/8` pytest tests passing**.
- **Complete Express + MongoDB Backend (`backend/`)**:
  - Real JWT access + rotating HttpOnly refresh tokens + replay family revocation, Gmail OTP & Mobile OTP gates, Forgot/Reset password, account lockout, RBAC (`PATIENT`, `DOCTOR`, `ADMIN`).
  - Independent English/Hindi/Hinglish **Emergency Safety Engine** with negation boundary handling (`"no chest pain"`, `"chest pain nahi hai"`).
  - Strict multi-turn triage state machine (rejecting `"Hello"` during `EMERGENCY_SCREENING`), **Triage Decision Engine** with monotonic urgency escalation, and **Specialist Mapper** with safe `General Physician` fallback.
  - Verified Doctor Search, dynamic Availability Schedules, future-only Slot Computation, Double-Booking Lock (partial unique index + `409 CONFLICT`), Reschedule & Cancel, Consultation Notes, Admin RBAC & Analytics, and `seedUsers.js` idempotent seeding — **`19/19` Node integration tests passing**.
- **Complete React Frontend (`frontend/`)**: All Public, Patient, Doctor, and Admin pages connected to Express APIs when authenticated (`!isPreviewMode`), retaining `isPreviewMode` support for dev tests — **`31/31` Vitest tests passing** across 5 suites + clean `vite build`.
- **Live 3-Service E2E Verification:** Verified live HTTP flow across `MongoDB + FastAPI ML (8000) + Express Backend (5050)` covering `/api/health`, seeded logins, multi-turn Hinglish triage + live ML predictions, emergency escalation, Cardiologist slot booking + `409` conflict, PNG report upload + mandatory patient verification, Doctor summary verification + note creation, and Admin doctor approval toggle (`8/8` live checks passed).
- **Container Deployment Configs:** Updated `ml-service/Dockerfile` and `docker-compose.yml` (`mongo:7`, healthchecks, `MONGODB_URI`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, volumes).

### B. PARTIALLY IMPLEMENTED (Environment / External Credential Dependencies)
- **Image OCR via `easyocr` on this Windows Host:** `easyocr` and `torchvision` are installed in `ml-service/.venv`, **however** Windows Application Control (WDAC policy `UsermodeCodeIntegrityPolicyEnforcementStatus : 2`) blocks unsigned `torchvision\image.pyd` and `torchvision\_C.pyd` DLLs locally (`[WinError 4551]`). `ml-service/ocr/extractor.py` detects this cleanly at import time, reports `ocr_ready: false` locally, processes PNG/JPG via OpenCV preprocessing with an honest warning prompting manual review/entry, and keeps `pypdf` digital PDF extraction working. Full image OCR executes when deployed inside the Linux Docker container (`ml-service/Dockerfile`).
- **Live External Providers (Gemini LLM, Gmail SMTP, MSG91/Twilio SMS):** `gemini.service.js`, `email.service.js`, and `sms.service.js` implement full REST/SDK integrations when `GEMINI_API_KEY`, `EMAIL_USER`/`EMAIL_APP_PASSWORD`, or SMS keys are provided in `backend/.env`. Without those secret credentials in local development, Gemini cleanly falls back to deterministic multilingual extraction & summary templates, and OTP delivery logs development previews (while refusing simulation in `NODE_ENV=production`).

### C. MOCK OR DEMO ONLY
- **Dev UI Preview Switcher (`sht_phase1_preview_role` & `frontend/src/mocks/*`):** Intentionally preserved strictly for local Vite dev mode (`!import.meta.env.PROD`) and UI regression unit tests; disabled automatically in production builds (`ALLOW_PREVIEW_MODE = !import.meta.env.PROD`).
- **Seeded Database Accounts (`backend/src/seeds/seedUsers.js`):** Pre-seeded demonstration credentials (`patient.demo@gmail.com` / `Patient@123`, `doctor.demo@gmail.com` / `Doctor@123`, `admin.demo@gmail.com` / `Admin@123`) and sample doctor schedules provided solely for local project evaluation and B.Tech viva walkthroughs.

---

## 5. Verification Summary

| Suite | Command | Latest Result |
|---|---|---|
| **ML & OCR API** | `cd ml-service && .\.venv\Scripts\python.exe -m pytest -v` | **`8 passed, 0 failed`** |
| **Backend + MongoDB API** | `cd backend && npm test` | **`19 passed, 0 failed`** (4 suites) |
| **Frontend UI & Integration** | `cd frontend && npm test && npm run build` | **`31 passed, 0 failed`** (5 suites) + `dist/` built |
| **Live E2E HTTP Integration** | `node .../scratch/e2e_smoke.mjs` (FastAPI + Express + MongoDB) | **`8/8 live scenarios passed`** (`ALL_E2E_SMOKE_TESTS_PASSED`) |
