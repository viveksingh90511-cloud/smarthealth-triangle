/**
 * Conversation state machine constants for the Phase 1 Mock Triage Engine.
 * Clearly labelled as deterministic UI rules — replaced by Gemini (Phase 3)
 * and the backend Safety Engine (Phase 4).
 */

export const STAGES = {
  INITIAL_COMPLAINT: "INITIAL_COMPLAINT",
  EMERGENCY_SCREENING: "EMERGENCY_SCREENING",
  COLLECTING_DURATION: "COLLECTING_DURATION",
  COLLECTING_SEVERITY: "COLLECTING_SEVERITY",
  COLLECTING_ASSOCIATED_SYMPTOMS: "COLLECTING_ASSOCIATED_SYMPTOMS",
  COLLECTING_MEDICAL_HISTORY: "COLLECTING_MEDICAL_HISTORY",
  COMPLETED: "COMPLETED",
  EMERGENCY_ESCALATED: "EMERGENCY_ESCALATED",
};

export const STAGE_ORDER = [
  STAGES.INITIAL_COMPLAINT,
  STAGES.EMERGENCY_SCREENING,
  STAGES.COLLECTING_DURATION,
  STAGES.COLLECTING_SEVERITY,
  STAGES.COLLECTING_ASSOCIATED_SYMPTOMS,
  STAGES.COLLECTING_MEDICAL_HISTORY,
  STAGES.COMPLETED,
];

export const STAGE_LABELS = {
  [STAGES.INITIAL_COMPLAINT]: "Chief Complaint",
  [STAGES.EMERGENCY_SCREENING]: "Emergency Screening",
  [STAGES.COLLECTING_DURATION]: "Symptom Duration",
  [STAGES.COLLECTING_SEVERITY]: "Severity Rating",
  [STAGES.COLLECTING_ASSOCIATED_SYMPTOMS]: "Associated Symptoms",
  [STAGES.COLLECTING_MEDICAL_HISTORY]: "Medical History",
  [STAGES.COMPLETED]: "Summary Ready",
  [STAGES.EMERGENCY_ESCALATED]: "Emergency Escalated",
};

export const ANSWER_TYPES = {
  FREE_TEXT_COMPLAINT: "FREE_TEXT_COMPLAINT",
  MULTI_PART_YES_NO: "MULTI_PART_YES_NO",
  DURATION: "DURATION",
  SEVERITY_1_10: "SEVERITY_1_10",
  YES_NO: "YES_NO",
  SYMPTOM_LIST_OR_NONE: "SYMPTOM_LIST_OR_NONE",
  CONDITION_LIST_OR_NONE: "CONDITION_LIST_OR_NONE",
};

export const SCREENING_PARTS = [
  { key: "breathlessness", label: "severe shortness of breath at rest" },
  { key: "fainting", label: "fainting" },
  { key: "radiatingPain", label: "pain spreading to your arm or jaw" },
];

export const ENGINE_INFO = {
  id: "mock-rules-v1",
  label: "Phase 1 Mock Rule Engine",
  isLLM: false,
  note:
    "Deterministic keyword/pattern rules for UI development. Not an AI model. " +
    "Gemini integration arrives in Phase 3; the authoritative safety engine moves to the backend in Phase 4.",
};

export const EMERGENCY_NUMBERS_TEXT =
  "call 112 (India emergency) or 108 (ambulance), or go to the nearest emergency department";
