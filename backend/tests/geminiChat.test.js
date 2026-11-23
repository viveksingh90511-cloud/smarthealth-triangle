import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import request from "supertest";

import { createApp } from "../src/app.js";
import { connectDatabase, disconnectDatabase } from "../src/config/db.js";
import { ConversationMessage } from "../src/models/ConversationMessage.model.js";
import { TriageSession } from "../src/models/TriageSession.model.js";
import { ACCOUNT_STATUS, USER_ROLES, User } from "../src/models/User.model.js";
import { analyzeTriageTurnWithGemini, invokeGeminiJson, validateGeminiTriageResponse } from "../src/services/ai/geminiService.js";
import { analyzeTriageTurnFallback } from "../src/services/triage/naturalLanguageFallback.service.js";

const TEST_MONGO_URI = "mongodb://127.0.0.1:27017/smart-health-triage-gemini-chat-test";

describe("Smart Health Triage — Gemini Conversational AI, NLU, Memory & ML Orchestration", () => {
  let app;
  let patientAToken;
  let patientBToken;
  let mlCallCount = 0;

  before(async () => {
    process.env.NODE_ENV = "test";
    await connectDatabase(TEST_MONGO_URI);
    await mongoose.connection.dropDatabase();
    await User.syncIndexes();

    const hash = await bcrypt.hash("GeminiPass@123", 4);
    await User.create({
      name: "Patient One",
      email: "gem.patienta@gmail.com",
      normalizedEmail: "gem.patienta@gmail.com",
      phone: "+919444400001",
      normalizedPhone: "+919444400001",
      passwordHash: hash,
      role: USER_ROLES.PATIENT,
      emailVerified: true,
      phoneVerified: true,
      accountStatus: ACCOUNT_STATUS.ACTIVE,
      termsAcceptedAt: new Date(),
    });
    await User.create({
      name: "Patient Two",
      email: "gem.patientb@gmail.com",
      normalizedEmail: "gem.patientb@gmail.com",
      phone: "+919444400002",
      normalizedPhone: "+919444400002",
      passwordHash: hash,
      role: USER_ROLES.PATIENT,
      emailVerified: true,
      phoneVerified: true,
      accountStatus: ACCOUNT_STATUS.ACTIVE,
      termsAcceptedAt: new Date(),
    });

    app = createApp({
      disableRateLimit: true,
      predictSymptomsFn: async ({ symptoms }) => {
        mlCallCount += 1;
        return {
          available: true,
          model_name: "BernoulliNB_alpha0.1",
          model_version: "2.1.0-bernoullinb_alpha0.1-60cls-179sym",
          predictions: [
            { condition: "common cold", score: 0.68, rank: 1, recommended_specialization: "General Physician" },
            { condition: "migraine", score: 0.24, rank: 2, recommended_specialization: "Neurologist" },
          ],
          matched_symptoms: symptoms,
          unmatched_symptoms: [],
          uncertainty: { entropy_bits: 0.88, normalized_entropy: 0.14, top1_top2_margin: 0.44, confidence_tier: "MODERATE" },
          insufficient_information: false,
          ood_detected: false,
          ood_reasons: [],
          contributing_features: [{ symptom: symptoms[0], contribution_score: 1.9, direction: "supports", note: "test" }],
          recommended_specialization: "General Physician",
          alternative_specialization: "Neurologist",
          prediction_entropy_bits: 0.88,
        };
      },
      // Simulate real Gemini returning structured JSON or falling back gracefully when unconfigured
      chatWithGeminiFn: async ({ message, memory }) => analyzeTriageTurnFallback({ message, memory }),
      explainMlWithGeminiFn: async ({ language, mlResult, specialistInfo }) => ({
        ok: true,
        response: `Gemini synthesis (${language}): Your symptoms align statistically with ${mlResult.predictions?.[0]?.condition} (non-diagnostic). Please consult a ${specialistInfo.recommendedSpecialization}.`,
      }),
    });

    patientAToken = (
      await request(app).post("/api/auth/login").send({ email: "gem.patienta@gmail.com", password: "GeminiPass@123" })
    ).body.accessToken;
    patientBToken = (
      await request(app).post("/api/auth/login").send({ email: "gem.patientb@gmail.com", password: "GeminiPass@123" })
    ).body.accessToken;
  });

  after(async () => {
    await mongoose.connection.dropDatabase();
    await disconnectDatabase();
  });

  it("validates Gemini JSON schema, retries transient 429 errors via official SDK wrapper, and rejects malformed JSON", async () => {
    let calls = 0;
    const mockClientRetry = {
      models: {
        generateContent: async () => {
          calls += 1;
          if (calls === 1) {
            const err = new Error("429 Too Many Requests");
            err.status = 429;
            throw err;
          }
          return {
            text: JSON.stringify({
              intent: "symptom_reporting",
              language: "hinglish",
              understood_message: "User has headache since yesterday",
              symptoms: [{ name: "headache", location: null, duration: "since yesterday", severity: null, frequency: null }],
              associated_symptoms: [],
              urgency: "routine",
              red_flags: [],
              follow_up_question: "Dard 1 se 10 mein kitna tez hai?",
              response: "Samajh gaya, kal se sar dard hai. 1 se 10 mein yeh kitna tez lag raha hai?",
              specialist_recommendation: null,
              ready_for_ml: false,
            }),
          };
        },
      },
    };

    const okRes = await analyzeTriageTurnWithGemini({
      message: "sir dukh raha hai kal se",
      clientOverride: mockClientRetry,
    });
    assert.equal(calls, 2);
    assert.equal(okRes.ok, true);
    assert.equal(okRes.data.intent, "symptom_reporting");
    assert.equal(okRes.data.language, "hinglish");

    const invalidCheck = validateGeminiTriageResponse({ intent: "unknown_intent", response: "{raw json}" });
    assert.equal(invalidCheck.valid, false);

    const badJsonClient = {
      models: {
        generateContent: async () => ({ text: "not valid json {" }),
      },
    };
    const badRes = await invokeGeminiJson({ userPrompt: "hi", clientOverride: badJsonClient, maxRetries: 0 });
    assert.equal(badRes.ok, false);
  });

  it("handles all 10 natural language, Hinglish, typo, weather, greeting, emergency, and context cases accurately", async () => {
    mlCallCount = 0;

    // 1. "mere pet me dard h"
    const c1 = await request(app)
      .post("/api/triage/chat")
      .set("Authorization", `Bearer ${patientAToken}`)
      .send({ message: "mere pet me dard h" })
      .expect(200);
    assert.equal(c1.body.structured.intent, "symptom_reporting");
    assert.equal(c1.body.structured.language, "hinglish");
    assert.ok(c1.body.memory.symptoms.some((s) => s.canonicalKey === "sharp_abdominal_pain"));
    assert.equal(c1.body.mlUsed, false);

    // 10. Contextual continuation: "haan ab thoda better hai" -> retains abdominal pain + marks improving
    const c10 = await request(app)
      .post("/api/triage/chat")
      .set("Authorization", `Bearer ${patientAToken}`)
      .send({ message: "haan ab thoda better hai", conversationId: c1.body.conversationId })
      .expect(200);
    assert.equal(c10.body.memory.symptoms[0].status, "improving");
    assert.match(c10.body.reply.text, /abdominal pain/i);

    // 2. "sir dukh raha hai kal se"
    const c2 = await request(app)
      .post("/api/triage/chat")
      .set("Authorization", `Bearer ${patientAToken}`)
      .send({ message: "sir dukh raha hai kal se" })
      .expect(200);
    assert.equal(c2.body.structured.language, "hinglish");
    assert.equal(c2.body.memory.symptoms[0].canonicalKey, "headache");
    assert.ok(c2.body.memory.symptoms[0].duration);

    // 3. "I am feeling weak"
    const c3 = await request(app)
      .post("/api/triage/chat")
      .set("Authorization", `Bearer ${patientAToken}`)
      .send({ message: "I am feeling weak" })
      .expect(200);
    assert.equal(c3.body.structured.language, "english");
    assert.equal(c3.body.memory.symptoms[0].canonicalKey, "weakness");

    // 4. "mujhe bhot thakan hoti h"
    const c4 = await request(app)
      .post("/api/triage/chat")
      .set("Authorization", `Bearer ${patientAToken}`)
      .send({ message: "mujhe bhot thakan hoti h" })
      .expect(200);
    assert.equal(c4.body.structured.language, "hinglish");
    assert.equal(c4.body.memory.symptoms[0].canonicalKey, "fatigue");

    // 5. "I have fever and headache" -> Turn 1 collects both without calling ML prematurely; Turn 2 supplies duration -> calls ML!
    const c5a = await request(app)
      .post("/api/triage/chat")
      .set("Authorization", `Bearer ${patientAToken}`)
      .send({ message: "I have fever and headache" })
      .expect(200);
    assert.equal(c5a.body.memory.symptoms.length, 2);
    assert.equal(c5a.body.mlUsed, false);

    const c5b = await request(app)
      .post("/api/triage/chat")
      .set("Authorization", `Bearer ${patientAToken}`)
      .send({ message: "since yesterday and severity 6", conversationId: c5a.body.conversationId })
      .expect(200);
    assert.equal(c5b.body.mlUsed, true);
    assert.ok(c5b.body.result);
    assert.match(c5b.body.reply.text, /General Physician/);

    // 6. "pet me gas ban rhi hai"
    const c6 = await request(app)
      .post("/api/triage/chat")
      .set("Authorization", `Bearer ${patientAToken}`)
      .send({ message: "pet me gas ban rhi hai" })
      .expect(200);
    assert.equal(c6.body.structured.language, "hinglish");
    assert.equal(c6.body.memory.symptoms[0].canonicalKey, "stomach_bloating");

    // 7. "what is the weather today?" -> irrelevant, zero ML calls!
    const mlBeforeIrrelevant = mlCallCount;
    const c7 = await request(app)
      .post("/api/triage/chat")
      .set("Authorization", `Bearer ${patientAToken}`)
      .send({ message: "what is the weather today?" })
      .expect(200);
    assert.equal(c7.body.structured.intent, "irrelevant");
    assert.equal(c7.body.mlUsed, false);
    assert.equal(mlCallCount, mlBeforeIrrelevant);

    // 8. "hello bhai" -> greeting, zero ML calls!
    const c8 = await request(app)
      .post("/api/triage/chat")
      .set("Authorization", `Bearer ${patientAToken}`)
      .send({ message: "hello bhai" })
      .expect(200);
    assert.equal(c8.body.structured.intent, "greeting");
    assert.equal(c8.body.structured.language, "hinglish");
    assert.equal(c8.body.mlUsed, false);

    // 9. "I cannot breathe properly" -> immediate emergency detection!
    const c9 = await request(app)
      .post("/api/triage/chat")
      .set("Authorization", `Bearer ${patientAToken}`)
      .send({ message: "I cannot breathe properly" })
      .expect(200);
    assert.equal(c9.body.emergency, true);
    assert.equal(c9.body.structured.intent, "emergency");
    assert.equal(c9.body.mlUsed, false);
  });

  it("conducts the 3-turn abdominal pain conversation with persistent memory, single follow-ups, urgent escalation & history CRUD", async () => {
    const t1 = await request(app)
      .post("/api/triage/chat")
      .set("Authorization", `Bearer ${patientAToken}`)
      .send({ message: "Mere pet mein kal se dard ho raha hai." })
      .expect(200);
    const convId = t1.body.conversationId;
    assert.match(t1.body.reply.text, /upper part|lower part/i);
    assert.equal(t1.body.mlUsed, false);

    const t2 = await request(app)
      .post("/api/triage/chat")
      .set("Authorization", `Bearer ${patientAToken}`)
      .send({ message: "Right side mein.", conversationId: convId })
      .expect(200);
    assert.equal(t2.body.memory.symptoms[0].location, "right side");
    assert.match(t2.body.reply.text, /lagatar|continuous/i);

    const t3 = await request(app)
      .post("/api/triage/chat")
      .set("Authorization", `Bearer ${patientAToken}`)
      .send({ message: "Continuous hai aur vomiting bhi ho rahi hai.", conversationId: convId })
      .expect(200);
    assert.equal(t3.body.memory.symptoms[0].frequency, "continuous");
    assert.equal(t3.body.structured.urgency, "urgent");
    assert.ok(t3.body.structured.red_flags.length >= 1);
    assert.match(t3.body.reply.text, /urgently medical evaluation|emergency department/i);

    // Cross-user isolation on chat & history delete
    await request(app)
      .post("/api/triage/chat")
      .set("Authorization", `Bearer ${patientBToken}`)
      .send({ message: "hijack", conversationId: convId })
      .expect(403);
    await request(app)
      .delete(`/api/triage/history/${convId}`)
      .set("Authorization", `Bearer ${patientBToken}`)
      .expect(403);

    // Patient A sees conversation in GET /api/triage/history
    const histRes = await request(app)
      .get("/api/triage/history")
      .set("Authorization", `Bearer ${patientAToken}`)
      .expect(200);
    assert.ok(histRes.body.conversations.some((c) => c.conversationId === convId));

    // Delete cleans session & messages
    await request(app)
      .delete(`/api/triage/history/${convId}`)
      .set("Authorization", `Bearer ${patientAToken}`)
      .expect(200);
    assert.equal(await TriageSession.findById(convId), null);
    assert.equal(await ConversationMessage.countDocuments({ sessionId: convId }), 0);
  });
});
