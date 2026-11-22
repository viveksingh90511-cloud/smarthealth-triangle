# Smart Health Triage — REST API Documentation

**API Version:** `v1`  
**Current Implementation Status:** **Phase 1** (Health checks active; Phase 2–9 domain endpoints return `501 Not Implemented` on Backend and `503 Service Unavailable` on ML `/predict` until their respective phases are completed).

---

## Base URLs

| Service | Local Dev URL | Purpose |
| :--- | :--- | :--- |
| **Backend API (`Express`)** | `http://localhost:5000/api` | Auth, Triage Orchestration, Safety Engine, Doctors, Appointments, Admin |
| **ML & OCR Service (`FastAPI`)** | `http://localhost:8000/api/v1` | Symptom Vectorization, ML Prediction, EasyOCR Extraction (internal only; Swagger UI at `/docs`) |

> **Security Rule:** The React frontend must **never** call the Gemini API or ML service directly using secret credentials. All client calls pass through `backend/`.

---

## Authentication & Role Legend

- **Public**: No token required.
- **Auth Required**: Header `Authorization: Bearer <JWT>` required (Phase 2+).
- **Roles**: `PATIENT`, `DOCTOR`, `ADMIN` (enforced via backend RBAC middleware).

---

## 1. System & Health Module

### `GET /api/health` *(Phase 1 — Implemented)*
- **Auth / Role**: Public
- **Description**: Verifies Express API liveness and checks connectivity to MongoDB and the FastAPI ML service.
- **Response (`200 OK`)**:
```json
{
  "status": "ok",
  "service": "smart-health-triage-backend",
  "phase": 1,
  "timestamp": "2026-11-21T18:00:00.000Z",
  "dependencies": {
    "database": { "status": "not_configured_phase_1" },
    "ml_service": { "status": "healthy", "url": "http://localhost:8000", "model_loaded": false }
  }
}
```

---

## 2. Authentication & Verification Module *(Implemented — MongoDB + JWT + Email/SMS OTP)*

| Method | Endpoint | Auth / Role | Validation & Behavior |
| :---: | :--- | :--- | :--- |
| `POST` | `/api/auth/register` | Public (Rate-limited) | Validates `name`, `email`, E.164 `phone` (`+...`), strong `password`, `confirmPassword`, `acceptTerms: true`, `role` (`PATIENT`/`DOCTOR` only; `ADMIN` returns `403`). Rejects duplicate email & duplicate verified phone (`409`). Stores bcrypt hash & hashed 6-digit email OTP (`201`). |
| `POST` | `/api/auth/send-email-otp` | Public (Rate-limited + 60s cooldown) | Re-issues a single-use 6-digit email verification OTP (`5 min` expiry), invalidating prior unused codes (`200`). |
| `POST` | `/api/auth/verify-email-otp` | Public (Rate-limited, max 5 attempts) | Verifies `{ email, otp }` using constant-time HMAC hash check. Sets `emailVerified: true` (`200`). Account stays `PENDING_VERIFICATION` until phone is also verified. |
| `POST` | `/api/auth/send-phone-otp` | Public (Rate-limited + 60s cooldown) | Requires `emailVerified: true` (`403` otherwise). Dispatches 6-digit SMS OTP via configured MSG91 or Twilio provider (`503` in production if unconfigured; clearly labelled dev mode in development). |
| `POST` | `/api/auth/verify-phone-otp` | Public (Rate-limited, max 5 attempts) | Verifies `{ email, otp }`, sets `phoneVerified: true` and `accountStatus: "ACTIVE"` (`200`). Enforces unique verified phone (`409`). |
| `POST` | `/api/auth/login` | Public (Rate-limited + 5-fail lockout) | Compares bcrypt hash, requires `emailVerified && phoneVerified && ACTIVE` (`403` with `EMAIL_NOT_VERIFIED` or `PHONE_NOT_VERIFIED` otherwise). Returns JWT `accessToken` + sets HttpOnly `sht_refresh_token` cookie (`7d` or `30d` when `rememberMe: true`). |
| `POST` | `/api/auth/refresh` | HttpOnly Refresh Cookie | Rotates refresh token in MongoDB and issues a new `accessToken`. Detects replay of revoked refresh tokens and revokes the entire token family (`401`). |
| `POST` | `/api/auth/logout` | HttpOnly Refresh Cookie | Revokes current refresh token in MongoDB and clears cookie (`200`). |
| `POST` | `/api/auth/forgot-password` | Public (Rate-limited) | Always returns a generic `200` message (never reveals whether email is registered). Sends 6-digit `PASSWORD_RESET` OTP if account exists. |
| `POST` | `/api/auth/verify-reset-otp` | Public (Rate-limited, max 5 attempts) | Verifies single-use reset OTP and issues a short-lived `resetToken` (`200`). |
| `POST` | `/api/auth/reset-password` | Public (`resetToken` required) | Consumes `resetToken`, hashes `newPassword` via bcrypt, increments `tokenVersion`, revokes all user refresh tokens, and clears cookie (`200`). |
| `GET` | `/api/auth/me` | Bearer Access JWT (Any active role) | Returns sanitized authenticated user profile (never exposes password/OTP hashes). |
| `GET` | `/api/auth/roles/:role` | Bearer Access JWT + RBAC (`patient` / `doctor` / `admin`) | Verifies role-based access control enforcement (`200` for matching role, `403` otherwise). |

---

## 3. Multi-Turn Triage & Safety Module *(Phases 3, 4 & 6 — Planned)*

| Method | Endpoint | Auth / Role | Description |
| :---: | :--- | :--- | :--- |
| `POST` | `/api/triage/sessions` | `PATIENT` | Start a new multi-turn triage session with chief complaint & preferred language (`en` / `hi-en`). |
| `POST` | `/api/triage/sessions/:id/messages` | `PATIENT` (Owner) | Submit patient reply; runs Emergency Safety Engine -> LLM extraction -> next targeted question or final decision. |
| `GET` | `/api/triage/sessions` | `PATIENT` (Owner) | List patient's past triage sessions. |
| `GET` | `/api/triage/sessions/:id` | `PATIENT` (Owner) / Authorized `DOCTOR` | Fetch full transcript, structured symptom record, triage result, and structured Doctor Summary. |

**Urgency Enum**: `SELF_CARE` | `ROUTINE` | `URGENT` | `EMERGENCY`

---

## 4. Doctors & Appointments Module *(Phases 7 & 8 — Planned)*

| Method | Endpoint | Auth / Role | Description |
| :---: | :--- | :--- | :--- |
| `GET` | `/api/doctors` | Public / Auth | Search verified doctors by `?specialization=`, `?search=`, `?language=`. |
| `GET` | `/api/doctors/:id` | Public / Auth | Retrieve verified doctor profile and published weekly availability. |
| `PUT` | `/api/doctors/me/availability` | `DOCTOR` | Update weekly schedule slots and blocked dates. |
| `GET` | `/api/doctors/:id/slots?date=YYYY-MM-DD` | Auth | Compute available non-conflicting slots for a date. |
| `POST` | `/api/appointments` | `PATIENT` | Book a conflict-checked appointment slot (optionally attach `triageSessionId`). |
| `GET` | `/api/appointments` | `PATIENT` / `DOCTOR` / `ADMIN` | Scoped appointment list based on caller role. |
| `PATCH` | `/api/appointments/:id/reschedule` | `PATIENT` (Owner) | Reschedule appointment according to policy rules. |
| `PATCH` | `/api/appointments/:id/cancel` | `PATIENT` / `DOCTOR` / `ADMIN` | Cancel appointment and release slot. |
| `PATCH` | `/api/appointments/:id/status` | `DOCTOR` (Assigned) | Update clinical status (`CONFIRMED`, `COMPLETED`, `NO_SHOW`). |
| `POST` | `/api/appointments/:id/notes` | `DOCTOR` (Assigned) | Save consultation notes & AI summary verification status. |

---

## 5. Medical Reports & OCR Module *(Phase 9 — Planned)*

| Method | Endpoint | Auth / Role | Description |
| :---: | :--- | :--- | :--- |
| `POST` | `/api/reports/upload` | `PATIENT` | Multipart file upload (PDF/PNG/JPG, size-limited); invokes EasyOCR pipeline. |
| `PATCH` | `/api/reports/:id/verify` | `PATIENT` (Owner) | Save patient-verified/edited OCR text (OCR is never auto-trusted as confirmed clinical data). |
| `GET` | `/api/reports` | `PATIENT` (Owner) / Authorized `DOCTOR` | List authorized medical documents. |

---

## 6. Admin Management Module *(Phases 2, 7 & 10 — Planned)*

| Method | Endpoint | Auth / Role | Description |
| :---: | :--- | :--- | :--- |
| `GET` | `/api/admin/stats` | `ADMIN` | Platform counts, urgency breakdown, appointment metrics. |
| `GET` | `/api/admin/users` | `ADMIN` | Search & paginate registered users. |
| `PATCH` | `/api/admin/doctors/:id/verify` | `ADMIN` | Approve or reject pending doctor verification profiles. |
| `CRUD` | `/api/admin/specializations` | `ADMIN` | Manage medical specializations and prototype symptom mappings. |

---

## 7. Python ML & OCR Microservice (`http://localhost:8000/api/v1`)

### `GET /api/v1/health` *(Phase 1 — Implemented)*
Returns service readiness, model training status (`model_loaded: false` in Phase 1), and OCR readiness.

### `POST /api/v1/predict` *(Phase 1 Contract Stub -> Live in Phase 5)*
- **Request Body**: `{ "symptoms": ["chest_pain", "breathlessness"], "top_k": 3 }`
- **Phase 1 Response (`503 Service Unavailable`)**: Explicitly indicates that no dataset-trained model artifact is loaded yet (scheduled for Phase 5).
- **Phase 5 Response (`200 OK`)**: Ranked predicted conditions, model version/algorithm metadata, raw classifier scores (explicitly labelled as uncalibrated prototype scores), and documented dataset limitations.

### `POST /api/v1/ocr/extract` *(Phase 9 — Planned)*
Accepts preprocessed medical document image/file from Backend only and returns raw EasyOCR text segments + confidence scores for patient verification.

---

## 8. Standard Error Format

```json
{
  "error": "Human-readable error summary",
  "code": "VALIDATION_ERROR | UNAUTHORIZED | FORBIDDEN | NOT_FOUND | NOT_IMPLEMENTED | CONFLICT",
  "details": []
}
```
