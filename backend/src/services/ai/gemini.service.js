/**
 * Configurable Gemini LLM Provider Abstraction (Backend Only).
 *
 * When GEMINI_API_KEY is configured, calls Gemini `generateContent` with strict
 * JSON schema prompts, bounded timeouts, and schema validation.
 * When unconfigured (or when API calls fail / return malformed JSON), gracefully
 * falls back to deterministic rule-based extraction without fabricating AI output.
 */

import { env } from "../../config/env.js";

const GEMINI_ENDPOINT_BASE = "https://generativelanguage.googleapis.com/v1beta/models";

function safeParseJson(rawText) {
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

async function callGeminiJson({ prompt, timeoutMs = 7000 }) {
  if (!env.geminiApiKey) {
    return { configured: false, ok: false, data: null, reason: "GEMINI_API_KEY not configured" };
  }

  const url = `${GEMINI_ENDPOINT_BASE}/${encodeURIComponent(env.geminiModel)}:generateContent?key=${encodeURIComponent(env.geminiApiKey)}`;
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.1,
          responseMimeType: "application/json",
        },
      }),
      signal: AbortSignal.timeout(timeoutMs),
    });

    if (!res.ok) {
      return { configured: true, ok: false, data: null, reason: `Gemini HTTP ${res.status}` };
    }

    const payload = await res.json();
    const candidateText = payload?.candidates?.[0]?.content?.parts?.[0]?.text || "";
    const parsed = safeParseJson(candidateText);
    if (!parsed || typeof parsed !== "object") {
      return { configured: true, ok: false, data: null, reason: "Malformed JSON returned by Gemini" };
    }
    return { configured: true, ok: true, data: parsed };
  } catch (err) {
    return { configured: true, ok: false, data: null, reason: err.message };
  }
}

/**
 * Extract structured clinical concepts from English, Hindi, or Hinglish patient message via Gemini.
 * Never throws; always returns deterministic fallback status if unavailable.
 */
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

  const result = await callGeminiJson({ prompt, timeoutMs: 6500 });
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

/**
 * Generate structured triage reasoning & doctor handoff questions via Gemini (or deterministic fallback).
 */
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

    const res = await callGeminiJson({ prompt, timeoutMs: 7500 });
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

  // Honest deterministic fallback when Gemini API key is absent or API call fails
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
