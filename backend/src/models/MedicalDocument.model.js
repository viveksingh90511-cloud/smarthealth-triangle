import mongoose from "mongoose";

export const DOCUMENT_VERIFICATION_STATUS = Object.freeze({
  PENDING_VERIFICATION: "PENDING_VERIFICATION",
  VERIFIED_BY_PATIENT: "VERIFIED_BY_PATIENT",
});

export const DOCUMENT_PROCESSING_STATUS = Object.freeze({
  UPLOADED: "UPLOADED",
  OCR_PROCESSING: "OCR_PROCESSING",
  EXTRACTED_PENDING_VERIFICATION: "EXTRACTED_PENDING_VERIFICATION",
  VERIFIED_AND_ANALYZED: "VERIFIED_AND_ANALYZED",
  OCR_FAILED: "OCR_FAILED",
});

const medicalDocumentSchema = new mongoose.Schema(
  {
    patientId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    triageSessionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "TriageSession",
      default: null,
    },
    originalFileName: { type: String, required: true, trim: true },
    storedFileName: { type: String, required: true },
    mimeType: { type: String, required: true },
    fileSizeBytes: { type: Number, required: true },
    documentType: {
      type: String,
      enum: ["LAB_REPORT", "PRESCRIPTION", "DISCHARGE_SUMMARY", "IMAGING_REPORT", "OTHER"],
      default: "OTHER",
    },
    panelType: { type: String, default: "OTHER" },
    reportDate: { type: String, default: null },
    patientInfo: { type: mongoose.Schema.Types.Mixed, default: null },
    labInfo: { type: mongoose.Schema.Types.Mixed, default: null },
    imageQuality: { type: mongoose.Schema.Types.Mixed, default: null },
    ocrEngine: { type: String, default: "pending" },
    ocrAvailable: { type: Boolean, default: false },
    rawOcrText: { type: String, default: "" },
    patientVerifiedText: { type: String, default: "" },
    averageConfidence: { type: Number, default: null },
    lowConfidenceWarning: { type: Boolean, default: false },
    extractedTests: { type: [mongoose.Schema.Types.Mixed], default: [] },
    verifiedTests: { type: [mongoose.Schema.Types.Mixed], default: [] },
    userCorrections: { type: [mongoose.Schema.Types.Mixed], default: [] },
    structuredFields: { type: [mongoose.Schema.Types.Mixed], default: [] },
    validationSummary: { type: mongoose.Schema.Types.Mixed, default: null },
    analysisResults: { type: mongoose.Schema.Types.Mixed, default: null },
    mlIntegration: { type: mongoose.Schema.Types.Mixed, default: null },
    warnings: { type: [String], default: [] },
    processingStatus: {
      type: String,
      enum: Object.values(DOCUMENT_PROCESSING_STATUS),
      default: DOCUMENT_PROCESSING_STATUS.EXTRACTED_PENDING_VERIFICATION,
    },
    verificationStatus: {
      type: String,
      enum: Object.values(DOCUMENT_VERIFICATION_STATUS),
      default: DOCUMENT_VERIFICATION_STATUS.PENDING_VERIFICATION,
    },
    verifiedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

medicalDocumentSchema.index({ patientId: 1, createdAt: -1 });

export const MedicalDocument =
  mongoose.models.MedicalDocument ||
  mongoose.model("MedicalDocument", medicalDocumentSchema);
