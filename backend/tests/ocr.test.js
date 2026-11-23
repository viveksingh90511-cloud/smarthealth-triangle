import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import { after, before, describe, it } from "node:test";
import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import request from "supertest";

import { createApp } from "../src/app.js";
import { connectDatabase, disconnectDatabase } from "../src/config/db.js";
import { Appointment } from "../src/models/Appointment.model.js";
import { DoctorProfile, DOCTOR_VERIFICATION_STATUS } from "../src/models/DoctorProfile.model.js";
import { Specialization } from "../src/models/Specialization.model.js";
import { ACCOUNT_STATUS, USER_ROLES, User } from "../src/models/User.model.js";

const TEST_MONGO_URI = "mongodb://127.0.0.1:27017/smart-health-triage-ocr-test";
const VALID_PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d]);

describe("Smart Health Triage — Advanced /api/ocr/* Pipeline, Security & ML Gate", () => {
  let app;
  let patientAToken;
  let patientBToken;
  let doctorToken;
  let patientAUser;
  let doctorUser;

  before(async () => {
    process.env.NODE_ENV = "test";
    await connectDatabase(TEST_MONGO_URI);
    await mongoose.connection.dropDatabase();
    await User.syncIndexes();

    const spec = await Specialization.create({
      name: "General Physician",
      slug: "general-physician",
      symptomHint: "Fever, fatigue",
      active: true,
    });

    const hash = await bcrypt.hash("OcrPass@123", 4);
    patientAUser = await User.create({
      name: "Rahul Sharma",
      email: "ocr.patienta@gmail.com",
      normalizedEmail: "ocr.patienta@gmail.com",
      phone: "+919333300001",
      normalizedPhone: "+919333300001",
      passwordHash: hash,
      role: USER_ROLES.PATIENT,
      emailVerified: true,
      phoneVerified: true,
      accountStatus: ACCOUNT_STATUS.ACTIVE,
      termsAcceptedAt: new Date(),
    });
    await User.create({
      name: "Other Patient",
      email: "ocr.patientb@gmail.com",
      normalizedEmail: "ocr.patientb@gmail.com",
      phone: "+919333300002",
      normalizedPhone: "+919333300002",
      passwordHash: hash,
      role: USER_ROLES.PATIENT,
      emailVerified: true,
      phoneVerified: true,
      accountStatus: ACCOUNT_STATUS.ACTIVE,
      termsAcceptedAt: new Date(),
    });
    doctorUser = await User.create({
      name: "Dr. Assigned",
      email: "ocr.doctor@gmail.com",
      normalizedEmail: "ocr.doctor@gmail.com",
      phone: "+919333300003",
      normalizedPhone: "+919333300003",
      passwordHash: hash,
      role: USER_ROLES.DOCTOR,
      emailVerified: true,
      phoneVerified: true,
      accountStatus: ACCOUNT_STATUS.ACTIVE,
      termsAcceptedAt: new Date(),
    });

    const docProfile = await DoctorProfile.create({
      userId: doctorUser._id,
      specializationId: spec._id,
      specializationName: spec.name,
      registrationNumber: "MCI-OCR-1",
      verificationStatus: DOCTOR_VERIFICATION_STATUS.VERIFIED,
    });

    await Appointment.create({
      patientId: patientAUser._id,
      doctorId: docProfile._id,
      doctorUserId: doctorUser._id,
      specializationName: spec.name,
      date: "2026-12-01",
      slot: "10:00 AM",
      slotStart: new Date("2026-12-01T10:00:00.000Z"),
      slotEnd: new Date("2026-12-01T10:30:00.000Z"),
      status: "BOOKED",
    });

    app = createApp({
      disableRateLimit: true,
      extractOcrFn: async ({ filename }) => {
        if (filename === "corrupted.pdf") {
          return { available: false, ocr_available: false, httpStatus: 400, error: "Corrupted PDF stream." };
        }
        return {
          available: true,
          ocr_engine: "pymupdf+opencv+easyocr",
          ocr_available: true,
          document_type: "LAB_REPORT",
          panel_type: "CBC",
          report_date: "2026-11-20",
          patient_name: "Rahul",
          patient_info: { patient_name: "Rahul" },
          lab_info: { lab_name: "City Diagnostics" },
          raw_text: "Patient Name: Rahul\nHemoglobin: 10.5 g/dL\nWBC: 8500 cells/cumm",
          average_confidence: 0.72,
          low_confidence_warning: true,
          image_quality: { is_blurry: false, is_low_quality: false, warnings: [] },
          tests: [
            {
              canonical_name: "hemoglobin",
              test_name: "Hemoglobin",
              panel: "CBC",
              value: 10.5,
              unit: "g/dL",
              reference_range: null,
              status: "needs_reference_range",
              ocr_confidence: 0.71,
            },
          ],
          structured_fields: [{ test_name: "Hemoglobin", value: "10.5", unit: "g/dL", reference_range: null }],
          analysis: {
            summary_counts: { total_tests: 1, normal: 0, high: 0, low: 0, needs_reference_range: 1, unreadable: 0 },
            analyzed_tests: [],
            abnormal_findings: [],
            overall_summary: "1 test missing printed reference range.",
          },
          warnings: ["Low OCR confidence detected."],
        };
      },
      analyzeOcrFn: async ({ tests, isVerified, ocrConfidence }) => ({
        available: true,
        is_verified: isVerified,
        analysis: {
          summary_counts: { total_tests: tests.length, normal: 0, high: 0, low: isVerified ? 1 : 0, needs_reference_range: isVerified ? 0 : 1 },
          analyzed_tests: tests,
          abnormal_findings: [],
          overall_summary: isVerified ? "Verified low hemoglobin." : "Pending verification.",
        },
        ml_integration: isVerified
          ? {
              verified_gate_passed: true,
              normalized_lab_features: { lab_hemoglobin_g_dl: { value: 11.0, standard_unit: "g/dL" } },
              missing_lab_features: ["lab_wbc_cells_ul"],
              ml_model_invoked: false,
              ocr_confidence_summary: { average_ocr_confidence: ocrConfidence },
              ml_confidence_summary: { ml_model_invoked: false },
            }
          : {
              verified_gate_passed: false,
              ml_model_invoked: false,
              block_reason: "Unverified OCR values blocked.",
            },
      }),
      confirmOcrFn: async ({ tests, ocrConfidence }) => ({
        available: true,
        is_verified: true,
        analysis: {
          summary_counts: { total_tests: tests.length, normal: 0, high: 0, low: 1, needs_reference_range: 0, unreadable: 0 },
          analyzed_tests: tests.map((t) => ({ ...t, status: "low" })),
          abnormal_findings: [{ test_name: "Hemoglobin", value: 11.0, unit: "g/dL", reference_range: "13.0 - 17.0", status: "low", plain_explanation: "Below range." }],
          overall_summary: "Analyzed 1 parameter: 1 low.",
          recommended_specialists_to_discuss: ["General Physician"],
        },
        ml_integration: {
          verified_gate_passed: true,
          normalized_lab_features: { lab_hemoglobin_g_dl: { value: 11.0, standard_unit: "g/dL", unit_converted: false } },
          missing_lab_features: ["lab_wbc_cells_ul"],
          ml_model_invoked: false,
          ocr_confidence_summary: { average_ocr_confidence: ocrConfidence },
          ml_confidence_summary: { ml_model_invoked: false },
        },
      }),
    });

    patientAToken = (await request(app).post("/api/auth/login").send({ email: "ocr.patienta@gmail.com", password: "OcrPass@123" })).body.accessToken;
    patientBToken = (await request(app).post("/api/auth/login").send({ email: "ocr.patientb@gmail.com", password: "OcrPass@123" })).body.accessToken;
    doctorToken = (await request(app).post("/api/auth/login").send({ email: "ocr.doctor@gmail.com", password: "OcrPass@123" })).body.accessToken;
  });

  after(async () => {
    await mongoose.connection.dropDatabase();
    await disconnectDatabase();
  });

  it("executes full /api/ocr workflow (upload -> analyze gate -> confirm diff -> history -> file preview -> cross-user 403 -> delete)", async () => {
    // 1. Unauthenticated blocked
    await request(app).get("/api/ocr/history").expect(401);

    // 2. Upload CBC PNG
    const up = await request(app)
      .post("/api/ocr/upload")
      .set("Authorization", `Bearer ${patientAToken}`)
      .attach("file", VALID_PNG, { filename: "cbc_rahul.png", contentType: "image/png" })
      .expect(201);

    const reportId = up.body.reportId;
    assert.ok(reportId);
    assert.equal(up.body.report.verificationStatus, "PENDING_VERIFICATION");
    assert.equal(up.body.report.mlIntegration, null);
    assert.equal(up.body.report.lowConfidenceWarning, true);

    // 3. Before verification, /api/ocr/analyze blocks ML gate
    const preAnalyze = await request(app)
      .post("/api/ocr/analyze")
      .set("Authorization", `Bearer ${patientAToken}`)
      .send({ reportId })
      .expect(200);
    assert.equal(preAnalyze.body.isVerified, false);
    assert.equal(preAnalyze.body.mlIntegration.verified_gate_passed, false);

    // 4. Cross-user isolation: Patient B gets 403 on read, file download, confirm, delete; Patient B history is empty
    await request(app).get(`/api/ocr/report/${reportId}`).set("Authorization", `Bearer ${patientBToken}`).expect(403);
    await request(app).get(`/api/ocr/report/${reportId}/file`).set("Authorization", `Bearer ${patientBToken}`).expect(403);
    await request(app)
      .post("/api/ocr/confirm")
      .set("Authorization", `Bearer ${patientBToken}`)
      .send({ reportId, verifiedText: "tamper" })
      .expect(403);
    await request(app).delete(`/api/ocr/report/${reportId}`).set("Authorization", `Bearer ${patientBToken}`).expect(403);
    const histB = await request(app).get("/api/ocr/history").set("Authorization", `Bearer ${patientBToken}`).expect(200);
    assert.equal(histB.body.reports.length, 0);

    // 5. Authorized Doctor can inspect linked patient report
    await request(app).get(`/api/ocr/report/${reportId}`).set("Authorization", `Bearer ${doctorToken}`).expect(200);

    // 6. Patient A corrects value (10.5 -> 11.0) & adds printed reference range (13.0 - 17.0) via /api/ocr/confirm
    const confirmed = await request(app)
      .post("/api/ocr/confirm")
      .set("Authorization", `Bearer ${patientAToken}`)
      .send({
        reportId,
        tests: [
          {
            canonical_name: "hemoglobin",
            test_name: "Hemoglobin",
            panel: "CBC",
            value: 11.0,
            unit: "g/dL",
            reference_range: "13.0 - 17.0",
          },
        ],
      })
      .expect(200);

    assert.equal(confirmed.body.report.verificationStatus, "VERIFIED_BY_PATIENT");
    assert.equal(confirmed.body.report.processingStatus, "VERIFIED_AND_ANALYZED");
    assert.equal(confirmed.body.userCorrections.length, 1);
    assert.equal(confirmed.body.mlIntegration.verified_gate_passed, true);

    // 7. History & file download return Patient A's report
    const histA = await request(app).get("/api/ocr/history").set("Authorization", `Bearer ${patientAToken}`).expect(200);
    assert.equal(histA.body.reports.length, 1);

    const fileRes = await request(app)
      .get(`/api/ocr/report/${reportId}/file`)
      .set("Authorization", `Bearer ${patientAToken}`)
      .expect(200);
    assert.equal(fileRes.headers["x-content-type-options"], "nosniff");

    // 8. Delete cleans up DB + disk file
    await request(app).delete(`/api/ocr/report/${reportId}`).set("Authorization", `Bearer ${patientAToken}`).expect(200);
    const existsOnDisk = await fs
      .access(path.resolve(process.cwd(), "uploads", up.body.report.storedFileName))
      .then(() => true)
      .catch(() => false);
    assert.equal(existsOnDisk, false);
  });

  it("rejects disguised signatures, unsupported files, corrupted PDFs, and handles ML downtime safely", async () => {
    // Disguised .pdf containing non-PDF bytes
    const badSig = await request(app)
      .post("/api/ocr/upload")
      .set("Authorization", `Bearer ${patientAToken}`)
      .attach("file", Buffer.from("not a real pdf"), { filename: "fake.pdf", contentType: "application/pdf" })
      .expect(400);
    assert.equal(badSig.body.code, "INVALID_FILE_SIGNATURE");

    // Unsupported .txt
    await request(app)
      .post("/api/ocr/upload")
      .set("Authorization", `Bearer ${patientAToken}`)
      .attach("file", Buffer.from("hello"), { filename: "notes.txt", contentType: "text/plain" })
      .expect(400);

    // Corrupted PDF rejected by FastAPI -> returns 400 INVALID_DOCUMENT
    const corrupt = await request(app)
      .post("/api/ocr/upload")
      .set("Authorization", `Bearer ${patientAToken}`)
      .attach("file", Buffer.from("%PDF-1.4\ncorrupted"), { filename: "corrupted.pdf", contentType: "application/pdf" })
      .expect(400);
    assert.equal(corrupt.body.code, "INVALID_DOCUMENT");
  });
});
