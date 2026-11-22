# Backend Models & Services Blueprint (Phases 2–9)

This directory structure reserves modular boundaries for upcoming phases:

- `src/models/` *(Phase 2)*: 11 Mongoose models (`User`, `PatientProfile`, `DoctorProfile`, `Specialization`, `TriageSession`, `ConversationMessage`, `TriageResult`, `MedicalDocument`, `DoctorAvailability`, `Appointment`, `ConsultationNote`).
- `src/services/ai/` *(Phase 3)*: Configurable LLM provider interface (`GeminiProvider`) with structured JSON validation and retry/fallback handling.
- `src/services/safety/` *(Phase 4)*: Independent deterministic red-flag engine supporting English + Hindi/Hinglish phrases and symptom combinations.
- `src/services/triage/` *(Phase 6)*: Safety-first conservative escalation decision engine and specialist recommendation service.
- `src/services/ml/` *(Phase 5)*: HTTP client calling the Python FastAPI `/api/v1/predict` endpoint.
- `src/services/ocr/` *(Phase 9)*: Secure upload orchestrator forwarding medical images to EasyOCR.
