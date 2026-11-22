import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import request from "supertest";

import { createApp } from "../src/app.js";
import { connectDatabase, disconnectDatabase } from "../src/config/db.js";
import { TriageResult } from "../src/models/TriageResult.model.js";
import { TRIAGE_STAGES, TriageSession } from "../src/models/TriageSession.model.js";
import { ACCOUNT_STATUS, USER_ROLES, User } from "../src/models/User.model.js";
import { scanMessageForRedFlags } from "../src/services/safety/safetyEngine.service.js";
import { recommendSpecialist } from "../src/services/triage/specialistMapper.service.js";

const TEST_MONGO_URI = "mongodb://127.0.0.1:27017/smart-health-triage-triage-test";

describe("Smart Health Triage — Safety Engine, Multi-Turn AI, ML & Decision Engine", () => {
  let app;
  let patientToken;
  let otherPatientToken;

  before(async () => {
    process.env.NODE_ENV = "test";
    await connectDatabase(TEST_MONGO_URI);
    await mongoose.connection.dropDatabase();
    await User.syncIndexes();

    const hash = await bcrypt.hash("TestPass@123", 4);
    const p1 = await User.create({
      name: "Triage Patient",
      email: "triage.patient@gmail.com",
      normalizedEmail: "triage.patient@gmail.com",
      phone: "+919111100001",
      normalizedPhone: "+919111100001",
      passwordHash: hash,
      role: USER_ROLES.PATIENT,
      emailVerified: true,
      phoneVerified: true,
      accountStatus: ACCOUNT_STATUS.ACTIVE,
      termsAcceptedAt: new Date(),
    });
    await User.create({
      name: "Other Patient",
      email: "other.patient@gmail.com",
      normalizedEmail: "other.patient@gmail.com",
      phone: "+919111100002",
      normalizedPhone: "+919111100002",
      passwordHash: hash,
      role: USER_ROLES.PATIENT,
      emailVerified: true,
      phoneVerified: true,
      accountStatus: ACCOUNT_STATUS.ACTIVE,
      termsAcceptedAt: new Date(),
    });

    app = createApp({
      disableRateLimit: true,
      predictSymptomsFn: async ({ symptoms }) => ({
        available: true,
        model_name: "BernoulliNB_alpha0.1",
        model_version: "2.1.0-bernoullinb_alpha0.1-60cls-179sym",
        predictions: [
          { condition: "asthma", score: 0.72, rank: 1, recommended_specialization: "Pulmonologist" },
          { condition: "acute bronchitis", score: 0.21, rank: 2, recommended_specialization: "Pulmonologist" },
        ],
        matched_symptoms: symptoms,
        unmatched_symptoms: [],
        uncertainty: { entropy_bits: 0.91, normalized_entropy: 0.15, top1_top2_margin: 0.51, confidence_tier: "HIGH" },
        insufficient_information: false,
        ood_detected: false,
        ood_reasons: [],
        contributing_features: [{ symptom: symptoms[0], contribution_score: 2.4, direction: "supports", note: "test" }],
        recommended_specialization: "Pulmonologist",
        alternative_specialization: "General Physician",
        prediction_entropy_bits: 0.91,
      }),
      extractEntitiesFn: async () => ({
        configured: false,
        mode: "deterministic-fallback",
        provider: "rule-structured-engine",
        symptoms: [],
        deniedSymptoms: [],
        medications: [],
        conditions: [],
      }),
    });

    const l1 = await request(app).post("/api/auth/login").send({ email: p1.email, password: "TestPass@123" }).expect(200);
    patientToken = l1.body.accessToken;
    const l2 = await request(app).post("/api/auth/login").send({ email: "other.patient@gmail.com", password: "TestPass@123" }).expect(200);
    otherPatientToken = l2.body.accessToken;
  });

  after(async () => {
    await mongoose.connection.dropDatabase();
    await disconnectDatabase();
  });

  it("Safety Engine detects English/Hinglish/Hindi red flags while respecting clause negation", () => {
    assert.equal(scanMessageForRedFlags("I have dry cough, no chest pain and no fainting").length, 0);
    assert.ok(scanMessageForRedFlags("I have severe chest pain spreading to my left arm").some((h) => h.ruleId === "R-CHEST-01"));
    assert.ok(scanMessageForRedFlags("Mujhe saans nahi aa rahi hai").some((h) => h.ruleId === "R-BREATH-01"));
    assert.ok(scanMessageForRedFlags("Unka muh tedha ho gaya hai and slurred speech").some((h) => h.ruleId === "R-STROKE-01"));
    assert.ok(scanMessageForRedFlags("I want to end my life").some((h) => h.ruleId === "R-SUICIDE-01"));
  });

  it("Specialist Mapper uses General Physician fallback when ML detects insufficient info or is offline", () => {
    const fallbackInsufficient = recommendSpecialist({
      symptoms: ["fever"],
      mlResult: {
        available: true,
        insufficient_information: true,
        insufficient_information_reason: "Only 1 symptom",
        predictions: [{ condition: "sepsis", score: 0.25, rank: 1, recommended_specialization: "General Physician" }],
      },
    });
    assert.equal(fallbackInsufficient.recommendedSpecialization, "General Physician");

    const fallbackOffline = recommendSpecialist({
      symptoms: ["cough"],
      mlResult: { available: false, error: "ML timeout" },
    });
    assert.equal(fallbackOffline.recommendedSpecialization, "General Physician");
  });

  it("Multi-turn triage session rejects 'Hello' during EMERGENCY_SCREENING, completes flow, and persists ML result", async () => {
    const startRes = await request(app)
      .post("/api/triage/sessions")
      .set("Authorization", `Bearer ${patientToken}`)
      .send({ language: "hi-en", chiefComplaint: "Mujhe 4 din se dry cough aur wheezing hai" })
      .expect(201);

    const sessionId = startRes.body.session._id;
    assert.equal(startRes.body.session.stage, TRIAGE_STAGES.EMERGENCY_SCREENING);
    assert.equal(startRes.body.session.structuredState.duration.days, 4);

    // Greeting during emergency screening MUST NOT clear safety or advance stage
    const helloRes = await request(app)
      .post(`/api/triage/sessions/${sessionId}/messages`)
      .set("Authorization", `Bearer ${patientToken}`)
      .send({ message: "Hello" })
      .expect(200);
    assert.equal(helloRes.body.session.stage, TRIAGE_STAGES.EMERGENCY_SCREENING);
    assert.equal(helloRes.body.session.structuredState.safetyStatus, "NOT_SCREENED");

    // Ownership guard: other patient cannot access or post
    await request(app)
      .get(`/api/triage/sessions/${sessionId}`)
      .set("Authorization", `Bearer ${otherPatientToken}`)
      .expect(403);

    // Clear screening -> moves directly to severity since duration=4 days was prefilled!
    const clearRes = await request(app)
      .post(`/api/triage/sessions/${sessionId}/messages`)
      .set("Authorization", `Bearer ${patientToken}`)
      .send({ message: "No, none of those" })
      .expect(200);
    assert.equal(clearRes.body.session.stage, TRIAGE_STAGES.COLLECTING_SEVERITY);

    // Provide severity 6
    const sevRes = await request(app)
      .post(`/api/triage/sessions/${sessionId}/messages`)
      .set("Authorization", `Bearer ${patientToken}`)
      .send({ message: "6" })
      .expect(200);
    assert.equal(sevRes.body.session.stage, TRIAGE_STAGES.COLLECTING_ASSOCIATED_SYMPTOMS);

    // Fever? No
    await request(app)
      .post(`/api/triage/sessions/${sessionId}/messages`)
      .set("Authorization", `Bearer ${patientToken}`)
      .send({ message: "nahi" })
      .expect(200);

    // Other symptoms? No
    const otherRes = await request(app)
      .post(`/api/triage/sessions/${sessionId}/messages`)
      .set("Authorization", `Bearer ${patientToken}`)
      .send({ message: "no" })
      .expect(200);
    assert.equal(otherRes.body.session.stage, TRIAGE_STAGES.COLLECTING_MEDICAL_HISTORY);

    // Medical history -> asthma & salbutamol -> COMPLETES session and triggers ML + Decision Engine!
    const doneRes = await request(app)
      .post(`/api/triage/sessions/${sessionId}/messages`)
      .set("Authorization", `Bearer ${patientToken}`)
      .send({ message: "Yes I have asthma and use salbutamol inhaler" })
      .expect(200);

    assert.equal(doneRes.body.completed, true);
    assert.ok(doneRes.body.result);
    assert.equal(doneRes.body.result.recommendedSpecialization, "Pulmonologist");
    assert.equal(doneRes.body.result.mlPredictions.available, true);
    assert.equal(doneRes.body.result.finalUrgency, "URGENT"); // asthma + severity 6 -> URGENT conservative escalation

    const saved = await TriageResult.findById(doneRes.body.result._id);
    assert.ok(saved);
    assert.equal(saved.aiSummary.labelledAsAiGenerated, true);
  });

  it("Emergency red-flag immediately escalates to EMERGENCY and locks session", async () => {
    const startRes = await request(app)
      .post("/api/triage/sessions")
      .set("Authorization", `Bearer ${patientToken}`)
      .send({ language: "en", chiefComplaint: "I have mild chest pain" })
      .expect(201);

    const sessionId = startRes.body.session._id;
    const escRes = await request(app)
      .post(`/api/triage/sessions/${sessionId}/messages`)
      .set("Authorization", `Bearer ${patientToken}`)
      .send({ message: "Now it is spreading to my left arm and I am sweating" })
      .expect(200);

    assert.equal(escRes.body.emergency, true);
    assert.equal(escRes.body.session.status, "EMERGENCY_ESCALATED");
    assert.equal(escRes.body.result.finalUrgency, "EMERGENCY");
    assert.equal(escRes.body.result.emergencyRules.triggered, true);

    // Subsequent message keeps session locked in EMERGENCY_ESCALATED
    const lockedRes = await request(app)
      .post(`/api/triage/sessions/${sessionId}/messages`)
      .set("Authorization", `Bearer ${patientToken}`)
      .send({ message: "I feel a bit better now" })
      .expect(200);
    assert.equal(lockedRes.body.session.status, "EMERGENCY_ESCALATED");
  });

  it("ML unavailability never fabricates fake predictions", async () => {
    const offlineApp = createApp({
      disableRateLimit: true,
      predictSymptomsFn: async () => ({ available: false, error: "Connection refused", predictions: [] }),
    });
    const startRes = await request(offlineApp)
      .post("/api/triage/sessions")
      .set("Authorization", `Bearer ${patientToken}`)
      .send({ language: "en", chiefComplaint: "I have fatigue" })
      .expect(201);

    const completeRes = await request(offlineApp)
      .post(`/api/triage/sessions/${startRes.body.session._id}/complete`)
      .set("Authorization", `Bearer ${patientToken}`)
      .send({})
      .expect(200);

    assert.equal(completeRes.body.result.mlPredictions.available, false);
    assert.equal(completeRes.body.result.mlPredictions.predictions.length, 0);
    assert.equal(completeRes.body.result.possibleConditions.length, 0);
    assert.equal(completeRes.body.result.recommendedSpecialization, "General Physician");

    const neuroStartRes = await request(offlineApp)
      .post("/api/triage/sessions")
      .set("Authorization", `Bearer ${patientToken}`)
      .send({ language: "en", chiefComplaint: "I have headache and dizziness" })
      .expect(201);

    const neuroCompleteRes = await request(offlineApp)
      .post(`/api/triage/sessions/${neuroStartRes.body.session._id}/complete`)
      .set("Authorization", `Bearer ${patientToken}`)
      .send({})
      .expect(200);

    assert.equal(neuroCompleteRes.body.result.mlPredictions.available, false);
    assert.equal(neuroCompleteRes.body.result.mlPredictions.predictions.length, 0);
    assert.equal(neuroCompleteRes.body.result.recommendedSpecialization, "Neurologist");
  });
});
