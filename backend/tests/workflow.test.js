import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import { after, before, describe, it } from "node:test";
import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import request from "supertest";

import { createApp } from "../src/app.js";
import { connectDatabase, disconnectDatabase } from "../src/config/db.js";
import { buildDefaultWeeklySchedule } from "../src/controllers/doctors.controller.js";
import { DoctorAvailability } from "../src/models/DoctorAvailability.model.js";
import { DOCTOR_VERIFICATION_STATUS, DoctorProfile } from "../src/models/DoctorProfile.model.js";
import { Specialization } from "../src/models/Specialization.model.js";
import { ACCOUNT_STATUS, USER_ROLES, User } from "../src/models/User.model.js";

const TEST_MONGO_URI = "mongodb://127.0.0.1:27017/smart-health-triage-workflow-test";

describe("Smart Health Triage — Doctors, Appointments, Notes, OCR Reports & Admin RBAC", () => {
  let app;
  let patientToken;
  let doctorToken;
  let adminToken;
  let verifiedDoctorProfile;
  let pendingDoctorProfile;
  let futureWeekday;

  before(async () => {
    process.env.NODE_ENV = "test";
    await connectDatabase(TEST_MONGO_URI);
    await mongoose.connection.dropDatabase();
    await User.syncIndexes();

    const spec = await Specialization.create({
      name: "Cardiologist",
      slug: "cardiologist",
      symptomHint: "Chest pain",
      active: true,
    });

    const hash = await bcrypt.hash("WorkPass@123", 4);
    await User.create({
      name: "Patient One",
      email: "wf.patient@gmail.com",
      normalizedEmail: "wf.patient@gmail.com",
      phone: "+919222200001",
      normalizedPhone: "+919222200001",
      passwordHash: hash,
      role: USER_ROLES.PATIENT,
      emailVerified: true,
      phoneVerified: true,
      accountStatus: ACCOUNT_STATUS.ACTIVE,
      termsAcceptedAt: new Date(),
    });
    const docUser = await User.create({
      name: "Dr. Verified",
      email: "wf.doctor@gmail.com",
      normalizedEmail: "wf.doctor@gmail.com",
      phone: "+919222200002",
      normalizedPhone: "+919222200002",
      passwordHash: hash,
      role: USER_ROLES.DOCTOR,
      emailVerified: true,
      phoneVerified: true,
      accountStatus: ACCOUNT_STATUS.ACTIVE,
      termsAcceptedAt: new Date(),
    });
    const pendingDocUser = await User.create({
      name: "Dr. Pending",
      email: "wf.pending@gmail.com",
      normalizedEmail: "wf.pending@gmail.com",
      phone: "+919222200003",
      normalizedPhone: "+919222200003",
      passwordHash: hash,
      role: USER_ROLES.DOCTOR,
      emailVerified: true,
      phoneVerified: true,
      accountStatus: ACCOUNT_STATUS.ACTIVE,
      termsAcceptedAt: new Date(),
    });
    await User.create({
      name: "Admin One",
      email: "wf.admin@gmail.com",
      normalizedEmail: "wf.admin@gmail.com",
      phone: "+919222200004",
      normalizedPhone: "+919222200004",
      passwordHash: hash,
      role: USER_ROLES.ADMIN,
      emailVerified: true,
      phoneVerified: true,
      accountStatus: ACCOUNT_STATUS.ACTIVE,
      termsAcceptedAt: new Date(),
    });

    verifiedDoctorProfile = await DoctorProfile.create({
      userId: docUser._id,
      specializationId: spec._id,
      specializationName: spec.name,
      registrationNumber: "MCI-TEST-1",
      hospital: "Test Heart Center",
      city: "Bengaluru",
      consultationFee: 900,
      verificationStatus: DOCTOR_VERIFICATION_STATUS.VERIFIED,
    });
    await DoctorAvailability.create({
      doctorId: verifiedDoctorProfile._id,
      weeklySchedule: buildDefaultWeeklySchedule(),
      blockedDates: [],
    });

    pendingDoctorProfile = await DoctorProfile.create({
      userId: pendingDocUser._id,
      specializationId: spec._id,
      specializationName: spec.name,
      registrationNumber: "MCI-TEST-2",
      verificationStatus: DOCTOR_VERIFICATION_STATUS.PENDING,
    });

    // Pick a deterministic future Monday/Tuesday
    const d = new Date(Date.now() + 3 * 86_400_000);
    while (d.getDay() === 0 || d.getDay() === 6) d.setDate(d.getDate() + 1);
    futureWeekday = d.toISOString().slice(0, 10);

    app = createApp({
      disableRateLimit: true,
      extractOcrFn: async () => ({
        available: true,
        ocr_engine: "opencv+easyocr",
        ocr_available: true,
        document_type: "LAB_REPORT",
        report_date: "2026-11-20",
        raw_text: "Hemoglobin: 14.1 g/dL",
        average_confidence: 0.94,
        structured_fields: [{ test_name: "Hemoglobin", value: "14.1", unit: "g/dL", reference_range: "12-17" }],
        warnings: [],
      }),
    });

    patientToken = (await request(app).post("/api/auth/login").send({ email: "wf.patient@gmail.com", password: "WorkPass@123" })).body.accessToken;
    doctorToken = (await request(app).post("/api/auth/login").send({ email: "wf.doctor@gmail.com", password: "WorkPass@123" })).body.accessToken;
    adminToken = (await request(app).post("/api/auth/login").send({ email: "wf.admin@gmail.com", password: "WorkPass@123" })).body.accessToken;
  });

  after(async () => {
    await mongoose.connection.dropDatabase();
    await disconnectDatabase();
  });

  it("Doctor search excludes PENDING doctors, prevents double-booking (409) and past dates (400), and supports reschedule/cancel/notes", async () => {
    const searchRes = await request(app).get("/api/doctors?specialization=Cardiologist").expect(200);
    assert.equal(searchRes.body.doctors.length, 1);
    assert.equal(searchRes.body.doctors[0].name, "Dr. Verified");

    const slotsRes = await request(app)
      .get(`/api/doctors/${verifiedDoctorProfile._id}/slots?date=${futureWeekday}`)
      .set("Authorization", `Bearer ${patientToken}`)
      .expect(200);
    assert.ok(slotsRes.body.slots.some((s) => s.slot === "10:00 AM" && s.available));

    // Past date rejected
    await request(app)
      .post("/api/appointments")
      .set("Authorization", `Bearer ${patientToken}`)
      .send({ doctorId: String(verifiedDoctorProfile._id), date: "2020-01-01", slot: "10:00 AM" })
      .expect(400);

    // Book valid slot
    const bookRes = await request(app)
      .post("/api/appointments")
      .set("Authorization", `Bearer ${patientToken}`)
      .send({ doctorId: String(verifiedDoctorProfile._id), date: futureWeekday, slot: "10:00 AM", chiefComplaint: "Palpitations" })
      .expect(201);
    const aptId = bookRes.body.appointment._id;

    // Double-booking same slot rejected with 409 CONFLICT
    const dupRes = await request(app)
      .post("/api/appointments")
      .set("Authorization", `Bearer ${patientToken}`)
      .send({ doctorId: String(verifiedDoctorProfile._id), date: futureWeekday, slot: "10:00 AM" })
      .expect(409);
    assert.equal(dupRes.body.code, "SLOT_CONFLICT");

    // Reschedule to 10:30 AM
    const resched = await request(app)
      .patch(`/api/appointments/${aptId}/reschedule`)
      .set("Authorization", `Bearer ${patientToken}`)
      .send({ date: futureWeekday, slot: "10:30 AM" })
      .expect(200);
    assert.equal(resched.body.appointment.slot, "10:30 AM");

    // Doctor confirms & adds consultation note
    await request(app)
      .patch(`/api/appointments/${aptId}/status`)
      .set("Authorization", `Bearer ${doctorToken}`)
      .send({ status: "CONFIRMED" })
      .expect(200);

    const noteRes = await request(app)
      .post(`/api/appointments/${aptId}/notes`)
      .set("Authorization", `Bearer ${doctorToken}`)
      .send({ diagnosisNotes: "Normal sinus rhythm.", followUpPlan: "Repeat ECG if dizzy.", aiSummaryVerified: true })
      .expect(201);
    assert.equal(noteRes.body.note.aiSummaryVerified, true);

    // Patient cancels
    await request(app)
      .patch(`/api/appointments/${aptId}/cancel`)
      .set("Authorization", `Bearer ${patientToken}`)
      .send({ reason: "Schedule change" })
      .expect(200);
  });

  it("Medical report upload validates file type, stores OCR result as PENDING_VERIFICATION, and enforces patient verification", async () => {
    const fakePng = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00]);
    const upRes = await request(app)
      .post("/api/reports/upload")
      .set("Authorization", `Bearer ${patientToken}`)
      .attach("file", fakePng, { filename: "cbc.png", contentType: "image/png" })
      .expect(201);

    const rep = upRes.body.report;
    assert.equal(rep.verificationStatus, "PENDING_VERIFICATION");
    assert.equal(rep.rawOcrText, "Hemoglobin: 14.1 g/dL");

    const verRes = await request(app)
      .patch(`/api/reports/${rep._id}/verify`)
      .set("Authorization", `Bearer ${patientToken}`)
      .send({ verifiedText: "Hemoglobin: 14.2 g/dL (Verified)" })
      .expect(200);
    assert.equal(verRes.body.report.verificationStatus, "VERIFIED_BY_PATIENT");

    // Clean up uploaded file
    await fs.unlink(path.resolve(process.cwd(), "uploads", rep.storedFileName)).catch(() => {});
  });

  it("Admin RBAC approves pending doctors, manages specializations, and returns live stats", async () => {
    await request(app)
      .get("/api/admin/stats")
      .set("Authorization", `Bearer ${patientToken}`)
      .expect(403);

    const statsRes = await request(app)
      .get("/api/admin/stats")
      .set("Authorization", `Bearer ${adminToken}`)
      .expect(200);
    assert.equal(statsRes.body.stats.pendingDoctorsCount, 1);

    await request(app)
      .patch(`/api/admin/doctors/${pendingDoctorProfile._id}/verify`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ verificationStatus: "VERIFIED" })
      .expect(200);

    const specRes = await request(app)
      .post("/api/admin/specializations")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ name: "Endocrinologist", symptomHint: "Diabetes, thyroid" })
      .expect(201);
    assert.equal(specRes.body.specialization.slug, "endocrinologist");
  });
});
