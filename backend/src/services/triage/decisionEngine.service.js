/**
 * Central Safety-First Triage Decision Engine (Phase 7).
 *
 * Combines:
 * 1. Independent Emergency Safety Engine (ALWAYS top priority)
 * 2. Structured Patient Intake (symptoms, duration, severity, medical history, meds)
 * 3. Python FastAPI ML Service Predictions & Uncertainty
 * 4. Gemini / Deterministic LLM Assessment
 *
 * Enforces monotonic conservative escalation:
 *   SELF_CARE (1) < ROUTINE (2) < URGENT (3) < EMERGENCY (4)
 */

import { URGENCY_LEVELS } from "../../models/TriageResult.model.js";
import { generateTriageAssessmentWithLlm } from "../ai/gemini.service.js";
import { predictSymptoms } from "../ml/mlClient.service.js";
import { scanMessageForRedFlags } from "../safety/safetyEngine.service.js";
import { recommendSpecialist } from "./specialistMapper.service.js";

const URGENCY_RANK = {
  [URGENCY_LEVELS.SELF_CARE]: 1,
  [URGENCY_LEVELS.ROUTINE]: 2,
  [URGENCY_LEVELS.URGENT]: 3,
  [URGENCY_LEVELS.EMERGENCY]: 4,
};

function maxUrgency(...levels) {
  let best = URGENCY_LEVELS.SELF_CARE;
  let bestRank = 1;
  for (const lvl of levels) {
    const r = URGENCY_RANK[lvl] || 2;
    if (r > bestRank) {
      bestRank = r;
      best = lvl;
    }
  }
  return best;
}

export async function evaluateTriageDecision({
  session,
  predictSymptomsFn = predictSymptoms,
  generateLlmAssessmentFn = generateTriageAssessmentWithLlm,
}) {
  const s = session.structuredState || {};
  const confirmedSymptoms = Array.isArray(s.confirmedSymptoms) ? s.confirmedSymptoms : [];
  const deniedSymptoms = Array.isArray(s.deniedSymptoms) ? s.deniedSymptoms : [];
  const historyConditions = Array.isArray(s.medicalHistory?.conditions) ? s.medicalHistory.conditions : [];
  const medications = Array.isArray(s.currentMedications) ? s.currentMedications : [];
  const durationText = s.duration?.text || "Not provided";
  const severityValue = typeof s.severity?.value === "number" ? s.severity.value : null;
  const severityText = severityValue !== null ? `${severityValue} / 10${s.severity?.approximate ? " (approx)" : ""}` : "Not provided";

  // 1. Independent Emergency Safety Scan on chief complaint + accumulated symptom state
  const stateRedFlags = scanMessageForRedFlags(session.chiefComplaint || "", { confirmedSymptoms });
  const existingFlags = Array.isArray(s.triggeredRedFlags) ? s.triggeredRedFlags : [];
  const combinedFlags = [...existingFlags];
  for (const rf of stateRedFlags) {
    if (!combinedFlags.some((e) => e.ruleId === rf.ruleId)) combinedFlags.push(rf);
  }
  const emergencyTriggered = s.safetyStatus === "EMERGENCY" || combinedFlags.length > 0;

  // 2. Call FastAPI ML Service (never fabricates predictions if down)
  const mlResult =
    confirmedSymptoms.length > 0
      ? await predictSymptomsFn({ symptoms: confirmedSymptoms, topK: 5 })
      : { available: false, error: "No canonical symptoms recorded.", predictions: [] };

  // 3. Call LLM Assessment (Gemini or honest deterministic fallback)
  const llmAssessment = await generateLlmAssessmentFn({
    chiefComplaint: session.chiefComplaint || "Not provided",
    symptoms: confirmedSymptoms,
    duration: durationText,
    severity: severityText,
    medicalHistory: historyConditions,
    medications,
    mlPredictions: mlResult.predictions || [],
    emergencyTriggered,
  });

  // 4. Physiological / Symptom Heuristic Urgency (never solely relies on disease prediction!)
  let heuristicUrgency = URGENCY_LEVELS.ROUTINE;
  if (emergencyTriggered) {
    heuristicUrgency = URGENCY_LEVELS.EMERGENCY;
  } else if (
    (severityValue !== null && severityValue >= 7) ||
    confirmedSymptoms.includes("shortness_of_breath") ||
    confirmedSymptoms.includes("sharp_chest_pain") ||
    (historyConditions.some((c) => ["heart_disease", "asthma", "copd", "pregnancy"].includes(c)) &&
      severityValue !== null &&
      severityValue >= 5)
  ) {
    heuristicUrgency = URGENCY_LEVELS.URGENT;
  } else if (
    severityValue !== null &&
    severityValue <= 3 &&
    confirmedSymptoms.length <= 2 &&
    !historyConditions.includes("heart_disease")
  ) {
    heuristicUrgency = URGENCY_LEVELS.SELF_CARE;
  }

  // Conservative Monotonic Escalation
  const finalUrgency = emergencyTriggered
    ? URGENCY_LEVELS.EMERGENCY
    : maxUrgency(heuristicUrgency, llmAssessment.urgencySuggestion || URGENCY_LEVELS.ROUTINE);

  // 5. Specialist Recommendation
  const specialistInfo = recommendSpecialist({
    symptoms: confirmedSymptoms,
    mlResult,
    emergencyTriggered,
  });

  const possibleConditions = (mlResult.available && Array.isArray(mlResult.predictions) ? mlResult.predictions : []).map(
    (p) => ({
      name: p.condition,
      score: p.score,
      rank: p.rank,
      recommendedSpecialization: p.recommended_specialization,
      modelNote: `ML pattern score (${(p.score * 100).toFixed(1)}%) — NOT a clinical diagnosis`,
      relevance: p.score >= 0.5 ? "High" : p.score >= 0.2 ? "Moderate" : "Low",
    })
  );

  return {
    sessionId: session._id,
    patientId: session.patientId,
    chiefComplaint: session.chiefComplaint || "Not provided",
    symptoms: confirmedSymptoms,
    deniedSymptoms,
    duration: durationText,
    severity: severityText,
    relevantHistory: historyConditions,
    currentMedications: medications,
    possibleConditions,
    mlPredictions: {
      available: Boolean(mlResult.available),
      modelName: mlResult.model_name || "",
      modelVersion: mlResult.model_version || "",
      predictions: mlResult.predictions || [],
      matchedSymptoms: mlResult.matched_symptoms || [],
      unmatchedSymptoms: mlResult.unmatched_symptoms || [],
      uncertainty: mlResult.uncertainty || null,
      insufficientInformation: Boolean(mlResult.insufficient_information),
      insufficientInformationReason: mlResult.insufficient_information_reason || "",
      oodDetected: Boolean(mlResult.ood_detected),
      oodReasons: mlResult.ood_reasons || [],
      contributingFeatures: mlResult.contributing_features || [],
      error: mlResult.error || "",
    },
    llmAssessment,
    emergencyRules: {
      triggered: emergencyTriggered,
      rules: combinedFlags,
      actionGuidance: emergencyTriggered
        ? combinedFlags[0]?.action || "Call 112 or 108 immediately."
        : "No emergency red-flag rules triggered during intake.",
    },
    finalUrgency,
    recommendedSpecialization: specialistInfo.recommendedSpecialization,
    alternativeSpecialization: specialistInfo.alternativeSpecialization,
    specialistReason: specialistInfo.reason,
    explanation: `${llmAssessment.summary} ${specialistInfo.reason}`.trim(),
    uncertainty: specialistInfo.uncertainty,
    safetyDisclaimer:
      "Smart Health Triage is a final-year B.Tech educational research prototype. Outputs are NOT a clinical diagnosis and must never replace licensed medical evaluation or emergency services.",
    aiSummary: {
      labelledAsAiGenerated: true,
      doctorVerified: false,
      verifiedByDoctorId: null,
      verifiedAt: null,
      clinicianEditedSummary: "",
    },
  };
}
