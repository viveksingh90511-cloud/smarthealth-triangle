import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import mongoose from "mongoose";
import { env } from "../config/env.js";
import { Appointment } from "../models/Appointment.model.js";
import {
  DOCUMENT_PROCESSING_STATUS,
  DOCUMENT_VERIFICATION_STATUS,
  MedicalDocument,
} from "../models/MedicalDocument.model.js";
import { USER_ROLES } from "../models/User.model.js";
import {
  analyzeOcrParameters,
  confirmOcrParameters,
  extractDocumentOcr,
} from "../services/ml/mlClient.service.js";
import {
  assertReportAccess,
  buildLocalFallbackAnalysis,
  computeCorrectionDiff,
  formatVerifiedTextFromTests,
  loadLinkedSessionSymptoms,
  toStructuredFields,
} from "../services/ocr/ocrReport.service.js";

function normalizeIncomingTests(rawTests = []) {
  if (!Array.isArray(rawTests)) return [];
  return rawTests
    .filter((item) => item && typeof item === "object" && String(item.test_name || "").trim())
    .map((item) => {
      const rawVal = item.value;
      let normalizedValue = rawVal;
      if (typeof rawVal === "string" && rawVal.trim()) {
        const cleaned = rawVal.trim().replace(/,/g, "");
        if (/^[+-]?\d+(?:\.\d+)?$/.test(cleaned)) {
          const parsed = Number(cleaned);
          if (Number.isFinite(parsed)) normalizedValue = parsed;
        }
      }
      return {
        canonical_name: item.canonical_name || null,
        test_name: String(item.test_name).trim(),
        panel: item.panel || "OTHER",
        value: normalizedValue ?? null,
        unit: item.unit ? String(item.unit).trim() : null,
        reference_range: item.reference_range ? String(item.reference_range).trim() : null,
        ref_low: typeof item.ref_low === "number" ? item.ref_low : null,
        ref_high: typeof item.ref_high === "number" ? item.ref_high : null,
        status: item.status || "needs_reference_range",
        ocr_confidence: typeof item.ocr_confidence === "number" ? item.ocr_confidence : null,
        flags: Array.isArray(item.flags) ? item.flags : [],
      };
    });
}

export function createOcrController({
  extractOcrFn = extractDocumentOcr,
  analyzeOcrFn = analyzeOcrParameters,
  confirmOcrFn = confirmOcrParameters,
} = {}) {
  return {
    async uploadReport(req, res, next) {
      try {
        if (!req.file || !req.validatedUpload) {
          return res.status(400).json({
            error: "Please attach a valid PDF, PNG, or JPG medical report.",
            code: "FILE_REQUIRED",
          });
        }

        const ocrResult = await extractOcrFn({
          buffer: req.file.buffer,
          filename: req.file.originalname,
          mimeType: req.validatedUpload.normalizedMime,
        });

        const isHardInvalidDoc =
          ocrResult?.httpStatus === 400 ||
          (ocrResult?.available === false &&
            /corrupted|invalid|empty|unsupported|password/i.test(ocrResult.error || ""));

        if (isHardInvalidDoc) {
          return res.status(400).json({
            error: ocrResult.error || "Uploaded document is corrupted or unreadable.",
            code: "INVALID_DOCUMENT",
          });
        }

        const uploadsRoot = path.resolve(process.cwd(), env.uploadDir);
        await fs.mkdir(uploadsRoot, { recursive: true });
        const storedFileName = `${crypto.randomUUID()}${req.validatedUpload.safeExt}`;
        const destPath = path.join(uploadsRoot, storedFileName);
        await fs.writeFile(destPath, req.file.buffer);

        const extractedTests = Array.isArray(ocrResult.tests)
          ? ocrResult.tests
          : Array.isArray(ocrResult.structured_fields)
          ? ocrResult.structured_fields
          : [];

        const doc = await MedicalDocument.create({
          patientId: req.user._id,
          triageSessionId:
            req.body?.triageSessionId && mongoose.Types.ObjectId.isValid(req.body.triageSessionId)
              ? req.body.triageSessionId
              : null,
          originalFileName: req.file.originalname,
          storedFileName,
          mimeType: req.validatedUpload.normalizedMime,
          fileSizeBytes: req.file.size,
          documentType: ocrResult.document_type || "OTHER",
          panelType: ocrResult.panel_type || "OTHER",
          reportDate: ocrResult.report_date || null,
          patientInfo:
            ocrResult.patient_info ||
            (ocrResult.patient_name ? { patient_name: ocrResult.patient_name } : null),
          labInfo: ocrResult.lab_info || null,
          imageQuality: ocrResult.image_quality || null,
          ocrEngine: ocrResult.ocr_engine || (ocrResult.available ? "opencv+easyocr" : "unavailable"),
          ocrAvailable: Boolean(ocrResult.ocr_available && ocrResult.available),
          rawOcrText: ocrResult.raw_text || "",
          patientVerifiedText: "",
          averageConfidence: ocrResult.average_confidence ?? null,
          lowConfidenceWarning: Boolean(ocrResult.low_confidence_warning),
          extractedTests,
          verifiedTests: [],
          userCorrections: [],
          structuredFields: Array.isArray(ocrResult.structured_fields)
            ? ocrResult.structured_fields
            : toStructuredFields(extractedTests),
          validationSummary: ocrResult.validation_summary || null,
          analysisResults: ocrResult.analysis || null,
          mlIntegration: null,
          warnings: ocrResult.available
            ? ocrResult.warnings || []
            : [ocrResult.error || "OCR service unavailable. Please enter and verify report values manually."],
          processingStatus: ocrResult.available
            ? DOCUMENT_PROCESSING_STATUS.EXTRACTED_PENDING_VERIFICATION
            : DOCUMENT_PROCESSING_STATUS.OCR_FAILED,
          verificationStatus: DOCUMENT_VERIFICATION_STATUS.PENDING_VERIFICATION,
        });

        return res.status(201).json({
          message: "Medical report uploaded. Review and confirm extracted parameters before analysis or ML integration.",
          reportId: String(doc._id),
          report: doc,
          ocr: ocrResult,
        });
      } catch (err) {
        return next(err);
      }
    },

    async confirmReport(req, res, next) {
      try {
        const reportId = req.params.id || req.body?.reportId;
        if (!reportId || !mongoose.Types.ObjectId.isValid(reportId)) {
          return res.status(400).json({ error: "Valid reportId is required.", code: "INVALID_ID" });
        }

        const doc = await MedicalDocument.findById(reportId);
        if (!doc) {
          return res.status(404).json({ error: "Medical document not found.", code: "NOT_FOUND" });
        }
        if (String(doc.patientId) !== String(req.user._id)) {
          return res.status(403).json({
            error: "Only the owning patient can verify and confirm this medical report.",
            code: "FORBIDDEN",
          });
        }

        const {
          verifiedText,
          tests,
          structuredFields,
          patientInfo,
          labInfo,
          documentType,
          reportDate,
          triageSessionId,
          symptoms,
          topK,
        } = req.body || {};

        const hasTestsInput = Array.isArray(tests) && tests.length > 0;
        const hasStructuredInput = Array.isArray(structuredFields) && structuredFields.length > 0;
        const hasTextInput = typeof verifiedText === "string" && verifiedText.trim().length > 0;

        if (!hasTestsInput && !hasStructuredInput && !hasTextInput) {
          return res.status(400).json({
            error: "Provide verified parameters or verified text before confirming.",
            code: "VALIDATION_ERROR",
          });
        }

        const resolvedInputTests = hasTestsInput
          ? normalizeIncomingTests(tests)
          : hasStructuredInput
          ? normalizeIncomingTests(structuredFields)
          : [];

        const resolvedText = formatVerifiedTextFromTests(resolvedInputTests, verifiedText || "");
        const baselineTests =
          Array.isArray(doc.extractedTests) && doc.extractedTests.length > 0
            ? doc.extractedTests
            : doc.structuredFields || [];
        const userCorrections = hasTestsInput || hasStructuredInput
          ? computeCorrectionDiff(baselineTests, resolvedInputTests)
          : [];

        const activeSessionId =
          triageSessionId && mongoose.Types.ObjectId.isValid(triageSessionId)
            ? triageSessionId
            : doc.triageSessionId;
        const resolvedSymptoms =
          Array.isArray(symptoms) && symptoms.length > 0
            ? symptoms
            : await loadLinkedSessionSymptoms(activeSessionId, doc.patientId);

        const confirmRes = await confirmOcrFn({
          reportId: String(doc._id),
          verifiedText: resolvedText,
          tests: resolvedInputTests,
          ocrConfidence: doc.averageConfidence ?? null,
          symptoms: resolvedSymptoms,
          topK: Number(topK) || 5,
        });

        let finalAnalysis;
        let finalMl;
        let finalVerifiedTests = resolvedInputTests;

        if (confirmRes?.available) {
          finalAnalysis = confirmRes.analysis || buildLocalFallbackAnalysis(resolvedInputTests);
          finalVerifiedTests = finalAnalysis.analyzed_tests || resolvedInputTests;
          finalMl = confirmRes.ml_integration || null;
        } else {
          finalAnalysis = buildLocalFallbackAnalysis(resolvedInputTests);
          finalVerifiedTests = finalAnalysis.analyzed_tests || resolvedInputTests;
          finalMl = {
            verified_gate_passed: true,
            ml_model_invoked: false,
            available: false,
            error: confirmRes?.error || "ML service unavailable during confirmation; verified values saved safely.",
            ocr_confidence_summary: {
              average_ocr_confidence: doc.averageConfidence ?? null,
              low_confidence_flag: Boolean(doc.lowConfidenceWarning),
            },
            ml_confidence_summary: null,
          };
        }

        doc.patientVerifiedText = resolvedText;
        doc.verifiedTests = finalVerifiedTests;
        doc.structuredFields =
          finalVerifiedTests.length > 0 ? toStructuredFields(finalVerifiedTests) : doc.structuredFields;
        doc.userCorrections = userCorrections;
        doc.analysisResults = finalAnalysis;
        doc.mlIntegration = finalMl;
        if (patientInfo && typeof patientInfo === "object") doc.patientInfo = patientInfo;
        if (labInfo && typeof labInfo === "object") doc.labInfo = labInfo;
        if (documentType) doc.documentType = documentType;
        if (reportDate !== undefined) doc.reportDate = reportDate;
        if (activeSessionId) doc.triageSessionId = activeSessionId;
        doc.verificationStatus = DOCUMENT_VERIFICATION_STATUS.VERIFIED_BY_PATIENT;
        doc.processingStatus = DOCUMENT_PROCESSING_STATUS.VERIFIED_AND_ANALYZED;
        doc.verifiedAt = new Date();
        await doc.save();

        return res.json({
          message: "Medical report verified by patient and analyzed safely.",
          reportId: String(doc._id),
          report: doc,
          analysis: doc.analysisResults,
          mlIntegration: doc.mlIntegration,
          userCorrections: doc.userCorrections,
        });
      } catch (err) {
        return next(err);
      }
    },

    async analyzeReport(req, res, next) {
      try {
        const { reportId, tests, symptoms, topK } = req.body || {};
        let doc = null;
        let isVerified = false;
        let targetTests = normalizeIncomingTests(tests || []);
        let ocrConfidence = null;
        let activeSessionId = null;

        if (reportId) {
          if (!mongoose.Types.ObjectId.isValid(reportId)) {
            return res.status(400).json({ error: "Invalid reportId.", code: "INVALID_ID" });
          }
          doc = await MedicalDocument.findById(reportId);
          if (!doc) {
            return res.status(404).json({ error: "Medical document not found.", code: "NOT_FOUND" });
          }
          const allowed = await assertReportAccess(doc, req.user);
          if (!allowed) {
            return res.status(403).json({ error: "Not authorized to access this report.", code: "FORBIDDEN" });
          }

          isVerified = doc.verificationStatus === DOCUMENT_VERIFICATION_STATUS.VERIFIED_BY_PATIENT;
          ocrConfidence = doc.averageConfidence ?? null;
          activeSessionId = doc.triageSessionId;

          if (targetTests.length === 0) {
            targetTests =
              isVerified && Array.isArray(doc.verifiedTests) && doc.verifiedTests.length > 0
                ? doc.verifiedTests
                : doc.extractedTests || [];
          }
        }

        const resolvedSymptoms =
          isVerified && Array.isArray(symptoms) && symptoms.length > 0
            ? symptoms
            : isVerified && doc
            ? await loadLinkedSessionSymptoms(activeSessionId, doc.patientId)
            : [];

        const analyzeRes = await analyzeOcrFn({
          tests: targetTests,
          isVerified,
          ocrConfidence,
          symptoms: resolvedSymptoms,
          topK: Number(topK) || 5,
        });

        const analysis = analyzeRes?.available ? analyzeRes.analysis : buildLocalFallbackAnalysis(targetTests);
        const mlIntegration = analyzeRes?.available
          ? analyzeRes.ml_integration
          : {
              verified_gate_passed: isVerified,
              ml_model_invoked: false,
              available: false,
              error: analyzeRes?.error || "ML service unavailable",
            };

        if (doc && req.user.role === USER_ROLES.PATIENT && String(doc.patientId) === String(req.user._id)) {
          doc.analysisResults = analysis;
          if (isVerified) {
            doc.mlIntegration = mlIntegration;
          }
          await doc.save();
        }

        return res.json({
          reportId: doc ? String(doc._id) : null,
          isVerified,
          analysis,
          mlIntegration,
          safetyDisclaimer:
            analyzeRes?.safety_disclaimer ||
            "Automated OCR extraction is NOT a medical diagnosis and is never automatically trusted.",
        });
      } catch (err) {
        return next(err);
      }
    },

    async getHistory(req, res, next) {
      try {
        let targetPatientId = req.user._id;
        if (req.user.role === USER_ROLES.DOCTOR && req.query?.patientId) {
          if (!mongoose.Types.ObjectId.isValid(req.query.patientId)) {
            return res.status(400).json({ error: "Invalid patientId.", code: "INVALID_ID" });
          }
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

    async getReportById(req, res, next) {
      try {
        const reportId = req.params.reportId || req.params.id;
        if (!mongoose.Types.ObjectId.isValid(reportId)) {
          return res.status(400).json({ error: "Invalid report ID.", code: "INVALID_ID" });
        }

        const doc = await MedicalDocument.findById(reportId).lean();
        if (!doc) {
          return res.status(404).json({ error: "Medical document not found.", code: "NOT_FOUND" });
        }

        const allowed = await assertReportAccess(doc, req.user);
        if (!allowed) {
          return res.status(403).json({ error: "Access denied. Reports are strictly private.", code: "FORBIDDEN" });
        }

        return res.json({ report: doc });
      } catch (err) {
        return next(err);
      }
    },

    async getReportFile(req, res, next) {
      try {
        const reportId = req.params.reportId || req.params.id;
        if (!mongoose.Types.ObjectId.isValid(reportId)) {
          return res.status(400).json({ error: "Invalid report ID.", code: "INVALID_ID" });
        }

        const doc = await MedicalDocument.findById(reportId).lean();
        if (!doc) {
          return res.status(404).json({ error: "Medical document not found.", code: "NOT_FOUND" });
        }

        const allowed = await assertReportAccess(doc, req.user);
        if (!allowed) {
          return res.status(403).json({ error: "Access denied. File downloads are restricted.", code: "FORBIDDEN" });
        }

        const uploadsRoot = path.resolve(process.cwd(), env.uploadDir);
        const filePath = path.resolve(uploadsRoot, doc.storedFileName);
        if (!filePath.startsWith(uploadsRoot + path.sep)) {
          return res.status(403).json({ error: "Invalid storage path.", code: "FORBIDDEN" });
        }

        const exists = await fs.access(filePath).then(() => true).catch(() => false);
        if (!exists) {
          return res.status(404).json({ error: "Stored document file no longer exists on disk.", code: "FILE_MISSING" });
        }

        const safeDisplay = path.basename(doc.originalFileName || "report").replace(/[^\w.\-]/g, "_");
        res.setHeader("Content-Type", doc.mimeType || "application/octet-stream");
        res.setHeader("Content-Disposition", `inline; filename="${safeDisplay}"`);
        res.setHeader("X-Content-Type-Options", "nosniff");
        return res.sendFile(filePath);
      } catch (err) {
        return next(err);
      }
    },

    async deleteReport(req, res, next) {
      try {
        const reportId = req.params.reportId || req.params.id;
        if (!mongoose.Types.ObjectId.isValid(reportId)) {
          return res.status(400).json({ error: "Invalid report ID.", code: "INVALID_ID" });
        }

        const doc = await MedicalDocument.findById(reportId);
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
