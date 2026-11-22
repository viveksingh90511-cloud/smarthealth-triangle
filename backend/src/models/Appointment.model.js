import mongoose from "mongoose";

export const APPOINTMENT_STATUS = Object.freeze({
  BOOKED: "BOOKED",
  CONFIRMED: "CONFIRMED",
  COMPLETED: "COMPLETED",
  CANCELLED: "CANCELLED",
  RESCHEDULED: "RESCHEDULED",
  NO_SHOW: "NO_SHOW",
});

const appointmentSchema = new mongoose.Schema(
  {
    patientId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    doctorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "DoctorProfile",
      required: true,
      index: true,
    },
    doctorUserId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    specializationName: { type: String, required: true, trim: true },
    date: { type: String, required: true }, // YYYY-MM-DD
    slot: { type: String, required: true }, // e.g., "09:30 AM"
    slotStart: { type: Date, required: true },
    slotEnd: { type: Date, required: true },
    status: {
      type: String,
      enum: Object.values(APPOINTMENT_STATUS),
      default: APPOINTMENT_STATUS.BOOKED,
      index: true,
    },
    triageSessionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "TriageSession",
      default: null,
    },
    triageResultId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "TriageResult",
      default: null,
    },
    urgency: {
      type: String,
      enum: ["SELF_CARE", "ROUTINE", "URGENT", "EMERGENCY"],
      default: "ROUTINE",
    },
    chiefComplaint: { type: String, default: "General consultation" },
    consultationFee: { type: Number, default: 0 },
    cancellationReason: { type: String, default: "" },
    rescheduledFromId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Appointment",
      default: null,
    },
  },
  { timestamps: true }
);

// Prevent double-booking of an active slot for the same doctor
appointmentSchema.index(
  { doctorId: 1, slotStart: 1 },
  {
    unique: true,
    partialFilterExpression: {
      status: { $in: [APPOINTMENT_STATUS.BOOKED, APPOINTMENT_STATUS.CONFIRMED] },
    },
  }
);

appointmentSchema.index({ patientId: 1, slotStart: 1 });

export const Appointment =
  mongoose.models.Appointment ||
  mongoose.model("Appointment", appointmentSchema);
