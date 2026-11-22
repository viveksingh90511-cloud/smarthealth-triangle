# Smart Health Triage — Project Audit & Checkpoint Tracker

> **Last Audited:** 2026-11-22  
> **Project:** Smart Health Triage: A MERN-Based Conversational AI System for Symptom Assessment and Specialist Recommendation  
> **Audit Policy:** Every finding below is directly verified against repository files, live service checks, and automated test runs.

---

## 1. Project Architecture

Smart Health Triage uses a three-tier microservice architecture:

1. **Presentation Tier (`frontend/` — React 18 + Vite 6 + Tailwind CSS v4 + Recharts + React Hook Form):**
   - Port `5173` (Vite dev proxy forwards `/api` -> `http://localhost:5000`).
   - Role-guarded portals for `PATIENT`, `DOCTOR`, and `ADMIN`, plus public authentication pages.
2. **Application & Safety Gateway Tier (`backend/` — Node.js + Express + Mongoose + JWT):**
   - Port `5000`.
   - Connects to MongoDB (`mongodb://127.0.0.1:27017/smart-health-triage`), enforces JWT + Refresh-Token rotation + RBAC, mediates calls to Gemini LLM and Python FastAPI ML/OCR service, and runs the independent Emergency Safety Engine.
3. **ML & OCR Inference Tier (`ml-service/` — Python 3.14 + FastAPI + Scikit-learn + XGBoost + LightGBM + OpenCV + EasyOCR):**
   - Port `8000`.
   - Serves symptom-to-disease predictions, model metadata, evaluation metrics, explainability, and medical report OCR extraction.

---

## 2. Existing Folder Structure (Baseline Audit)

```text
Smart-Health-Triagle/
├── backend/
│   ├── src/
│   │   ├── config/          # db.js, env.js
│   │   ├── controllers/     # auth.controller.js
│   │   ├── middleware/      # auth.middleware.js, errorHandler.js, rateLimit.middleware.js
│   │   ├── models/          # User.model.js, OtpVerification.model.js, RefreshToken.model.js
│   │   ├── routes/          # index.js, auth.routes.js, health.routes.js (other domains are 501 stubs)
│   │   ├── seeds/           # seedUsers.js
│   │   ├── services/        # auth/{otp,token}.service.js, notifications/{email,sms}.service.js, ml/mlClient.service.js
│   │   └── utils/           # validators.js
│   └── tests/               # auth.test.js, health.test.js
├── frontend/
│   ├── src/
│   │   ├── api/             # client.js, authApi.js
│   │   ├── components/      # auth/*, layout/*, ui/*
│   │   ├── context/         # AuthContext.jsx, ToastContext.jsx
│   │   ├── features/triage/ # Phase 1 deterministic EN/Hinglish/Hindi mock engine + UI components
│   │   ├── mocks/           # mockUsers.js, mockDoctors.js, mockTriageData.js, mockAppointments.js
│   │   ├── pages/           # public/*, patient/*, doctor/*, admin/*
│   │   └── tests/           # app.test.jsx, authPages.test.jsx, triageChat.test.jsx, triageEngine.test.js
├── ml-service/
│   ├── app/
│   │   ├── routers/         # health.py, predict.py
│   │   ├── schemas/         # prediction.py
│   │   ├── services/        # model_registry.py
│   │   └── training/        # preprocess.py, eda.py, train_and_evaluate.py
│   ├── data/                # raw/ (primary_246k, historical_benchmark), processed/
│   ├── model_artifacts/     # triage_classifier.joblib (15,152 bytes)
│   ├── ocr/                 # README.md placeholder only
│   └── tests/               # test_api.py
├── reports/                 # Phase 3–7 JSON/MD/CSV reports & PNG figures (01..07)
├── docs/                    # ARCHITECTURE_AND_ROADMAP.md, API-documentation.md, TRIAGE_CONVERSATION_ENGINE.md, research-paper.pdf
├── .env.example
├── docker-compose.yml
└── README.md
```

---

## 3. Baseline Status Inventory (Before Phase 1+ Execution)

### A. Completed Features (Verified Working at Baseline)
- **Authentication & Verification Backend (`backend/`):** Registration (`PATIENT`/`DOCTOR`; `ADMIN` blocked with `403`), Gmail & Mobile E.164 validation, bcrypt password hashing, salted HMAC OTP hashing (`5 min` expiry, `60s` cooldown, max `5` attempts), Email OTP + Mobile OTP verification gates, Login with 5-attempt lockout, JWT access + HttpOnly rotating refresh tokens with reuse-family revocation, Forgot/Reset Password invalidating `tokenVersion`, `/api/auth/me`, RBAC role guards (`11/11` backend tests passing).
- **Frontend UI & Auth Pages (`frontend/`):** Complete React + Tailwind UI across Public, Patient, Doctor, and Admin portals; working auth pages connected to `/api/auth/*`; local deterministic Phase 1 triage chat state machine (`28/28` Vitest tests passing).
- **ML Pipeline Phases 1–7 (`ml-service/app/training/` & `reports/`):**
  - Historical 4,920-row dataset audited (`93.82%` duplicate rows -> `304` unique; `97.62%` test leakage).
  - Primary 246,945-row MIT-licensed `Disease-Symptom-Extensive-Clean` downloaded, cleaned, deduplicated (`189,647` unique rows), and curated into a `56,762`-row leak-free cohort (`60` diseases $\times$ `179` canonical symptoms across `12` medical specializations; `StratifiedGroupKFold` `40,544` train / `8,109` val / `8,109` test).
  - All 9 ML classifiers + Dummy baseline trained & benchmarked; `BernoulliNB(alpha=0.1)` selected as champion (`0.9142` Test Accuracy, `0.9180` Balanced Acc, `0.9155` Macro-F1, `0.9910` Top-3 Acc, `0.0075` Test ECE, `98.03%` Specialist Top-1 Accuracy) and exported to `ml-service/model_artifacts/triage_classifier.joblib`.

### B. Incomplete Features (Identified at Baseline)
- **ML Service (`ml-service/`):** Missing `GET /model-info`, `GET /metrics`, `POST /explain`, `POST /ocr/extract`; missing backup model checkpoints (`model_artifacts/backups/`); missing permutation importance & OOD log-likelihood scoring; missing top-level `datasets/` structure; `ocr/` is only a README placeholder.
- **Backend Models & APIs (`backend/`):** Missing 8 of 11 Mongoose models (`PatientProfile`, `Specialization`, `DoctorProfile`, `DoctorAvailability`, `TriageSession`, `ConversationMessage`, `TriageResult`, `MedicalDocument`, `Appointment`, `ConsultationNote`). Routes `/api/users`, `/api/triage`, `/api/doctors`, `/api/appointments`, `/api/reports`, `/api/admin` all return `501 Not Implemented`.
- **Backend AI / Safety / Decision Engines:** Missing `services/ai/gemini.service.js`, `services/safety/safetyEngine.service.js`, `services/triage/*`, `services/ocr/*`, and `predictSymptoms` in `mlClient.service.js`.
- **Seed Script (`backend/src/seeds/seedUsers.js`):** Seeds only 3 bare `User` records (no specializations, doctor profiles, availability schedules, triage sessions, appointments, or medical documents).
- **Deployment Config:** `docker-compose.yml` has no MongoDB service, passes `JWT_SECRET` instead of `JWT_ACCESS_SECRET` + `JWT_REFRESH_SECRET`, and `ml-service/Dockerfile` does not copy `model_artifacts/` or `reports/`.

### C. Broken Features & Bugs Identified at Baseline
1. **Python `.venv` WDAC DLL Block (`ml-service`):** Running `.\ml-service\.venv\Scripts\python.exe -m pytest -v` fails during collection with `ImportError: DLL load failed while importing _pydantic_core: An Application Control policy has blocked this file` (`pydantic_core 2.50.5`), blocking FastAPI startup & tests in `.venv`. (System `C:\Python314` has reputation-trusted `pydantic_core 2.46.4`, `fastapi 0.136.1`, `cv2`, `pypdf`, `python-multipart`).
2. **Missing `axios` in `frontend/package.json`:** `frontend/src/api/client.js` imports `axios`, which exists only as an extraneous package in `node_modules` and is omitted from `frontend/package.json`.
3. **Stale Bytecode:** Orphaned `ml-service/app/models/__pycache__/triage_classifier.cpython-314.pyc` existed without its `.py` source (removed during Phase 0 cleanup).
4. **Hardcoded Mock Sidebar Link:** `DashboardLayout.jsx` links Doctors to `/doctor/patients/tri-101` instead of `/doctor/patients`.
5. **Untested/Placeholder ENV:** No `.env` files exist yet (`.env.example` exists at root, `backend/`, `frontend/`, `ml-service/`).

### D. Mock Features (Identified at Baseline)
- Patient Dashboard, New Triage, Triage Chat (`mockTriageEngine.js`), Triage Results, Doctors List, Doctor Profile, Appointment Booking, My Appointments, Medical Reports, Patient Profile, Settings, Doctor Dashboard, Patient Summary, Availability, Consultation Notes, Doctor Profile Settings, Admin Dashboard, User Management, Doctor Verification, Appointment Management, and Specialization Management all read from `frontend/src/mocks/*.js` or local React state.

### E. Existing Datasets & ML Models
- `ml-service/data/raw/historical_benchmark/training_data.csv` (`4,920 × 134`, `1,375,335 bytes`) & `test_data.csv` (`42 × 133`, `13,738 bytes`)
- `ml-service/data/raw/primary_246k/Final_Augmented_dataset_Diseases_and_Symptoms.csv` (`246,945 × 378`, `190,786,867 bytes`, MIT License)
- `ml-service/data/processed/{train_60,val_60,test_60}.csv` (`56,762` unique records, `60` diseases, `179` symptoms) + `canonical_symptom_mapping.json` + `historical_deduplicated_304.csv`
- `ml-service/model_artifacts/triage_classifier.joblib` (`15,152 bytes`, `BernoulliNB_alpha0.1`)

### F. Security Audit Notes (Baseline)
- **Strengths:** Bcrypt hashing, salted HMAC OTPs, HttpOnly refresh cookie with replay-family revocation, rate limiters, Helmet, CORS origin whitelist, `ADMIN` public registration blocked (`403`), production guard refusing simulated Email/SMS OTP delivery.
- **Gaps to fix:** `docker-compose.yml` mismatched JWT env var names (`JWT_SECRET` vs `JWT_ACCESS_SECRET`/`JWT_REFRESH_SECRET`); need secure file-upload MIME/size/UUID storage (`multer`) for Phase 12 OCR; need strict ownership checks across triage sessions, appointments, notes, and medical documents.

### G. Current Run Instructions (Baseline)
- MongoDB running locally on `127.0.0.1:27017`.
- Frontend: `cd frontend && npm run dev` (`http://localhost:5173`) — tests: `npm test` (`28 passed`).
- Backend: `cd backend && npm run dev` (`http://localhost:5000`) — tests: `npm test` (`11 passed`).
- ML Service: broken in `.venv` until Phase 1 WDAC fix (`pydantic_core` inheritance).

---

## 4. Phase Execution Checkpoints

- [x] **PHASE 0:** Full project inspection, cleanup of stale `.pyc`, `PROJECT_AUDIT.md` created, `.gitignore` updated, Git baseline commit.
- [x] **PHASE 1–3:** Fixed `.venv` WDAC `pydantic_core` block (`include-system-site-packages = true`), populated `datasets/`, generated 5 backup models + permutation importance + OOD thresholds (`optimize_and_explain.py`), updated `reports/ML_PIPELINE_EVALUATION_REPORT.md`, upgraded FastAPI ML + OpenCV/`pypdf`/EasyOCR endpoints (`GET /health`, `/model-info`, `/metrics`, `POST /predict`, `/explain`, `/ocr/extract`), verified `pytest` (`8/8`).
- [x] **PHASE 4–8:** Implemented all 11 Mongoose models (`User`, `OtpVerification`, `RefreshToken`, `PatientProfile`, `Specialization`, `DoctorProfile`, `DoctorAvailability`, `TriageSession`, `ConversationMessage`, `TriageResult`, `Appointment`, `ConsultationNote`, `MedicalDocument` — 13 schemas total including auth tokens), `mlClient.service.js`, `gemini.service.js`, `safetyEngine.service.js`, `conversationEngine.service.js`, `decisionEngine.service.js`, `specialistMapper.service.js`, controllers/routes for users/triage/doctors/appointments/reports/admin, idempotent MongoDB seeding (`npm run seed`), verified `backend` `npm test` (`19/19`).
- [x] **PHASE 9–13:** Added `axios` to `frontend/package.json`, created `frontend/src/api/*`, fixed Doctor nav link (`/doctor/patients`), wired all Patient, Doctor, and Admin React pages to live backend APIs when `!isPreviewMode` (while keeping dev-only `isPreviewMode` compatibility), added `liveApiIntegration.test.jsx`, verified `frontend` `npm test` (`31/31`) and `vite build`.
- [x] **PHASE 14:** Fixed `ml-service/Dockerfile` and `docker-compose.yml` (`mongo:7`, `MONGODB_URI`, `JWT_ACCESS_SECRET` / `JWT_REFRESH_SECRET`), ran live 3-service E2E smoke test (`8/8`), updated `README.md` / `docs/API-documentation.md`, wrote `FINAL_PROJECT_REPORT.md`, re-ran all test suites.

---

## 5. Final Completion Summary & Environment Constraints

- **All 5 Baseline Bugs Fixed:**
  1. `ml-service/.venv` WDAC DLL block resolved by inheriting trusted system `pydantic_core` (`2.46.4`) + `fastapi` (`0.136.1`).
  2. `axios` (`^1.7.9`) declared explicitly in `frontend/package.json`.
  3. Orphaned `ml-service/app/models/__pycache__/triage_classifier.cpython-314.pyc` removed.
  4. `DashboardLayout.jsx` Doctor navigation fixed from `/doctor/patients/tri-101` -> `/doctor/patients`.
  5. `docker-compose.yml` updated with `mongo:7`, `MONGODB_URI`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, and `ml-service/Dockerfile` updated to copy `triage_classifier.joblib` and install `libgl1`/`libglib2.0-0`.
- **Honest Local Windows Environment Constraints:**
  - **Image OCR (`easyocr` / `torchvision`):** `torchvision\image.pyd` and `_C.pyd` are blocked by Windows Application Control (`[WinError 4551]`) on this host, so `ml-service` cleanly sets `ocr_ready: false` locally while `pypdf` digital PDF extraction + OpenCV preprocessing work locally and `easyocr` works in Linux/Docker containers.
  - **External API Credentials:** When `GEMINI_API_KEY`, Gmail SMTP (`EMAIL_USER`/`EMAIL_APP_PASSWORD`), and SMS (`MSG91`/`TWILIO`) keys are omitted in `.env`, the backend automatically uses deterministic EN/Hindi/Hinglish fallbacks and development OTP previews (while strictly failing closed in `NODE_ENV=production`).
