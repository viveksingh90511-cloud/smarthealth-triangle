import mongoose from "mongoose";

const consultationNoteSchema = new mongoose.Schema(
  {
    appointmentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Appointment",
      required: true,
      index: true,
    },
    doctorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    patientId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    triageResultId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "TriageResult",
      default: null,
    },
    aiSummaryVerified: { type: Boolean, default: false },
    diagnosisNotes: { type: String, required: true, trim: true, maxlength: 4000 },
    followUpPlan: { type: String, required: true, trim: true, maxlength: 4000 },
    editedAiSummary: { type: String, trim: true, default: "" },
  },
  { timestamps: true }
);

export const ConsultationNote =
  mongoose.models.ConsultationNote ||
  mongoose.model("ConsultationNote", consultationNoteSchema);
