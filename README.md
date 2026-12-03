# Smart Health Triage

**A MERN-Based Conversational AI System for Symptom Assessment and Specialist Recommendation**

**Live Production App:** [https://frontend-beryl-xi-piirgm7avg.vercel.app/](https://frontend-beryl-xi-piirgm7avg.vercel.app/)

> **Research & Educational Disclaimer:** Smart Health Triage is a final-year B.Tech CSE research prototype designed strictly for educational and pre-consultation decision-support demonstrations. It is **not** a clinically validated diagnostic tool and must never replace licensed medical professionals or emergency services (112 / 108 / 911).

---

## Project Completion Status

| Phase | Deliverable | Status |
| :---: | :--- | :---: |
| **Phase 1–3** | Historical dataset audit (`4,920` rows: `93.82%` duplicates / `97.62%` test leakage), primary MIT `Disease-Symptom-Extensive-Clean` curation (`56,762` unique records, `60` diseases, `179` canonical symptoms, `StratifiedGroupKFold`), 9-model benchmark & calibration (`BernoulliNB_alpha0.1`), 5 backup checkpoints, permutation importance, OOD detection, FastAPI inference + OCR API | **Completed & Tested** |
| **Phase 4–8** | Express + MongoDB backend (Mongoose models, JWT + refresh-token rotation + RBAC, direct Gmail registration & login, EN/Hindi/Hinglish multi-turn state machine, Gemini/fallback entity extractor, independent Emergency Safety Engine, Triage Decision Engine, Specialist Mapper with GP fallback, Doctor directory, conflict-locked appointments, consultation notes, Multer+OCR medical reports, Admin RBAC, idempotent seeder) | **Completed & Tested** |
| **Phase 9–13** | Full React + Vite + Tailwind frontend (`frontend/src/api/*`) wired across all Patient, Doctor & Admin portals with calibrated ML bars, explainability chips, OOD/uncertainty warnings, slot booking locks, OCR verification UI, and dev-only preview compatibility | **Completed & Tested** |
| **Phase 14** | Docker Compose (`mongo:7`, `ml-service`, `backend`, `frontend`), live 3-service E2E smoke verification, `PROJECT_AUDIT.md`, `API-documentation.md`, and `FINAL_PROJECT_REPORT.md` | **Completed & Tested** |

---

## Machine Learning Highlights (`2.1.0-bernoullinb_alpha0.1-60cls-179sym`)

- **Primary Curated Cohort:** `56,762` unique records (`StratifiedGroupKFold`: `40,544` train / `8,109` val / `8,109` test) across **60 diseases** and **179 canonical symptoms** mapped to **12 medical specializations** ([DATASET_COMPARISON_REPORT.md](reports/DATASET_COMPARISON_REPORT.md)).
- **Champion Model (`BernoulliNB_alpha0.1`):**
  - **Test Accuracy:** `91.42%` (`95.16%` on unambiguous cases; `88.48%` Top-3 accuracy on overlapping ambiguous cases)
  - **Test Macro-F1:** `91.55%` | **Balanced Accuracy:** `91.80%` | **Top-3 Accuracy:** `99.10%`
  - **Test ECE:** `0.0075` | **Test Log-Loss:** `0.1412` | **Specialist Top-1 Accuracy:** `98.03%`
- **Artifacts & Reports:** [ML_PIPELINE_EVALUATION_REPORT.md](reports/ML_PIPELINE_EVALUATION_REPORT.md), `ml-service/model_artifacts/triage_classifier.joblib` (`16,369 bytes`), 5 archived backup models under `ml-service/model_artifacts/backups/` (`LogisticRegression`, `RandomForest`, `ExtraTrees`, `XGBoost`, `LightGBM`), and OOD/permutation metrics in [phase7_explainability_and_ood_report.json](reports/phase7_explainability_and_ood_report.json).

---

## Architecture Overview

```mermaid
flowchart LR
    UI["Frontend<br/>React 18 + Vite 6 + Tailwind<br/>Port 5173 / 3000"] -->|Axios + Bearer JWT| API["Backend Gateway<br/>Node.js + Express<br/>Port 5000"]
    API -->|Mongoose ODM| DB[("MongoDB<br/>smart-health-triage<br/>Port 27017")]
    API -->|Priority Scan| SAFE["Independent Emergency<br/>Safety Engine (EN/HI)"]
    API -->|Optional Key / Fallback| LLM["Gemini Entity Extractor<br/>& Assessment"]
    API -->|REST JSON / Multipart| ML["Python FastAPI<br/>ML & OCR Service<br/>Port 8000"]
```

---

## Folder Structure

```text
Smart-Health-Triagle/
├── frontend/                     # React + Vite + Tailwind CSS + Recharts + React Hook Form
│   ├── src/
│   │   ├── api/                  # client.js, authApi.js, triageApi.js, doctorsApi.js, appointmentsApi.js, reportsApi.js, usersApi.js, adminApi.js
│   │   ├── context/              # AuthContext.jsx, ToastContext.jsx
│   │   ├── features/triage/      # Multi-turn hook (live API + dev preview) & triage components
│   │   ├── pages/                # public/*, patient/*, doctor/*, admin/*
│   │   └── tests/                # app, authPages, triageChat, triageEngine, liveApiIntegration, ocrDashboard, geminiChatUi (33 tests)
│   └── Dockerfile
├── backend/                      # Node.js + Express + Mongoose REST API
│   ├── src/
│   │   ├── config/               # db.js, env.js
│   │   ├── controllers/          # auth, users, triage, doctors, appointments, reports, admin
│   │   ├── middleware/           # auth.middleware.js, errorHandler.js, rateLimit.middleware.js, uploadValidation.middleware.js
│   │   ├── models/               # User, RefreshToken, PatientProfile, Specialization, DoctorProfile, DoctorAvailability, TriageSession, ConversationMessage, TriageResult, Appointment, ConsultationNote, MedicalDocument
│   │   ├── routes/               # Express routers mounted at /api/* (including /api/ocr/*)
│   │   ├── seeds/                # seedUsers.js (12 specializations, 8 users, availability, sample records)
│   │   └── services/             # ai/geminiService, ml/mlClient, ocr/ocrReport, safety/safetyEngine, triage/{lexicon,conversationEngine,naturalLanguageFallback,geminiTriageOrchestrator,decisionEngine,specialistMapper}, auth/*, notifications/*
│   ├── tests/                    # auth, health, triage, workflow, ocr, geminiChat (24 tests across 6 suites)
│   └── Dockerfile
├── ml-service/                   # Python + FastAPI ML & OCR microservice
│   ├── app/
│   │   ├── routers/              # health.py, predict.py, ocr.py (/api/ocr/* + /api/v1/*)
│   │   ├── schemas/              # prediction.py
│   │   ├── services/             # model_registry.py
│   │   └── training/             # preprocess.py, eda.py, train_and_evaluate.py, optimize_and_explain.py
│   ├── model_artifacts/          # triage_classifier.joblib + backups/*
│   ├── ocr/                      # preprocessing.py (PyMuPDF + OpenCV), parser.py, analyzer.py, ml_bridge.py, extractor.py
│   ├── tests/                    # test_api.py, test_ocr_pipeline.py
│   └── Dockerfile
├── datasets/                     # README, external MIT manifest, historical raw & processed CSVs
├── reports/                      # Phase 3–7 JSON/MD/CSV reports & matplotlib figures (01..08)
├── docs/                         # ARCHITECTURE_AND_ROADMAP.md, API-documentation.md, TRIAGE_CONVERSATION_ENGINE.md, research-paper.pdf
├── PROJECT_AUDIT.md              # Baseline & final audit tracker
├── FINAL_PROJECT_REPORT.md       # B.Tech completion & viva report
└── docker-compose.yml            # Multi-container stack (mongo, ml-service, backend, frontend)
```

---

## Quick Start (Local Development)

> **Prerequisites:** Node.js `20+`, Python `3.12+`, and local **MongoDB** running on `mongodb://127.0.0.1:27017` (or set `MONGODB_URI` in `backend/.env`).

### 1. Start ML Service (`ml-service/`)
```bash
cd ml-service
.\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```
OpenAPI Swagger UI: **http://127.0.0.1:8000/docs**

### 2. Seed Database & Start Backend (`backend/`)
```bash
cd backend
npm install
npm run seed
npm run dev
```
Health check: **http://localhost:5000/api/health**

### 3. Start Frontend (`frontend/`)
```bash
cd frontend
npm install
npm run dev
```
Open **http://localhost:5173**. Use **Local Seeded Accounts (Real JWT Login)** or enter seeded credentials:
- **Patient:** `patient.demo@gmail.com` / `Patient@123` (also `priya.nair@gmail.com` / `Patient@123`)
- **Doctor (Verified Cardiologist):** `doctor.demo@gmail.com` / `Doctor@123`
- **Doctor (Pending Verification):** `sana.khan@gmail.com` / `Doctor@123`
- **Admin:** `admin.demo@gmail.com` / `Admin@123`

*(Note: Optional `GEMINI_API_KEY` can be added in `backend/.env`; without it, safe deterministic EN/Hindi/Hinglish fallbacks are active. The ML & OCR service runs `PyMuPDF` + `OpenCV` + `EasyOCR` in `ml-service/.venv` as well as in the Linux Docker container.)*

---

## Docker Compose Run

```bash
docker compose up --build
```
- Frontend: `http://localhost:3000`
- Backend API: `http://localhost:5000/api`
- ML & OCR Service: `http://localhost:8000/docs`
- MongoDB: `mongodb://localhost:27017/smart-health-triage`

---

## Automated Tests & Build Verification

```bash
# 1. Python ML & OCR Service (Pytest — 15 tests)
cd ml-service && .\.venv\Scripts\python.exe -m pytest -v

# 2. Node/Express Backend + MongoDB Integration (24 tests across 6 suites)
cd backend && npm test

# 3. React Frontend Tests + Production Build (33 tests across 7 suites)
cd frontend && npm test && npm run build
```

---

## Documentation

- [Final Project & Viva Report](FINAL_PROJECT_REPORT.md)
- [Project Audit & Checkpoints](PROJECT_AUDIT.md)
- [ML Pipeline Evaluation Report](reports/ML_PIPELINE_EVALUATION_REPORT.md)
- [Dataset Comparison Report](reports/DATASET_COMPARISON_REPORT.md)
- [REST API Documentation](docs/API-documentation.md)
- [Triage Conversation Engine Guide](docs/TRIAGE_CONVERSATION_ENGINE.md)
- [Architecture & Roadmap](docs/ARCHITECTURE_AND_ROADMAP.md)
