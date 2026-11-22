import mongoose from "mongoose";

export const URGENCY_LEVELS = Object.freeze({
  SELF_CARE: "SELF_CARE",
  ROUTINE: "ROUTINE",
  URGENT: "URGENT",
  EMERGENCY: "EMERGENCY",
});

const triageResultSchema = new mongoose.Schema(
  {
    sessionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "TriageSession",
      required: true,
      unique: true,
    },
    patientId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    chiefComplaint: { type: String, default: "Not provided" },
    symptoms: { type: [String], default: [] },
    deniedSymptoms: { type: [String], default: [] },
    duration: { type: String, default: "Not provided" },
    severity: { type: String, default: "Not provided" },
    relevantHistory: { type: [String], default: [] },
    currentMedications: { type: [String], default: [] },
    possibleConditions: { type: [mongoose.Schema.Types.Mixed], default: [] },
    mlPredictions: {
      available: { type: Boolean, default: false },
      modelName: { type: String, default: "" },
      modelVersion: { type: String, default: "" },
      predictions: { type: [mongoose.Schema.Types.Mixed], default: [] },
      matchedSymptoms: { type: [String], default: [] },
      unmatchedSymptoms: { type: [String], default: [] },
      uncertainty: { type: mongoose.Schema.Types.Mixed, default: null },
      insufficientInformation: { type: Boolean, default: false },
      insufficientInformationReason: { type: String, default: "" },
      oodDetected: { type: Boolean, default: false },
      oodReasons: { type: [String], default: [] },
      contributingFeatures: { type: [mongoose.Schema.Types.Mixed], default: [] },
      error: { type: String, default: "" },
    },
    llmAssessment: {
      provider: { type: String, default: "rule-structured-engine" },
      mode: { type: String, default: "deterministic-fallback" },
      configured: { type: Boolean, default: false },
      urgencySuggestion: { type: String, enum: Object.values(URGENCY_LEVELS), default: URGENCY_LEVELS.ROUTINE },
      summary: { type: String, default: "" },
      explanation: { type: String, default: "" },
      unansweredQuestions: { type: [String], default: [] },
    },
    emergencyRules: {
      triggered: { type: Boolean, default: false },
      rules: { type: [mongoose.Schema.Types.Mixed], default: [] },
      actionGuidance: { type: String, default: "" },
    },
    finalUrgency: {
      type: String,
      enum: Object.values(URGENCY_LEVELS),
      required: true,
      index: true,
    },
    recommendedSpecialization: { type: String, required: true, default: "General Physician" },
    alternativeSpecialization: { type: String, default: "General Physician" },
    specialistReason: { type: String, default: "" },
    explanation: { type: String, default: "" },
    uncertainty: { type: String, default: "" },
    safetyDisclaimer: { type: String, required: true },
    aiSummary: {
      labelledAsAiGenerated: { type: Boolean, default: true },
      doctorVerified: { type: Boolean, default: false },
      verifiedByDoctorId: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
      verifiedAt: { type: Date, default: null },
      clinicianEditedSummary: { type: String, default: "" },
    },
  },
  { timestamps: true }
);

triageResultSchema.index({ patientId: 1, createdAt: -1 });

export const TriageResult =
  mongoose.models.TriageResult ||
  mongoose.model("TriageResult", triageResultSchema);
