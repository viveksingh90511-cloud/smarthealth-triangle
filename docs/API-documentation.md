# Smart Health Triage — REST API Documentation

**API Version:** `v1`  
**Implementation Status:** **Completed & Verified (Phases 1–14)** across Node/Express (`http://localhost:5000/api`) and Python FastAPI (`http://localhost:8000`).

---

## Base URLs

| Service | Local URL | Purpose |
| :--- | :--- | :--- |
| **Backend API (`Express`)** | `http://localhost:5000/api` | Auth, RBAC, Safety Engine, Multi-Turn Triage, Triage Decision Engine, Doctors, Conflict-Locked Appointments, OCR Persistence, Admin |
| **ML & OCR Service (`FastAPI`)** | `http://localhost:8000` (and `/api/v1/*`) | Symptom Canonicalization, Calibrated `BernoulliNB_alpha0.1` Top-K Predictions, Uncertainty/OOD Scoring, Explainability, OpenCV + `pypdf`/EasyOCR Extraction |

> **Security Rule:** The React frontend communicates exclusively with `backend/` (`VITE_API_BASE_URL` or `/api` proxy). MongoDB credentials, JWT secrets, and `GEMINI_API_KEY` remain server-side only.

---

## 1. System & Health Module

### `GET /api/health`
- **Auth / Role:** Public
- **Response (`200 OK`):** Reports Express status, live MongoDB connection state (`dependencies.database.status`), and live FastAPI ML/OCR readiness (`dependencies.ml_service.model_loaded`, `model_version`, `ocr_ready`, `ocr_engine`).

---

## 2. Authentication & Account Verification (`/api/auth/*`)

| Method | Endpoint | Auth / Role | Validation & Behavior |
| :---: | :--- | :--- | :--- |
| `POST` | `/api/auth/register` | Public (Rate-limited) | Validates `name`, Gmail, E.164 `phone`, strong `password`, `acceptTerms: true`, `role` (`PATIENT`/`DOCTOR`; `ADMIN` -> `403`). Auto-creates `PatientProfile` or `PENDING` `DoctorProfile`. Stores bcrypt hash & HMAC OTP (`201`). |
| `POST` | `/api/auth/send-email-otp` | Public (`60s` cooldown) | Issues fresh 6-digit single-use Email OTP (`5 min` TTL). |
| `POST` | `/api/auth/verify-email-otp` | Public (Max `5` attempts) | Verifies `{ email, otp }`, sets `emailVerified: true`. |
| `POST` | `/api/auth/send-phone-otp` | Public (`60s` cooldown) | Requires `emailVerified: true`; sends 6-digit SMS OTP (`503` in production if SMS credentials missing). |
| `POST` | `/api/auth/verify-phone-otp` | Public (Max `5` attempts) | Verifies `{ email, otp }`, sets `phoneVerified: true` & `accountStatus: "ACTIVE"`. |
| `POST` | `/api/auth/login` | Public (5-fail lockout) | Requires verified email + phone & active status (`403` otherwise). Returns JWT `accessToken` + HttpOnly `sht_refresh_token` cookie (`7d` or `30d`). |
| `POST` | `/api/auth/refresh` | HttpOnly Cookie | Rotates refresh token; replay detection revokes entire token family (`401`). |
| `POST` | `/api/auth/logout` | HttpOnly Cookie | Revokes refresh token and clears cookie (`200`). |
| `POST` | `/api/auth/forgot-password` | Public (Rate-limited) | Generic `200` response; issues password-reset OTP if account exists. |
| `POST` | `/api/auth/verify-reset-otp` | Public | Verifies reset OTP and returns short-lived `resetToken`. |
| `POST` | `/api/auth/reset-password` | Public (`resetToken`) | Updates bcrypt password, increments `tokenVersion`, revokes refresh tokens. |
| `GET` | `/api/auth/me` | Bearer JWT | Returns sanitized user record (`200`). |
| `GET` | `/api/auth/roles/:role` | Bearer JWT + RBAC | Verifies role enforcement (`200` / `403`). |

---

## 3. Patient Profile & Preferences (`/api/users/*`)

| Method | Endpoint | Auth / Role | Description |
| :---: | :--- | :--- | :--- |
| `GET` | `/api/users/me/profile` | Bearer JWT | Returns user and `PatientProfile` (auto-initializing for `PATIENT` if absent). |
| `PUT` | `/api/users/me/profile` | Bearer JWT | Updates demographics (`age`, `gender`, `bloodGroup`, `city`), `allergies`, `chronicConditions`, and `emergencyContact`. |
| `PUT` | `/api/users/me/settings` | Bearer JWT | Updates `preferredLanguage` (`en` / `hi-en`), `emailAlerts`, and `shareSummaryWithDoctors`. |

---

## 4. Multi-Turn Triage, Gemini Conversational AI, Safety & ML Module (`/api/triage/*`)

| Method | Endpoint | Auth / Role | Description |
| :---: | :--- | :--- | :--- |
| `POST` | `/api/triage/chat` | `PATIENT` (Rate-limited) | Primary Gemini (`@google/genai`) + Multilingual Fallback conversational triage endpoint. Runs Independent Emergency Safety Engine first, interprets natural English/Hindi/Hinglish/typos with structured JSON schema validation, retains persistent `session.memory`, invokes FastAPI `/predict` ONLY when validated canonical symptoms & context are sufficient, and generates patient-friendly explanations (`200`). |
| `GET` | `/api/triage/history` | `PATIENT` | Lists the authenticated user's conversation history with symptom tags, detected language, urgency, specialist suggestion, and last message preview (`200`). |
| `DELETE` | `/api/triage/history/:conversationId` | `PATIENT` (Owner) | Clears a conversation, its messages, and its linked result (`200`, `403` for non-owners). |
| `POST` | `/api/triage/sessions` | `PATIENT` | Creates `TriageSession` with `{ language, chiefComplaint? }`. Runs Safety Engine + optional Gemini extractor + state transition (`201`). |
| `POST` | `/api/triage/sessions/:id/messages` | `PATIENT` (Owner) | Runs Independent Emergency Safety Engine first; rejects non-answers like `"Hello"` in `EMERGENCY_SCREENING`; collects duration, severity, associated symptoms, history & meds; invokes FastAPI `/predict` and Decision Engine upon completion or escalation (`200`). |
| `POST` | `/api/triage/sessions/:id/complete` | `PATIENT` (Owner) | Finalizes active session and persists `TriageResult` (`200`). |
| `GET` | `/api/triage/sessions` | `PATIENT` | Lists the patient's triage sessions with populated `resultId`. |
| `GET` | `/api/triage/sessions/:id` | `PATIENT` (Owner) / Assigned `DOCTOR` / `ADMIN` | Returns full transcript, structured intake state, `TriageResult`, and patient `MedicalDocument` records. |
| `GET` | `/api/triage/results/:id` | `PATIENT` (Owner) / Assigned `DOCTOR` / `ADMIN` | Fetches `TriageResult` by `resultId` OR `sessionId` (`finalUrgency`, `recommendedSpecialization`, `possibleConditions`, `mlPredictions`, `emergencyRules`, `llmAssessment`, `aiSummary`). |
| `PATCH` | `/api/triage/results/:id/verify-summary` | `DOCTOR` (Assigned) | Saves `doctorVerified` flag and optional `clinicianEditedSummary` (`200`). |
| `GET` | `/api/triage/ml/info` | Bearer JWT | Proxies FastAPI `/model-info` metadata. |
| `GET` | `/api/triage/ml/metrics` | Bearer JWT | Proxies FastAPI `/metrics` evaluation metrics. |

---

## 5. Doctors & Conflict-Locked Appointments (`/api/doctors/*`, `/api/appointments/*`)

| Method | Endpoint | Auth / Role | Description |
| :---: | :--- | :--- | :--- |
| `GET` | `/api/doctors/specializations` | Public | Lists active specializations with verified doctor counts. |
| `GET` | `/api/doctors` | Public | Searches **VERIFIED** active doctors by `?specialization=`, `?search=`, `?language=`, `?city=`. Never returns `PENDING` or `REJECTED` doctors. |
| `GET` | `/api/doctors/:id` | Public | Retrieves doctor profile and published weekly schedule. |
| `GET` | `/api/doctors/:id/slots?date=YYYY-MM-DD` | Bearer JWT | Returns per-slot availability (`available`, `reason: "BOOKED" \| "PAST" \| null`) and blocked-date check. |
| `GET` | `/api/doctors/me/profile` | `DOCTOR` | Fetches authenticated doctor's profile. |
| `PUT` | `/api/doctors/me/profile` | `DOCTOR` | Updates specialization, qualification, registration number, hospital, city, consultation fee, bio, languages. |
| `GET` | `/api/doctors/me/availability` | `DOCTOR` | Fetches or initializes `DoctorAvailability` (`weeklySchedule`, `blockedDates`). |
| `PUT` | `/api/doctors/me/availability` | `DOCTOR` | Persists weekly clinic schedule and blocked dates. |
| `POST` | `/api/appointments` | `PATIENT` | Books conflict-checked slot (`400` on past/unavailable slots, `409` on duplicate doctor or patient time overlap via MongoDB partial unique index + query check). |
| `GET` | `/api/appointments` | Bearer JWT | Role-scoped appointments list (`?status=`). |
| `GET` | `/api/appointments/dashboard-summary` | Bearer JWT | Role-specific summary metrics, charts, and queues for Patient / Doctor dashboards. |
| `PATCH` | `/api/appointments/:id/reschedule` | `PATIENT` (Owner) | Validates new future slot availability and reschedules (`409` on conflict). |
| `PATCH` | `/api/appointments/:id/cancel` | `PATIENT` / `DOCTOR` / `ADMIN` | Cancels appointment and releases unique active slot lock. |
| `PATCH` | `/api/appointments/:id/status` | Assigned `DOCTOR` / `ADMIN` | Updates appointment status (`CONFIRMED`, `COMPLETED`, `NO_SHOW`, `CANCELLED`). |
| `GET` | `/api/appointments/notes` | `PATIENT` / `DOCTOR` | Lists role-scoped consultation notes. |
| `POST` | `/api/appointments/:id/notes` | Assigned `DOCTOR` | Records clinical findings & follow-up plan; can simultaneously mark linked `TriageResult.aiSummary.doctorVerified = true` (`201`). |

---

## 6. Advanced OCR & Verified Medical Reports (`/api/ocr/*` & `/api/reports/*`)

### `/api/ocr/*` Endpoints (Primary Workflow)

| Method | Endpoint | Auth / Role | Description |
| :---: | :--- | :--- | :--- |
| `POST` | `/api/ocr/upload` | `PATIENT` | Validates MIME, extension, magic bytes (`%PDF-`, PNG, JPG), and `<= 5 MB` limit; proxies to FastAPI `/api/ocr/upload` (PyMuPDF + OpenCV deskew/denoise/CLAHE/blur-check + EasyOCR); persists `MedicalDocument` (`PENDING_VERIFICATION`) with `extractedTests` (never inventing missing reference ranges) (`201`). Rejects disguised/corrupted documents (`400`). |
| `POST` | `/api/ocr/analyze` | `PATIENT` / Assigned `DOCTOR` | Evaluates parameters strictly against printed/verified reference ranges (`NORMAL`, `HIGH`, `LOW`, `NEEDS_REFERENCE_RANGE`, `UNREADABLE`) with plain-language explanations. Blocks unverified OCR values (`isVerified: false`) from entering ML feature integration (`200`). |
| `POST` | `/api/ocr/confirm` | `PATIENT` (Owner) | Saves patient-corrected values, verified text, and audit diff (`userCorrections`), promotes status to `VERIFIED_BY_PATIENT` / `VERIFIED_AND_ANALYZED`, runs verified analysis and normalized ML feature extraction (optionally combining patient symptoms for `BernoulliNB_alpha0.1` while keeping OCR vs ML confidence strictly separate) (`200`). |
| `GET` | `/api/ocr/history` | `PATIENT` / Assigned `DOCTOR` | Returns report history strictly scoped to the authenticated user (or authorized doctor via `?patientId=`) (`200`). |
| `GET` | `/api/ocr/report/:reportId` | `PATIENT` (Owner) / Assigned `DOCTOR` | Retrieves a single report by ID; returns `403 FORBIDDEN` for any unauthorized user (`200`). |
| `GET` | `/api/ocr/report/:reportId/file` | `PATIENT` (Owner) / Assigned `DOCTOR` | Streams the securely stored PDF/PNG/JPG with `X-Content-Type-Options: nosniff` (`200`). |
| `DELETE` | `/api/ocr/report/:reportId` | `PATIENT` (Owner) | Deletes document record and uploaded file from disk (`200`). |

### Legacy Alias Routes (`/api/reports/*`)

| Method | Endpoint | Auth / Role | Description |
| :---: | :--- | :--- | :--- |
| `POST` | `/api/reports/upload` | `PATIENT` | Shares upload + magic-byte validation + PyMuPDF/OpenCV/EasyOCR pipeline (`201`). |
| `GET` | `/api/reports` | `PATIENT` / Assigned `DOCTOR` | Lists uploaded medical documents (`200`). |
| `PATCH` | `/api/reports/:id/verify` | `PATIENT` (Owner) | Saves verified text/fields and triggers verified analysis (`200`). |
| `DELETE` | `/api/reports/:id` | `PATIENT` (Owner) | Deletes document record and uploaded file (`200`). |

---

## 7. Admin Management (`/api/admin/*` — `ADMIN` Role Required)

| Method | Endpoint | Description |
| :---: | :--- | :--- |
| `GET` | `/api/admin/stats` | Live counts (`usersCount`, `pendingDoctorsCount`, `verifiedDoctorsCount`, `specializationsCount`, `totalSessions`, `emergencyEscalations`, `appointmentsCount`), urgency pie distribution, and 7-day volume series. |
| `GET` | `/api/admin/users` | Lists users filtered by `?search=` and `?role=`. |
| `PATCH` | `/api/admin/users/:id/status` | Sets `accountStatus` (`ACTIVE` / `SUSPENDED`; blocks self-suspension). |
| `GET` | `/api/admin/doctors` | Lists all `DoctorProfile` documents (`PENDING`, `VERIFIED`, `REJECTED`). |
| `PATCH` | `/api/admin/doctors/:id/verify` | Approves or rejects a doctor profile (`VERIFIED` / `REJECTED` / `PENDING`). |
| `GET` | `/api/admin/appointments` | Audits all appointments across the platform (`?status=`). |
| `GET` | `/api/admin/specializations` | Lists all specializations with doctor counts. |
| `POST` | `/api/admin/specializations` | Creates a new medical specialization (`201`). |
| `DELETE` | `/api/admin/specializations/:id` | Removes an unused specialization (`409` if doctors are assigned). |

---

## 8. Python FastAPI ML & OCR Microservice (`http://localhost:8000`)

*(All routes accept both root `/path` and `/api/v1/path`)*

| Method | Endpoint | Description |
| :---: | :--- | :--- |
| `GET` | `/health` | Returns `model_loaded`, `model_name`, `model_version`, `ocr_ready`, `ocr_engine`, `phase_status`. |
| `GET` | `/model-info` | Returns champion model details, 60 classes, 179 canonical symptoms, specialization mapping, and limitations. |
| `GET` | `/metrics` | Returns test/val accuracy, macro-F1, ECE, log-loss, specialist accuracy, and comparative benchmark results. |
| `POST` | `/predict` | Accepts `{ "symptoms": [...], "top_k": 5 }`; returns calibrated probabilities, Shannon entropy uncertainty tier, top local log-odds contributing features, `insufficient_information` / `ood_detected` flags, and specialist/alternative recommendations (`200`, or `503` if model unloaded). |
| `POST` | `/explain` | Returns per-class local log-odds symptom attributions, global permutation feature importance top items, and OOD joint log-likelihood score (`200`). |
| `POST` | `/ocr/extract` | Accepts multipart `file` (`PDF`/`PNG`/`JPG`, `<= 5 MB`), validates magic bytes, runs PyMuPDF digital extraction + scanned-page rasterization + OpenCV preprocessing (quality/blur check, resize, grayscale, deskew, denoise, CLAHE, adaptive thresholding) + EasyOCR, parses CBC/LFT/KFT/Lipid/Thyroid/Glucose/Vitamin parameters without inventing missing reference ranges, and returns preliminary non-diagnostic analysis (alias `/api/ocr/upload`, `/api/v1/ocr/extract`). |
| `POST` | `/api/ocr/analyze` | Compares tests strictly against printed reference ranges, returns plain-language non-diagnostic explanations, and enforces the verification gate (`is_verified` must be `true` before ML feature normalization runs). |
| `POST` | `/api/ocr/confirm` | Accepts verified/corrected parameters and optional symptoms, returns analyzed test classifications, standardized numerical ML features (without fabricating missing symptoms), and strictly separated OCR vs ML confidence summaries. |

---

## 9. Standard JSON Error Contract

```json
{
  "error": "Human-readable error summary",
  "code": "VALIDATION_ERROR | UNAUTHORIZED | FORBIDDEN | NOT_FOUND | SLOT_CONFLICT | CONFLICT | FILE_TOO_LARGE",
  "details": []
}
```
