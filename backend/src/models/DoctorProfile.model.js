import mongoose from "mongoose";

export const DOCTOR_VERIFICATION_STATUS = Object.freeze({
  PENDING: "PENDING",
  VERIFIED: "VERIFIED",
  REJECTED: "REJECTED",
});

const doctorProfileSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true,
    },
    specializationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Specialization",
      required: true,
      index: true,
    },
    specializationName: { type: String, required: true, trim: true },
    qualification: { type: String, trim: true, default: "MBBS" },
    registrationNumber: { type: String, trim: true, required: true },
    experienceYears: { type: Number, min: 0, max: 80, default: 0 },
    hospital: { type: String, trim: true, default: "" },
    city: { type: String, trim: true, default: "" },
    consultationFee: { type: Number, min: 0, default: 500 },
    languages: { type: [String], default: ["English"] },
    rating: { type: Number, min: 0, max: 5, default: 4.5 },
    bio: { type: String, trim: true, maxlength: 1000, default: "" },
    verificationStatus: {
      type: String,
      enum: Object.values(DOCTOR_VERIFICATION_STATUS),
      default: DOCTOR_VERIFICATION_STATUS.PENDING,
      index: true,
    },
    verifiedAt: { type: Date, default: null },
    verifiedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
  },
  { timestamps: true }
);

export const DoctorProfile =
  mongoose.models.DoctorProfile ||
  mongoose.model("DoctorProfile", doctorProfileSchema);
