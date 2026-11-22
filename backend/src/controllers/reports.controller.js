import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import mongoose from "mongoose";
import { env } from "../config/env.js";
import { Appointment } from "../models/Appointment.model.js";
import { DOCUMENT_VERIFICATION_STATUS, MedicalDocument } from "../models/MedicalDocument.model.js";
import { USER_ROLES } from "../models/User.model.js";
import { extractDocumentOcr } from "../services/ml/mlClient.service.js";

export function createReportsController({ extractOcrFn = extractDocumentOcr } = {}) {
  return {
    async uploadReport(req, res, next) {
      try {
        if (!req.file) {
          return res.status(400).json({ error: "Please attach a PDF, PNG, or JPG medical report.", code: "FILE_REQUIRED" });
        }

        const uploadsRoot = path.resolve(process.cwd(), env.uploadDir);
        await fs.mkdir(uploadsRoot, { recursive: true });

        const safeExt = path.extname(req.file.originalname || "").toLowerCase() || ".bin";
        const storedFileName = `${crypto.randomUUID()}${safeExt}`;
        const destPath = path.join(uploadsRoot, storedFileName);
        await fs.writeFile(destPath, req.file.buffer);

        const ocrResult = await extractOcrFn({
          buffer: req.file.buffer,
          filename: req.file.originalname,
          mimeType: req.file.mimetype,
        });

        const doc = await MedicalDocument.create({
          patientId: req.user._id,
          triageSessionId:
            req.body?.triageSessionId && mongoose.Types.ObjectId.isValid(req.body.triageSessionId)
              ? req.body.triageSessionId
              : null,
          originalFileName: req.file.originalname,
          storedFileName,
          mimeType: req.file.mimetype,
          fileSizeBytes: req.file.size,
          documentType: ocrResult.document_type || "OTHER",
          reportDate: ocrResult.report_date || null,
          ocrEngine: ocrResult.ocr_engine || (ocrResult.available ? "ocr" : "unavailable"),
          ocrAvailable: Boolean(ocrResult.ocr_available && ocrResult.available),
          rawOcrText: ocrResult.raw_text || "",
          patientVerifiedText: "",
          averageConfidence: ocrResult.average_confidence ?? null,
          structuredFields: Array.isArray(ocrResult.structured_fields) ? ocrResult.structured_fields : [],
          warnings: ocrResult.available
            ? ocrResult.warnings || []
            : [ocrResult.error || "ML OCR service unavailable. Please enter or verify text manually."],
          verificationStatus: DOCUMENT_VERIFICATION_STATUS.PENDING_VERIFICATION,
        });

        return res.status(201).json({
          message: "Medical document uploaded. Please review and verify extracted text.",
          report: doc,
        });
      } catch (err) {
        return next(err);
      }
    },

    async listReports(req, res, next) {
      try {
        let targetPatientId = req.user._id;
        if (req.user.role === USER_ROLES.DOCTOR && req.query?.patientId) {
          const apt = await Appointment.findOne({
            doctorUserId: req.user._id,
            patientId: req.query.patientId,
          });
          if (!apt) {
            return res.status(403).json({ error: "Not authorized for this patient's reports.", code: "FORBIDDEN" });
          }
          targetPatientId = req.query.patientId;
        }

        const reports = await MedicalDocument.find({ patientId: targetPatientId })
          .sort({ createdAt: -1 })
          .lean();

        return res.json({ reports });
      } catch (err) {
        return next(err);
      }
    },

    async verifyReport(req, res, next) {
      try {
        const { id } = req.params;
        const { verifiedText, structuredFields, documentType, reportDate } = req.body || {};
        if (!mongoose.Types.ObjectId.isValid(id)) {
          return res.status(400).json({ error: "Invalid report ID.", code: "INVALID_ID" });
        }

        const doc = await MedicalDocument.findById(id);
        if (!doc) {
          return res.status(404).json({ error: "Medical document not found.", code: "NOT_FOUND" });
        }
        if (String(doc.patientId) !== String(req.user._id)) {
          return res.status(403).json({ error: "Only the owning patient can verify OCR text.", code: "FORBIDDEN" });
        }
        if (typeof verifiedText !== "string" || !verifiedText.trim()) {
          return res.status(400).json({ error: "Verified text cannot be empty.", code: "VALIDATION_ERROR" });
        }

        doc.patientVerifiedText = verifiedText.trim();
        if (Array.isArray(structuredFields)) doc.structuredFields = structuredFields;
        if (documentType) doc.documentType = documentType;
        if (reportDate !== undefined) doc.reportDate = reportDate;
        doc.verificationStatus = DOCUMENT_VERIFICATION_STATUS.VERIFIED_BY_PATIENT;
        doc.verifiedAt = new Date();
        await doc.save();

        return res.json({ message: "Medical report OCR text verified by patient.", report: doc });
      } catch (err) {
        return next(err);
      }
    },

    async deleteReport(req, res, next) {
      try {
        const { id } = req.params;
        if (!mongoose.Types.ObjectId.isValid(id)) {
          return res.status(400).json({ error: "Invalid report ID.", code: "INVALID_ID" });
        }
        const doc = await MedicalDocument.findById(id);
        if (!doc) {
          return res.status(404).json({ error: "Medical document not found.", code: "NOT_FOUND" });
        }
        if (String(doc.patientId) !== String(req.user._id)) {
          return res.status(403).json({ error: "Access denied.", code: "FORBIDDEN" });
        }

        const uploadsRoot = path.resolve(process.cwd(), env.uploadDir);
        await fs.unlink(path.join(uploadsRoot, doc.storedFileName)).catch(() => {});
        await doc.deleteOne();

        return res.json({ message: "Medical report deleted." });
      } catch (err) {
        return next(err);
      }
    },
  };
}
