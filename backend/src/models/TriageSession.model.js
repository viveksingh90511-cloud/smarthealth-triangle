import mongoose from "mongoose";

export const TRIAGE_STAGES = Object.freeze({
  INITIAL_COMPLAINT: "INITIAL_COMPLAINT",
  EMERGENCY_SCREENING: "EMERGENCY_SCREENING",
  COLLECTING_DURATION: "COLLECTING_DURATION",
  COLLECTING_SEVERITY: "COLLECTING_SEVERITY",
  COLLECTING_ASSOCIATED_SYMPTOMS: "COLLECTING_ASSOCIATED_SYMPTOMS",
  COLLECTING_MEDICAL_HISTORY: "COLLECTING_MEDICAL_HISTORY",
  COMPLETED: "COMPLETED",
  EMERGENCY_ESCALATED: "EMERGENCY_ESCALATED",
});

export const SESSION_STATUS = Object.freeze({
  ACTIVE: "ACTIVE",
  COMPLETED: "COMPLETED",
  EMERGENCY_ESCALATED: "EMERGENCY_ESCALATED",
  ABANDONED: "ABANDONED",
});

const triageSessionSchema = new mongoose.Schema(
  {
    patientId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    status: {
      type: String,
      enum: Object.values(SESSION_STATUS),
      default: SESSION_STATUS.ACTIVE,
      index: true,
    },
    stage: {
      type: String,
      enum: Object.values(TRIAGE_STAGES),
      default: TRIAGE_STAGES.INITIAL_COMPLAINT,
    },
    language: {
      type: String,
      enum: ["en", "hi", "hi-en", "english", "hindi", "hinglish"],
      default: "hi-en",
    },
    conversationMode: {
      type: String,
      enum: ["STRUCTURED_FLOW", "GEMINI_CONVERSATIONAL"],
      default: "STRUCTURED_FLOW",
    },
    title: { type: String, trim: true, default: "" },
    chiefComplaint: { type: String, trim: true, default: "" },
    turnCount: { type: Number, default: 0 },
    currentQuestion: {
      id: { type: String, default: "chief_complaint" },
      text: { type: String, default: "What is bothering you today?" },
      expectedAnswerType: { type: String, default: "FREE_TEXT_COMPLAINT" },
    },
    structuredState: {
      screening: {
        breathlessness: { type: Boolean, default: null },
        fainting: { type: Boolean, default: null },
        radiatingPain: { type: Boolean, default: null },
      },
      duration: {
        value: { type: Number, default: null },
        unit: { type: String, default: null },
        days: { type: Number, default: null },
        text: { type: String, default: null },
      },
      severity: {
        value: { type: Number, default: null },
        approximate: { type: Boolean, default: false },
      },
      fever: { type: Boolean, default: null },
      otherSymptomsAnswered: { type: Boolean, default: false },
      awaitingOtherSymptomDetail: { type: Boolean, default: false },
      confirmedSymptoms: { type: [String], default: [] },
      deniedSymptoms: { type: [String], default: [] },
      medicalHistory: {
        conditions: { type: [String], default: [] },
        denied: { type: [String], default: [] },
        noneReported: { type: Boolean, default: null },
      },
      awaitingConditionDetail: { type: Boolean, default: false },
      currentMedications: { type: [String], default: [] },
      safetyStatus: {
        type: String,
        enum: ["NOT_SCREENED", "PARTIAL", "CLEAR", "EMERGENCY"],
        default: "NOT_SCREENED",
      },
      triggeredRedFlags: { type: [mongoose.Schema.Types.Mixed], default: [] },
      invalidAttempts: { type: mongoose.Schema.Types.Mixed, default: {} },
      llmExtractionNotes: { type: [String], default: [] },
    },
    memory: {
      type: mongoose.Schema.Types.Mixed,
      default: () => ({
        symptoms: [],
        associatedSymptoms: [],
        deniedSymptoms: [],
        medicalHistory: [],
        currentMedications: [],
        demographics: { age: null, gender: null },
        askedTopics: [],
        lastIntent: null,
        detectedLanguage: "hinglish",
        urgency: "routine",
        redFlags: [],
        specialistRecommendation: null,
        readyForMl: false,
        mlInvoked: false,
        lastUnderstoodMessage: "",
      }),
    },
    resultId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "TriageResult",
      default: null,
    },
  },
  { timestamps: true }
);

triageSessionSchema.index({ patientId: 1, createdAt: -1 });

export const TriageSession =
  mongoose.models.TriageSession ||
  mongoose.model("TriageSession", triageSessionSchema);
