import mongoose from "mongoose";

const weeklyScheduleEntrySchema = new mongoose.Schema(
  {
    dayOfWeek: { type: Number, min: 0, max: 6, required: true }, // 0=Sun..6=Sat
    dayName: { type: String, required: true },
    enabled: { type: Boolean, default: true },
    startTime: { type: String, default: "09:00" }, // HH:mm 24h
    endTime: { type: String, default: "17:00" },
    slotMinutes: { type: Number, enum: [15, 20, 30, 45, 60], default: 30 },
  },
  { _id: false }
);

const doctorAvailabilitySchema = new mongoose.Schema(
  {
    doctorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "DoctorProfile",
      required: true,
      unique: true,
    },
    weeklySchedule: { type: [weeklyScheduleEntrySchema], default: [] },
    blockedDates: { type: [String], default: [] }, // YYYY-MM-DD
  },
  { timestamps: true }
);

export const DoctorAvailability =
  mongoose.models.DoctorAvailability ||
  mongoose.model("DoctorAvailability", doctorAvailabilitySchema);
