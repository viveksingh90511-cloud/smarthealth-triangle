/**
 * Official Google Gen AI (`@google/genai`) Backend Service.
 *
 * Security & Reliability Guarantees:
 * - API key stays strictly server-side (`env.geminiApiKey`); never exposed to React.
 * - Configurable model (`env.geminiModel`, default `gemini-2.5-flash`) & bounded timeouts.
 * - Automatic exponential-backoff retries on transient 429 / 5xx / timeout errors.
 * - Strict backend schema validation so malformed LLM JSON never reaches callers or ML models.
 */

import { GoogleGenAI } from "@google/genai";
import { env } from "../../config/env.js";

const VALID_INTENTS = new Set([
  "symptom_reporting",
  "general_health_question",
  "medical_report_question",
  "medicine_question",
  "emergency",
  "greeting",
  "irrelevant",
]);

const VALID_LANGUAGES = new Set(["english", "hindi", "hinglish"]);
const VALID_URGENCIES = new Set(["self_care", "routine", "urgent", "emergency"]);

let cachedClient = null;
let cachedApiKey = null;

export function getGeminiClient() {
  if (!env.geminiApiKey) return null;
  if (!cachedClient || cachedApiKey !== env.geminiApiKey) {
    cachedClient = new GoogleGenAI({ apiKey: env.geminiApiKey });
    cachedApiKey = env.geminiApiKey;
  }
  return cachedClient;
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function withTimeout(promise, timeoutMs) {
  let timer;
  const timeoutPromise = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error(`Gemini request timed out after ${timeoutMs}ms`)), timeoutMs);
  });
  return Promise.race([promise, timeoutPromise]).finally(() => clearTimeout(timer));
}

export function safeParseJson(rawText) {
  if (!rawText || typeof rawText !== "string") return null;
  const cleaned = rawText
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/```\s*$/i, "")
    .trim();
  try {
    return JSON.parse(cleaned);
  } catch {
    const start = cleaned.indexOf("{");
    const end = cleaned.lastIndexOf("}");
    if (start !== -1 && end > start) {
      try {
        return JSON.parse(cleaned.slice(start, end + 1));
      } catch {
        return null;
      }
    }
    return null;
  }
}

function isRetryableError(err) {
  const status = err?.status ?? err?.statusCode ?? err?.code;
  if ([400, 401, 403, 404].includes(Number(status))) return false;
  if ([429, 500, 502, 503, 504].includes(Number(status))) return true;
  const msg = String(err?.message || "");
  return /429|500|502|503|504|rate.?limit|quota|timed out|timeout|econnreset|fetch failed|unavailable/i.test(msg);
}

export async function invokeGeminiJson({
  systemInstruction = "",
  userPrompt,
  timeoutMs = env.geminiTimeoutMs || 12000,
  maxRetries = env.geminiMaxRetries ?? 2,
  clientOverride = null,
}) {
  const ai = clientOverride || getGeminiClient();
  if (!ai) {
    return { configured: false, ok: false, data: null, reason: "GEMINI_API_KEY not configured" };
  }

  let lastReason = "Gemini API error";
  const attempts = Math.max(1, Number(maxRetries) + 1);

  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      const response = await withTimeout(
        ai.models.generateContent({
          model: env.geminiModel || "gemini-2.5-flash",
          contents: userPrompt,
          config: {
            ...(systemInstruction ? { systemInstruction } : {}),
            temperature: 0.2,
            responseMimeType: "application/json",
          },
        }),
        timeoutMs
      );

      const rawText =
        typeof response?.text === "string"
          ? response.text
          : response?.candidates?.[0]?.content?.parts?.[0]?.text || "";

      const parsed = safeParseJson(rawText);
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
        lastReason = "Malformed JSON returned by Gemini";
        if (attempt < attempts) {
          await sleep(300 * attempt);
          continue;
        }
        return { configured: true, ok: false, data: null, reason: lastReason };
      }

      return { configured: true, ok: true, data: parsed, attempts: attempt };
    } catch (err) {
      lastReason = err?.message || "Gemini request failed";
      if (!isRetryableError(err) || attempt === attempts) {
        break;
      }
      await sleep(350 * 2 ** (attempt - 1));
    }
  }

  return { configured: true, ok: false, data: null, reason: lastReason };
}

function sanitizeNullableStr(val) {
  if (val === null || val === undefined) return null;
  const s = String(val).trim();
  return s && s.toLowerCase() !== "null" ? s : null;
}

export function validateGeminiTriageResponse(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return { valid: false, reason: "Response must be a JSON object" };
  }

  const intentRaw = String(raw.intent || "").trim().toLowerCase();
  const intent = VALID_INTENTS.has(intentRaw) ? intentRaw : null;
  if (!intent) {
    return { valid: false, reason: `Unsupported intent: ${raw.intent}` };
  }

  const responseText = typeof raw.response === "string" ? raw.response.trim() : "";
  if (!responseText || (responseText.startsWith("{") && responseText.endsWith("}"))) {
    return { valid: false, reason: "Missing or non-conversational response field" };
  }

  const langRaw = String(raw.language || "english").trim().toLowerCase();
  const language = VALID_LANGUAGES.has(langRaw)
    ? langRaw
    : langRaw.includes("hi")
    ? "hinglish"
    : "english";

  const urgencyRaw = String(raw.urgency || "routine").trim().toLowerCase();
  const urgency = VALID_URGENCIES.has(urgencyRaw) ? urgencyRaw : "routine";

  const symptoms = Array.isArray(raw.symptoms)
    ? raw.symptoms
        .filter((s) => s && typeof s === "object" && String(s.name || "").trim())
        .map((s) => ({
          name: String(s.name).trim(),
          location: sanitizeNullableStr(s.location),
          duration: sanitizeNullableStr(s.duration),
          severity: s.severity === null || s.severity === undefined || s.severity === "" ? null : sanitizeNullableStr(s.severity),
          frequency: sanitizeNullableStr(s.frequency),
          status: sanitizeNullableStr(s.status),
        }))
    : [];

  const normList = (arr) =>
    Array.isArray(arr) ? arr.map((x) => String(x || "").trim()).filter(Boolean) : [];

  const rawDem = raw.demographics && typeof raw.demographics === "object" ? raw.demographics : {};
  const ageVal = typeof rawDem.age === "number" && rawDem.age > 0 && rawDem.age <= 120 ? rawDem.age : null;

  return {
    valid: true,
    data: {
      intent,
      language,
      understood_message: String(raw.understood_message || "").trim() || "Patient message processed",
      symptoms,
      associated_symptoms: normList(raw.associated_symptoms),
      denied_symptoms: normList(raw.denied_symptoms),
      medical_history: normList(raw.medical_history),
      current_medications: normList(raw.current_medications),
      demographics: {
        age: ageVal,
        gender: sanitizeNullableStr(rawDem.gender),
      },
      topic_changed: Boolean(raw.topic_changed),
      urgency,
      red_flags: normList(raw.red_flags),
      follow_up_question: sanitizeNullableStr(raw.follow_up_question),
      response: responseText,
      specialist_recommendation: sanitizeNullableStr(raw.specialist_recommendation),
      ready_for_ml: Boolean(raw.ready_for_ml),
    },
  };
}

export async function analyzeTriageTurnWithGemini({
  message,
  history = [],
  memory = {},
  canonicalVocabularyHint = [],
  clientOverride = null,
}) {
  if (!clientOverride && !env.geminiApiKey) {
    return { configured: false, ok: false, data: null, reason: "GEMINI_API_KEY not configured" };
  }

  const recentTurns = (Array.isArray(history) ? history : [])
    .slice(-10)
    .map((m) => `${m.sender}: ${m.text}`)
    .join("\n");

  const systemInstruction = [
    "You are Smart Health Triage, an empathetic, medically careful pre-consultation triage assistant.",
    "You fluently understand natural English, Hindi (Devanagari), Hinglish, informal Roman Hindi (e.g. 'pet me dard h', 'sir dukh rha h', 'bhot weakness h', 'pet me gas ban rhi hai'), spelling mistakes, and short contextual replies ('haan', 'nahi', 'kal se', 'right side mein', 'ab thoda better hai').",
    "CRITICAL RULES:",
    "1. NEVER fabricate symptoms, values, or history not stated by the user.",
    "2. NEVER claim a definitive medical diagnosis.",
    "3. Respond naturally in the SAME language style as the user (English -> English; Hinglish/Roman Hindi -> Hinglish; Hindi Devanagari -> Hindi).",
    "4. Ask AT MOST ONE focused follow-up question per turn and NEVER repeat questions already answered or listed in askedTopics.",
    "5. Remember conversation memory: short replies like 'right side mein', 'continuous hai', 'haan ab thoda better hai' refer to prior reported symptoms.",
    "6. Detect topic changes cleanly.",
    "7. Do NOT recommend a specialist prematurely on the first vague message unless urgent/emergency signs exist.",
    "8. Prioritize urgent/emergency warning signs immediately (e.g., severe breathing difficulty, chest pain with sweat/radiation, stroke signs, uncontrolled bleeding, continuous right-side abdominal pain + vomiting -> urgent/emergency).",
    "9. Set ready_for_ml=true ONLY when validated symptom details + enough context (duration/frequency/severity or multiple clear symptoms) are collected AND intent='symptom_reporting'. Keep ready_for_ml=false for greetings, irrelevant weather/chat questions, single vague symptoms, or emergencies.",
    "10. Output STRICT JSON ONLY matching this exact schema:",
    "{ intent: 'symptom_reporting'|'general_health_question'|'medical_report_question'|'medicine_question'|'emergency'|'greeting'|'irrelevant', language: 'english'|'hindi'|'hinglish', understood_message: string, symptoms: [{ name: string, location: string|null, duration: string|null, severity: string|null, frequency: string|null, status: string|null }], associated_symptoms: string[], denied_symptoms: string[], medical_history: string[], current_medications: string[], demographics: { age: number|null, gender: string|null }, topic_changed: boolean, urgency: 'self_care'|'routine'|'urgent'|'emergency', red_flags: string[], follow_up_question: string|null, response: string, specialist_recommendation: string|null, ready_for_ml: boolean }",
  ].join("\n");

  const userPrompt = [
    `Known Canonical ML Symptoms (subset): ${canonicalVocabularyHint.slice(0, 60).join(", ")}`,
    `Current Conversation Memory: ${JSON.stringify(memory || {})}`,
    `Recent Transcript:\n${recentTurns || "(New conversation)"}`,
    `Latest User Message: ${JSON.stringify(message)}`,
  ].join("\n\n");

  const rawRes = await invokeGeminiJson({
    systemInstruction,
    userPrompt,
    clientOverride,
  });

  if (!rawRes.ok || !rawRes.data) {
    return rawRes;
  }

  const check = validateGeminiTriageResponse(rawRes.data);
  if (!check.valid) {
    return { configured: true, ok: false, data: null, reason: `Schema validation failed: ${check.reason}` };
  }

  return {
    configured: true,
    ok: true,
    provider: `gemini:${env.geminiModel}`,
    mode: "gemini-live",
    data: check.data,
  };
}

export async function generateMlExplanationWithGemini({
  language = "english",
  memory = {},
  mlResult = {},
  specialistInfo = {},
  finalUrgency = "ROUTINE",
  clientOverride = null,
}) {
  if (!clientOverride && !env.geminiApiKey) {
    return { ok: false, response: null };
  }

  const systemInstruction = [
    "You are Smart Health Triage explaining pre-consultation triage findings clearly in the user's language (English, Hindi, or Hinglish).",
    "Do NOT claim a definitive diagnosis. Keep tone calm, clear, and concise (3-5 sentences).",
    "Mention symptom summary, urgency tier, top possible pattern(s) ONLY as non-diagnostic pattern similarities from the ML model, and recommend consulting the suggested specialist.",
    'Return strict JSON: { "response": string, "explanation": string }',
  ].join("\n");

  const userPrompt = JSON.stringify({
    language,
    symptoms: memory.symptoms || [],
    associated_symptoms: memory.associatedSymptoms || [],
    finalUrgency,
    recommendedSpecialization: specialistInfo.recommendedSpecialization || "General Physician",
    mlTopPredictions: (mlResult.predictions || []).slice(0, 3),
    oodDetected: Boolean(mlResult.ood_detected),
    insufficientInfo: Boolean(mlResult.insufficient_information),
  });

  const res = await invokeGeminiJson({
    systemInstruction,
    userPrompt,
    clientOverride,
  });
  if (!res.ok || !res.data || typeof res.data.response !== "string" || !res.data.response.trim()) {
    return { ok: false, response: null };
  }

  return {
    ok: true,
    response: res.data.response.trim(),
    explanation: typeof res.data.explanation === "string" ? res.data.explanation.trim() : "",
  };
}

export async function extractStructuredEntitiesWithLlm({ message, activeQuestion, canonicalVocabularyHint }) {
  if (!env.geminiApiKey) {
    return {
      configured: false,
      mode: "deterministic-fallback",
      provider: "rule-structured-engine",
      symptoms: [],
      deniedSymptoms: [],
      medications: [],
      conditions: [],
    };
  }

  const prompt = [
    "You are a medical triage intake entity extractor supporting English, Hindi, and Hinglish.",
    "Do NOT diagnose. Extract ONLY explicitly stated facts from the patient's message.",
    `Current assistant question: ${activeQuestion || "Describe symptoms"}`,
    `Canonical symptom keys subset: ${canonicalVocabularyHint.slice(0, 45).join(", ")}`,
    `Patient message: ${JSON.stringify(message)}`,
    "Return strict JSON with keys:",
    '{ "symptoms": string[], "deniedSymptoms": string[], "conditions": string[], "medications": string[], "durationDays": number|null, "severity1to10": number|null }',
  ].join("\n");

  const result = await invokeGeminiJson({ userPrompt: prompt, timeoutMs: 6500 });
  if (!result.ok || !result.data) {
    return {
      configured: true,
      mode: "deterministic-fallback",
      provider: "rule-structured-engine",
      error: result.reason,
      symptoms: [],
      deniedSymptoms: [],
      medications: [],
      conditions: [],
    };
  }

  return {
    configured: true,
    mode: "gemini-live",
    provider: `gemini:${env.geminiModel}`,
    symptoms: Array.isArray(result.data.symptoms) ? result.data.symptoms.map(String) : [],
    deniedSymptoms: Array.isArray(result.data.deniedSymptoms) ? result.data.deniedSymptoms.map(String) : [],
    conditions: Array.isArray(result.data.conditions) ? result.data.conditions.map(String) : [],
    medications: Array.isArray(result.data.medications) ? result.data.medications.map(String) : [],
    durationDays: typeof result.data.durationDays === "number" ? result.data.durationDays : null,
    severity1to10: typeof result.data.severity1to10 === "number" ? result.data.severity1to10 : null,
  };
}

export async function generateTriageAssessmentWithLlm({
  chiefComplaint,
  symptoms,
  duration,
  severity,
  medicalHistory,
  medications,
  mlPredictions,
  emergencyTriggered,
}) {
  const validTiers = new Set(["SELF_CARE", "ROUTINE", "URGENT", "EMERGENCY"]);

  if (env.geminiApiKey) {
    const prompt = [
      "You are a pre-consultation clinical triage summarization assistant (educational prototype).",
      "NEVER invent patient facts. Use only the provided structured record.",
      `Chief complaint: ${chiefComplaint}`,
      `Confirmed symptoms: ${symptoms.join(", ") || "None"}`,
      `Duration: ${duration}`,
      `Severity: ${severity}`,
      `History: ${medicalHistory.join(", ") || "None reported"}`,
      `Medications: ${medications.join(", ") || "None reported"}`,
      `ML top candidates: ${(mlPredictions || []).slice(0, 3).map((p) => `${p.condition} (${p.score})`).join(", ") || "Unavailable"}`,
      `Emergency red flags triggered: ${emergencyTriggered}`,
      "Return strict JSON:",
      '{ "urgencySuggestion": "SELF_CARE|ROUTINE|URGENT|EMERGENCY", "summary": string, "explanation": string, "unansweredQuestions": string[] }',
    ].join("\n");

    const res = await invokeGeminiJson({ userPrompt: prompt, timeoutMs: 7500 });
    if (res.ok && res.data) {
      const tier = String(res.data.urgencySuggestion || "ROUTINE").toUpperCase();
      return {
        provider: `gemini:${env.geminiModel}`,
        mode: "gemini-live",
        configured: true,
        urgencySuggestion: validTiers.has(tier) ? tier : "ROUTINE",
        summary: String(res.data.summary || "").trim() || `Pre-consultation summary for: ${chiefComplaint}.`,
        explanation: String(res.data.explanation || "").trim() || "Generated with Gemini structured intake synthesis.",
        unansweredQuestions: Array.isArray(res.data.unansweredQuestions)
          ? res.data.unansweredQuestions.map(String).slice(0, 5)
          : [],
      };
    }
  }

  const sevNum = parseInt(String(severity || "").match(/\d+/)?.[0] || "0", 10);
  let fallbackTier = "ROUTINE";
  if (emergencyTriggered) fallbackTier = "EMERGENCY";
  else if (sevNum >= 7 || symptoms.includes("shortness_of_breath") || symptoms.includes("sharp_chest_pain")) {
    fallbackTier = "URGENT";
  } else if (sevNum > 0 && sevNum <= 3 && symptoms.length <= 2) {
    fallbackTier = "SELF_CARE";
  }

  const symLabels = symptoms.map((s) => s.replaceAll("_", " "));
  const unanswered = [];
  if (duration === "Not provided") unanswered.push("Exact symptom onset date and progression?");
  if (severity === "Not provided") unanswered.push("Current symptom severity rating (1-10)?");
  if (!medications.length) unanswered.push("Any over-the-counter or prescription medications taken recently?");
  if (!unanswered.length) unanswered.push("Any recent vital sign readings (temperature, pulse, SpO2, BP)?");

  return {
    provider: "rule-structured-engine",
    mode: "deterministic-fallback",
    configured: Boolean(env.geminiApiKey),
    urgencySuggestion: fallbackTier,
    summary: `Patient presents with ${chiefComplaint || "reported symptoms"} (${symLabels.join(", ") || "no structured tokens matched"}); duration: ${duration}; severity: ${severity}.`,
    explanation: env.geminiApiKey
      ? "Gemini API fallback triggered; urgency assessed conservatively using structured symptoms and severity."
      : "Deterministic structured intake engine active (configure GEMINI_API_KEY in backend/.env for live Gemini synthesis).",
    unansweredQuestions: unanswered,
  };
}
