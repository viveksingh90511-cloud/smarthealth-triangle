import mongoose from "mongoose";

const patientProfileSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true,
    },
    age: { type: Number, min: 0, max: 120, default: null },
    gender: {
      type: String,
      enum: ["Male", "Female", "Other", "Prefer not to say"],
      default: "Prefer not to say",
    },
    bloodGroup: { type: String, trim: true, maxlength: 10, default: "" },
    city: { type: String, trim: true, maxlength: 100, default: "" },
    preferredLanguage: {
      type: String,
      enum: ["en", "hi-en"],
      default: "hi-en",
    },
    allergies: { type: [String], default: [] },
    chronicConditions: { type: [String], default: [] },
    emergencyContact: {
      name: { type: String, trim: true, maxlength: 100, default: "" },
      relation: { type: String, trim: true, maxlength: 50, default: "" },
      phone: { type: String, trim: true, maxlength: 30, default: "" },
    },
    preferences: {
      emailAlerts: { type: Boolean, default: true },
      shareSummaryWithDoctors: { type: Boolean, default: true },
    },
  },
  { timestamps: true }
);

export const PatientProfile =
  mongoose.models.PatientProfile ||
  mongoose.model("PatientProfile", patientProfileSchema);
