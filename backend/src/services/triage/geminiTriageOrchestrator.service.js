/**
 * Gemini + Safety Engine + ML Conversational Triage Orchestrator.
 *
 * Implements the 7-stage conversational architecture:
 * User Message -> Independent Safety Check -> Gemini NLU (with Multilingual Fallback)
 * -> Context Memory Merge & Validation -> Validated Existing ML Prediction Model
 * -> Gemini/Language-Matched Explanation Generator -> Final Response.
 */

import { SESSION_STATUS, TRIAGE_STAGES } from "../../models/TriageSession.model.js";
import { analyzeTriageTurnWithGemini, generateMlExplanationWithGemini } from "../ai/geminiService.js";
import { predictSymptoms } from "../ml/mlClient.service.js";
import { scanMessageForRedFlags } from "../safety/safetyEngine.service.js";
import { evaluateTriageDecision } from "./decisionEngine.service.js";
import { CANONICAL_ML_SYMPTOMS, mapFreeTextSymptomToCanonicalKey } from "./lexicon.js";
import { analyzeTriageTurnFallback } from "./naturalLanguageFallback.service.js";

function initMemory(rawMem) {
  const m = rawMem && typeof rawMem === "object" ? rawMem : {};
  return {
    symptoms: Array.isArray(m.symptoms) ? m.symptoms.map((s) => ({ ...s })) : [],
    associatedSymptoms: Array.isArray(m.associatedSymptoms) ? [...m.associatedSymptoms] : [],
    deniedSymptoms: Array.isArray(m.deniedSymptoms) ? [...m.deniedSymptoms] : [],
    medicalHistory: Array.isArray(m.medicalHistory) ? [...m.medicalHistory] : [],
    currentMedications: Array.isArray(m.currentMedications) ? [...m.currentMedications] : [],
    demographics: {
      age: m.demographics?.age ?? null,
      gender: m.demographics?.gender ?? null,
    },
    askedTopics: Array.isArray(m.askedTopics) ? [...m.askedTopics] : [],
    lastIntent: m.lastIntent || null,
    detectedLanguage: m.detectedLanguage || "english",
    urgency: m.urgency || "routine",
    redFlags: Array.isArray(m.redFlags) ? [...m.redFlags] : [],
    specialistRecommendation: m.specialistRecommendation || null,
    readyForMl: Boolean(m.readyForMl),
    mlInvoked: Boolean(m.mlInvoked),
    lastUnderstoodMessage: m.lastUnderstoodMessage || "",
  };
}

function mergeUniqueStrings(base, additions) {
  const seen = new Set(base.map((x) => String(x).toLowerCase()));
  const out = [...base];
  for (const item of additions || []) {
    const clean = String(item || "").trim();
    if (clean && !seen.has(clean.toLowerCase())) {
      seen.add(clean.toLowerCase());
      out.push(clean);
    }
  }
  return out;
}

function inferAskedTopic(questionText) {
  if (!questionText) return null;
  const q = questionText.toLowerCase();
  if (/upper|lower|right|left|part|where|side|kidhar|kahan/.test(q)) return "location";
  if (/continuous|constant|comes and goes|lagatar|kabhi/.test(q)) return "frequency";
  if (/how long|kab se|days|hours|duration/.test(q)) return "duration";
  if (/scale|1 to 10|1 se 10|severe|severity|tez/.test(q)) return "severity";
  if (/associated|other symptom|aur symptom|saath|vomit|fever|bukhar|ulti/.test(q)) return "associated_symptoms";
  return null;
}

function mergeMemoryWithStructured(memory, structured) {
  const next = initMemory(memory);

  if (structured.topic_changed && structured.symptoms.length > 0 && structured.intent === "symptom_reporting") {
    // Preserve history while placing new topic first if user shifted to a brand-new complaint
    next.lastIntent = structured.intent;
  }

  for (const s of structured.symptoms || []) {
    const canonicalKey = s.canonicalKey || mapFreeTextSymptomToCanonicalKey(s.name, s.location || "");
    const existing = next.symptoms.find(
      (p) =>
        p.name.toLowerCase() === s.name.toLowerCase() ||
        (canonicalKey && p.canonicalKey && p.canonicalKey === canonicalKey)
    );
    if (existing) {
      if (s.location) existing.location = s.location;
      if (s.duration) existing.duration = s.duration;
      if (s.severity) existing.severity = s.severity;
      if (s.frequency) existing.frequency = s.frequency;
      if (s.status) existing.status = s.status;
      if (canonicalKey && !existing.canonicalKey) existing.canonicalKey = canonicalKey;
    } else {
      next.symptoms.push({
        name: s.name,
        canonicalKey: canonicalKey || null,
        location: s.location || null,
        duration: s.duration || null,
        severity: s.severity || null,
        frequency: s.frequency || null,
        status: s.status || "active",
      });
    }
  }

  next.associatedSymptoms = mergeUniqueStrings(next.associatedSymptoms, structured.associated_symptoms);
  next.deniedSymptoms = mergeUniqueStrings(next.deniedSymptoms, structured.denied_symptoms);
  next.medicalHistory = mergeUniqueStrings(next.medicalHistory, structured.medical_history);
  next.currentMedications = mergeUniqueStrings(next.currentMedications, structured.current_medications);
  if (structured.demographics?.age) next.demographics.age = structured.demographics.age;
  if (structured.demographics?.gender) next.demographics.gender = structured.demographics.gender;

  next.lastIntent = structured.intent;
  next.detectedLanguage = structured.language || next.detectedLanguage;
  next.urgency = structured.urgency || next.urgency;
  next.redFlags = mergeUniqueStrings(next.redFlags, structured.red_flags);
  next.lastUnderstoodMessage = structured.understood_message || next.lastUnderstoodMessage;

  const topic = inferAskedTopic(structured.follow_up_question);
  if (topic && !next.askedTopics.includes(topic)) {
    next.askedTopics.push(topic);
  }

  return next;
}

function collectValidatedCanonicalSymptoms(memory) {
  const keys = [];
  const seen = new Set();
  for (const s of memory.symptoms || []) {
    const ck = s.canonicalKey || mapFreeTextSymptomToCanonicalKey(s.name, s.location || "");
    if (ck && !seen.has(ck) && CANONICAL_ML_SYMPTOMS.includes(ck)) {
      seen.add(ck);
      keys.push(ck);
    }
  }
  for (const assoc of memory.associatedSymptoms || []) {
    const ck = mapFreeTextSymptomToCanonicalKey(assoc, "");
    if (ck && !seen.has(ck) && CANONICAL_ML_SYMPTOMS.includes(ck)) {
      seen.add(ck);
      keys.push(ck);
    }
  }
  return keys;
}

function syncStructuredStateFromMemory(sessionDoc, memory, isEmergency, redFlagHits) {
  const s = JSON.parse(JSON.stringify(sessionDoc.structuredState || {}));
  const canonical = collectValidatedCanonicalSymptoms(memory);
  const firstDur = memory.symptoms.find((item) => item.duration)?.duration || null;
  const firstSevStr = memory.symptoms.find((item) => item.severity)?.severity || null;
  const sevMatch = firstSevStr ? String(firstSevStr).match(/\b(\d{1,2})\b/) : null;

  s.confirmedSymptoms = canonical;
  s.deniedSymptoms = memory.deniedSymptoms || [];
  if (firstDur) {
    s.duration = { value: null, unit: null, days: s.duration?.days ?? 1, text: firstDur };
  }
  if (sevMatch) {
    const v = Math.min(10, Math.max(1, Number(sevMatch[1])));
    s.severity = { value: v, approximate: false };
  }
  s.medicalHistory = {
    conditions: memory.medicalHistory || [],
    denied: s.medicalHistory?.denied || [],
    noneReported: s.medicalHistory?.noneReported ?? null,
  };
  s.currentMedications = memory.currentMedications || [];
  s.safetyStatus = isEmergency ? "EMERGENCY" : canonical.length > 0 ? "CLEAR" : s.safetyStatus || "NOT_SCREENED";
  if (redFlagHits?.length) {
    s.triggeredRedFlags = [...(s.triggeredRedFlags || []), ...redFlagHits];
  }
  return s;
}

function buildMlFallbackExplanation(language, mlResult, specialistInfo, finalUrgency) {
  const top = (mlResult.predictions || [])[0];
  const spec = specialistInfo.recommendedSpecialization || "General Physician";
  if (language === "hinglish" || language === "hindi") {
    const patternNote = top
      ? `ML symptom pattern analysis ke anusaar yeh lakshan '${top.condition}' se milte-julte ho sakte hain (yeh final medical diagnosis nahi hai).`
      : "Aapke symptoms record kar liye gaye hain.";
    return `${patternNote} Urgency level: ${finalUrgency}. Kripya proper checkup ke liye ${spec} se consult karein.`;
  }
  const patternNote = top
    ? `Based on your validated symptoms, our statistical ML pattern model notes similarity with ${top.condition} (not a medical diagnosis).`
    : "Your validated symptom profile has been reviewed.";
  return `${patternNote} Suggested urgency: ${finalUrgency}. Please consult a ${spec} for clinical evaluation.`;
}

export async function processConversationalChatTurn({
  session,
  historyMessages = [],
  rawMessage,
  chatWithGeminiFn = analyzeTriageTurnWithGemini,
  explainMlWithGeminiFn = generateMlExplanationWithGemini,
  predictSymptomsFn = predictSymptoms,
  generateLlmAssessmentFn,
}) {
  const trimmed = String(rawMessage || "").trim();
  const baseMemory = initMemory(session.memory);

  // Stage 0: Independent Safety Scan ALWAYS runs first on every turn
  const priorCanonical = collectValidatedCanonicalSymptoms(baseMemory);
  const directRedFlags = scanMessageForRedFlags(trimmed, { confirmedSymptoms: priorCanonical });

  if (session.status === SESSION_STATUS.EMERGENCY_ESCALATED || directRedFlags.length > 0) {
    const fb = analyzeTriageTurnFallback({ message: trimmed, memory: baseMemory }).data;
    const redLabels = directRedFlags.map((r) => r.label);
    const mergedMem = mergeMemoryWithStructured(baseMemory, {
      ...fb,
      intent: "emergency",
      urgency: "emergency",
      red_flags: redLabels.length ? redLabels : baseMemory.redFlags,
      ready_for_ml: false,
    });
    const nextState = syncStructuredStateFromMemory(session, mergedMem, true, directRedFlags);
    const emergencyText =
      session.status === SESSION_STATUS.EMERGENCY_ESCALATED && directRedFlags.length === 0
        ? "This consultation was escalated due to emergency warning signs. Please seek immediate emergency medical care (call 112 / 108)."
        : fb.response;

    const structured = {
      intent: "emergency",
      language: fb.language,
      understood_message: fb.understood_message,
      symptoms: mergedMem.symptoms,
      associated_symptoms: mergedMem.associatedSymptoms,
      urgency: "emergency",
      red_flags: mergedMem.redFlags,
      follow_up_question: null,
      response: emergencyText,
      specialist_recommendation: "Emergency Medicine",
      ready_for_ml: false,
    };

    const decisionPayload = await evaluateTriageDecision({
      session: { ...session.toObject?.() || session, structuredState: nextState, chiefComplaint: session.chiefComplaint || trimmed },
      predictSymptomsFn: async () => ({ available: false, error: "Skipped during emergency escalation", predictions: [] }),
      generateLlmAssessmentFn,
    });

    return {
      emergency: true,
      completed: false,
      mlUsed: false,
      aiProvider: "independent-safety-engine",
      aiMode: "safety-priority-override",
      stage: TRIAGE_STAGES.EMERGENCY_ESCALATED,
      status: SESSION_STATUS.EMERGENCY_ESCALATED,
      chiefComplaint: session.chiefComplaint || trimmed,
      memory: mergedMem,
      structuredState: nextState,
      structured,
      reply: { sender: "SYSTEM", kind: "EMERGENCY", text: emergencyText },
      decisionPayload,
      safetyHits: directRedFlags,
    };
  }

  // Stage 1-4: Gemini Natural Language Understanding + Resilient Multilingual Fallback
  let nluRes = await chatWithGeminiFn({
    message: trimmed,
    history: historyMessages,
    memory: baseMemory,
    canonicalVocabularyHint: CANONICAL_ML_SYMPTOMS,
  });

  if (!nluRes?.ok || !nluRes?.data) {
    nluRes = analyzeTriageTurnFallback({ message: trimmed, memory: baseMemory });
  }

  const structured = { ...nluRes.data };
  const mergedMem = mergeMemoryWithStructured(baseMemory, structured);

  // Also check clinical red-flag escalation returned by Gemini (e.g., continuous right-side abdominal pain + vomiting)
  if (structured.intent === "emergency" || structured.urgency === "emergency") {
    const nextState = syncStructuredStateFromMemory(session, mergedMem, true, []);
    const decisionPayload = await evaluateTriageDecision({
      session: { ...session.toObject?.() || session, structuredState: nextState, chiefComplaint: session.chiefComplaint || trimmed },
      predictSymptomsFn: async () => ({ available: false, error: "Skipped during emergency escalation", predictions: [] }),
      generateLlmAssessmentFn,
    });
    return {
      emergency: true,
      completed: false,
      mlUsed: false,
      aiProvider: nluRes.provider || "gemini",
      aiMode: nluRes.mode || "gemini-live",
      stage: TRIAGE_STAGES.EMERGENCY_ESCALATED,
      status: SESSION_STATUS.EMERGENCY_ESCALATED,
      chiefComplaint: session.chiefComplaint || trimmed,
      memory: mergedMem,
      structuredState: nextState,
      structured,
      reply: { sender: "SYSTEM", kind: "EMERGENCY", text: structured.response },
      decisionPayload,
      safetyHits: [],
    };
  }

  const validatedCanonical = collectValidatedCanonicalSymptoms(mergedMem);
  const nextState = syncStructuredStateFromMemory(session, mergedMem, false, []);

  // Stage 5-6: Only invoke existing ML prediction model when validated canonical symptoms & context are sufficient
  const hasDuration = mergedMem.symptoms.some((s) => Boolean(s.duration));
  const hasDetails = mergedMem.symptoms.some((s) => Boolean(s.severity || s.location || s.frequency));
  const sufficientForMl =
    structured.intent === "symptom_reporting" &&
    structured.ready_for_ml === true &&
    validatedCanonical.length >= 1 &&
    (validatedCanonical.length >= 2 || (hasDuration && hasDetails));

  const URGENCY_RANK = { self_care: 1, routine: 2, urgent: 3, emergency: 4 };
  const pickMaxUrgency = (a, b) => {
    const la = String(a || "routine").toLowerCase();
    const lb = String(b || "routine").toLowerCase();
    return (URGENCY_RANK[la] || 2) >= (URGENCY_RANK[lb] || 2) ? la : lb;
  };

  let mlUsed = false;
  let decisionPayload = null;
  let finalResponse = structured.response;

  if (sufficientForMl) {
    decisionPayload = await evaluateTriageDecision({
      session: {
        ...(session.toObject?.() || session),
        chiefComplaint: session.chiefComplaint || mergedMem.symptoms[0]?.name || trimmed,
        structuredState: nextState,
      },
      predictSymptomsFn,
      generateLlmAssessmentFn,
    });

    const conservativeUrgency = pickMaxUrgency(
      mergedMem.redFlags.length > 0 ? "urgent" : structured.urgency,
      decisionPayload?.finalUrgency
    );
    decisionPayload.finalUrgency = conservativeUrgency.toUpperCase();

    if (decisionPayload?.mlPredictions?.available) {
      mlUsed = true;
      mergedMem.readyForMl = true;
      mergedMem.mlInvoked = true;
      const nluSpec =
        structured.specialist_recommendation &&
          structured.specialist_recommendation !== "General Physician"
          ? structured.specialist_recommendation
          : null;
      mergedMem.specialistRecommendation =
        (decisionPayload.recommendedSpecialization &&
          decisionPayload.recommendedSpecialization !== "General Physician"
          ? decisionPayload.recommendedSpecialization
          : nluSpec) ||
        decisionPayload.recommendedSpecialization ||
        "General Physician";
      mergedMem.urgency = conservativeUrgency;

      structured.specialist_recommendation = mergedMem.specialistRecommendation;
      structured.urgency = conservativeUrgency;
      structured.ml_predictions = decisionPayload.mlPredictions.predictions;

      // Stage 7: Gemini Explanation Generator when ML predictions are available
      if (!structured.follow_up_question && structured.urgency !== "urgent") {
        const expRes = await explainMlWithGeminiFn({
          language: mergedMem.detectedLanguage,
          memory: mergedMem,
          mlResult: decisionPayload.mlPredictions,
          specialistInfo: {
            recommendedSpecialization: mergedMem.specialistRecommendation,
          },
          finalUrgency: decisionPayload.finalUrgency,
        });
        finalResponse =
          expRes?.ok && expRes.response
            ? expRes.response
            : `${structured.response} ${buildMlFallbackExplanation(
              mergedMem.detectedLanguage,
              decisionPayload.mlPredictions,
              { recommendedSpecialization: mergedMem.specialistRecommendation },
              decisionPayload.finalUrgency
            )}`.trim();
      }
    }
  } else {
    mergedMem.readyForMl = false;
    // Prevent premature specialist recommendation on incomplete/irrelevant turns unless urgent red flag
    if (structured.urgency !== "urgent" && structured.intent !== "symptom_reporting") {
      structured.specialist_recommendation = null;
    }
  }

  structured.response = finalResponse;

  const isCompleted = Boolean(mlUsed && !structured.follow_up_question);
  return {
    emergency: false,
    completed: isCompleted,
    mlUsed,
    aiProvider: nluRes.provider || "rule-structured-engine",
    aiMode: nluRes.mode || "multilingual-fallback",
    stage: isCompleted ? TRIAGE_STAGES.COMPLETED : TRIAGE_STAGES.COLLECTING_ASSOCIATED_SYMPTOMS,
    status: isCompleted ? SESSION_STATUS.COMPLETED : SESSION_STATUS.ACTIVE,
    chiefComplaint:
      session.chiefComplaint ||
      (structured.intent === "symptom_reporting" ? mergedMem.symptoms[0]?.name || trimmed : ""),
    memory: mergedMem,
    structuredState: nextState,
    structured: {
      ...structured,
      symptoms: mergedMem.symptoms,
      associated_symptoms: mergedMem.associatedSymptoms,
      canonical_ml_symptoms: validatedCanonical,
    },
    reply: {
      sender: "ASSISTANT",
      kind: isCompleted ? "SUMMARY" : structured.follow_up_question ? "QUESTION" : "INFO",
      text: finalResponse,
    },
    decisionPayload,
    safetyHits: [],
  };
}
