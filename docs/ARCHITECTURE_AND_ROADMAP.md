# Smart Health Triage — Architecture & 10-Phase Implementation Roadmap

## 1. System Architecture

Smart Health Triage follows a **three-service, security-first MERN + AI/ML architecture**:

```mermaid
flowchart TB
    subgraph Client ["Presentation Tier — frontend/ (React + Vite + Tailwind)"]
        PUB["Public Pages<br/>Landing, About, Login, Register"]
        PAT["Patient Portal<br/>Dashboard, Multi-Turn Chat, Results,<br/>Doctors, Booking, Reports, Profile"]
        DOC["Doctor Portal<br/>Dashboard, Appointments, Patient Summary,<br/>Availability, Notes, Profile"]
        ADM["Admin Portal<br/>Dashboard, Users, Verification,<br/>Appointments, Specializations"]
    end

    subgraph API ["Application Tier — backend/ (Node.js + Express)"]
        AUTH["Auth & RBAC Middleware<br/>JWT + bcrypt + Role Guards"]
        CONV["Multi-Turn Triage Engine<br/>Conversation State Machine"]
        SAFE["Deterministic Emergency Safety Engine<br/>EN + Hindi/Hinglish Red-Flag Rules"]
        DEC["Safety-First Triage Decision Engine<br/>Conservative Escalation + Specialist Mapper"]
        APPT["Appointment & Doctor Service<br/>Conflict-Safe Slot Locking"]
        OCR_GW["Secure Upload & Verification Gateway"]
    end

    subgraph DataAndAI ["Data, AI & ML Tier"]
        MONGO[("MongoDB Atlas<br/>11 Mongoose Models")]
        GEMINI["LLM Provider Abstraction<br/>(Gemini API — Structured JSON)"]
        ML["ml-service/ (Python + FastAPI)<br/>RF + Decision Tree Classifier<br/>(4,920 rows / 132 symptoms / 41 classes)"]
        OCR["ml-service/ocr (Python)<br/>OpenCV Preprocessing + EasyOCR"]
    end

    Client -->|Axios REST JSON + Bearer JWT| AUTH
    AUTH --> CONV & APPT & OCR_GW
    CONV --> SAFE
    CONV --> GEMINI
    CONV --> DEC
    SAFE --> DEC
    DEC --> ML
    OCR_GW --> OCR
    AUTH & CONV & APPT & OCR_GW --> MONGO
```

### Security Boundary Principles
1. **Zero Secret Exposure**: Frontend communicates exclusively with Express (`backend/`). Gemini API keys, MongoDB credentials, and internal ML service tokens live strictly on the backend.
2. **Backend-Enforced RBAC**: Every protected route enforces JWT verification and explicit role authorization (`PATIENT`, `DOCTOR`, `ADMIN`) plus record-ownership checks.
3. **Safety Independence**: The rule-based Emergency Safety Engine executes independently of the LLM and ML model. An emergency trigger always forces `EMERGENCY` urgency and halts ordinary triage flow.

---

## 2. Database Schema Blueprint (11 Mongoose Models — Phase 2+)

| Model | Primary Responsibility | Key Relationships & Indexes |
| :--- | :--- | :--- |
| `User` | Core identity, email, bcrypt passwordHash, role (`PATIENT`/`DOCTOR`/`ADMIN`), active status | Unique index on `email`, index on `role` |
| `PatientProfile` | Demographics, preferred language (`en`/`hi-en`), allergies, chronic conditions, emergency contact | `userId` ref `User` (unique) |
| `DoctorProfile` | Registration number, bio, experience, fees, verification status (`PENDING`/`VERIFIED`/`REJECTED`) | `userId` ref `User` (unique), `specializationId` ref `Specialization` |
| `Specialization` | Canonical medical specialties (12 initial specialties), symptom hints, active flag | Unique index on `slug` and `name` |
| `TriageSession` | Multi-turn state machine (`ACTIVE`/`COMPLETED`/`EMERGENCY_ESCALATED`/`ABANDONED`), turn count, structured symptom record | `patientId` ref `User`, index on `(patientId, createdAt)` |
| `ConversationMessage` | Individual turn messages (`PATIENT`/`ASSISTANT`/`SYSTEM`), extracted entities, safety scan result | `sessionId` ref `TriageSession`, index on `(sessionId, turnNumber)` |
| `TriageResult` | Final urgency (`SELF_CARE`/`ROUTINE`/`URGENT`/`EMERGENCY`), safety output, LLM output, ML output, specialist recommendation, structured doctor summary | `sessionId` ref `TriageSession` (unique), `patientId` ref `User` |
| `MedicalDocument` | Uploaded file metadata, MIME/size validation, raw OCR text, patient-verified text, verification timestamp | `patientId` ref `User`, optional `triageSessionId` |
| `DoctorAvailability` | Recurring weekly day-of-week schedules, start/end times, slot duration minutes, blocked dates | `doctorId` ref `DoctorProfile`, index on `(doctorId, dayOfWeek)` |
| `Appointment` | Slot date, start/end timestamps, status (`BOOKED`/`CONFIRMED`/`COMPLETED`/`CANCELLED`/`RESCHEDULED`), attached triage summary | Compound unique partial index on `(doctorId, slotStart)` for active bookings to prevent double-booking |
| `ConsultationNote` | Doctor-authored clinical notes, verification flags on AI summary items, follow-up instructions | `appointmentId` ref `Appointment`, `doctorId`, `patientId` |

---

## 3. Triage Urgency Ordering & Conservative Escalation (Phases 4–6)

Urgency tiers follow a strict monotonic ordering:

`SELF_CARE (1) < ROUTINE (2) < URGENT (3) < EMERGENCY (4)`

- **Rule 1 (Absolute Safety Override):** If the deterministic Emergency Safety Engine detects a red flag in any patient message or accumulated symptom state, final urgency is immediately forced to `EMERGENCY`.
- **Rule 2 (Conservative Escalation):** If the LLM assessment and ML classifier (plus physiological/symptom heuristics) disagree, the Triage Decision Engine selects the **higher** urgency level (`max(safety, llm, heuristic)`).
- **Rule 3 (Specialist Fallback):** If symptom-to-specialization confidence is ambiguous, recommend **General Physician** with explicit uncertainty notes and an optional secondary specialization.

---

## 4. 10-Phase Incremental Roadmap

1. **Phase 1 — Foundation & Frontend UI (`COMPLETED`)**:
   - Workspace structure, architecture & roadmap, `.env.example`, `.gitignore`, `README.md`, `API-documentation.md`.
   - Express backend skeleton (`/api/health` + honest `501` stubs) and FastAPI ML skeleton (`/api/v1/health` + honest `503` prediction stub until real dataset training).
   - Complete React + Vite + Tailwind CSS + React Router + Recharts + React Hook Form + Lucide UI covering all Public, Patient, Doctor, and Admin pages using clearly separated `src/mocks/` fixtures.
   - Verified builds and automated tests across all 3 services.
2. **Phase 2 — Backend Core, MongoDB Atlas, Auth & RBAC**:
   - Mongoose connection & 11 schemas, bcrypt hashing, JWT auth (`POST /api/auth/register`, `/login`, `/me`), RBAC middleware, Zod/Joi request validation, rate limiting, seed script for demo accounts/doctors/specializations, Supertest suite.
   - Connect Frontend Login, Register, Profile, and Settings to real APIs.
3. **Phase 3 — Conversational AI & Multi-Turn Symptom Extraction**:
   - Configurable LLM provider interface (`GeminiProvider`), structured JSON schema validation + retry/fallback safety, multi-turn conversation state machine, English + Hindi/Hinglish extraction.
   - Connect Frontend New Triage & Chat pages to live backend sessions.
4. **Phase 4 — Deterministic Rule-Based Emergency Safety Engine**:
   - Versioned red-flag rule catalog (breathing distress, cardiac chest pain, stroke signs, severe bleeding, loss of consciousness, anaphylaxis, suicidal ideation) supporting English + Hindi/Hinglish patterns & symptom combinations, comprehensive unit test suite.
5. **Phase 5 — Python ML Classifier & FastAPI Integration**:
   - Dataset inspection script (no fabricated metrics), cleaning, deduplication, stratified split, Decision Tree baseline & Random Forest classifier, full evaluation metrics (Accuracy, Precision, Recall, F1, Confusion Matrix), joblib export, live `POST /api/v1/predict`.
6. **Phase 6 — Triage Decision Engine & Specialist Recommendation**:
   - Central backend decision engine combining Safety + LLM + ML outputs, 12+ medical specialization mappings with General Physician fallback, structured Doctor Summary generator.
7. **Phase 7 — Doctor Profiles & Conflict-Safe Appointment System**:
   - Real doctor search/filtering, weekly availability management, slot generation, transactional/indexed double-booking prevention, booking/rescheduling/cancellation rules.
8. **Phase 8 — Doctor Dashboard, Patient Summaries & Consultation Notes**:
   - Authorized doctor access to patient triage summaries, explicit AI-verification checklist, consultation notes CRUD, real Recharts dashboard aggregations.
9. **Phase 9 — Medical Report Upload & EasyOCR Pipeline**:
   - Multer secure file upload (MIME/size limits), OpenCV preprocessing + EasyOCR text extraction in `ml-service`, patient verification workflow (never auto-trusted or allowed to alter safety rules unverified).
10. **Phase 10 — Security Hardening, E2E QA & Deployment Readiness**:
    - Security audit (headers, CORS, sanitization, log redaction), full Vitest + Supertest + Pytest regression runs, Docker Compose end-to-end verification, documentation polish.
