/**
 * PHASE 1 MOCK CONVERSATIONAL TRIAGE ENGINE
 *
 * Pure deterministic reducer managing conversation stage, structured symptom
 * collection, invalid-response handling, partial screening validation, answer
 * corrections, and priority emergency safety scanning.
 *
 * Clearly labelled as mock deterministic logic (NOT an LLM). Replaced by Gemini
 * orchestration (Phase 3) and authoritative backend Safety Engine (Phase 4).
 */

import { ANSWER_TYPES, EMERGENCY_NUMBERS_TEXT, ENGINE_INFO, SCREENING_PARTS, STAGES } from "./constants.js";
import { CONDITION_BY_KEY, SYMPTOM_BY_KEY } from "./lexicon.js";
import { scanForRedFlags } from "./mockSafetyRules.js";
import {
  detectConversationalIntent,
  extractConditions,
  extractExplicitSeverity,
  extractScreeningMentions,
  extractSymptoms,
  hasCorrectionMarker,
  isGlobalNegativeAll,
  parseDuration,
  parseSeverity,
  parseYesNo,
} from "./parsers.js";
import { containsPhrase, formatList, formatListAnd, normalizeText } from "./textUtils.js";

function nowTimestamp() {
  return new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

function nextMsg(seqRef, sender, text, stage, kind) {
  seqRef.value += 1;
  return {
    id: `msg-${seqRef.value}`,
    sender,
    text,
    timestamp: nowTimestamp(),
    meta: { stage, kind, engine: ENGINE_INFO.id },
  };
}

function formatLabels(keys, map) {
  return keys.map((k) => map[k]?.label || k.replaceAll("_", " "));
}

function buildQuestion(state) {
  switch (state.stage) {
    case STAGES.INITIAL_COMPLAINT:
      return { id: "chief_complaint", text: "What is bothering you today?", expectedAnswerType: ANSWER_TYPES.FREE_TEXT_COMPLAINT };
    case STAGES.EMERGENCY_SCREENING: {
      const remaining = SCREENING_PARTS.filter((p) => state.screening[p.key] === null).map((p) => p.label);
      return { id: "emergency_screening", text: `Are you experiencing ${formatList(remaining)}?`, expectedAnswerType: ANSWER_TYPES.MULTI_PART_YES_NO };
    }
    case STAGES.COLLECTING_DURATION:
      return { id: "duration", text: "How many days have you experienced these symptoms? (You can also answer in hours or weeks.)", expectedAnswerType: ANSWER_TYPES.DURATION };
    case STAGES.COLLECTING_SEVERITY: {
      const label = (state.confirmedSymptoms[0] && SYMPTOM_BY_KEY[state.confirmedSymptoms[0]]?.label) || "discomfort";
      return { id: "severity", text: `On a scale of 1 to 10, how severe is your ${label}?`, expectedAnswerType: ANSWER_TYPES.SEVERITY_1_10 };
    }
    case STAGES.COLLECTING_ASSOCIATED_SYMPTOMS:
      if (state.fever === null) return { id: "fever", text: "Do you have fever?", expectedAnswerType: ANSWER_TYPES.YES_NO };
      if (state.awaitingOtherSymptomDetail) return { id: "other_symptoms_detail", text: "Which other symptoms are you experiencing?", expectedAnswerType: ANSWER_TYPES.SYMPTOM_LIST_OR_NONE };
      return { id: "other_symptoms", text: 'Are you experiencing any other symptoms, such as cough, vomiting, headache or dizziness? You can say "no" if there are none.', expectedAnswerType: ANSWER_TYPES.SYMPTOM_LIST_OR_NONE };
    case STAGES.COLLECTING_MEDICAL_HISTORY:
      if (state.awaitingConditionDetail) return { id: "medical_history_detail", text: "Which medical condition(s) do you have?", expectedAnswerType: ANSWER_TYPES.CONDITION_LIST_OR_NONE };
      return { id: "medical_history", text: "Do you have asthma, allergies, diabetes, high blood pressure, heart disease or any other existing medical condition?", expectedAnswerType: ANSWER_TYPES.CONDITION_LIST_OR_NONE };
    default:
      return { id: "completed", text: "Pre-consultation summary ready.", expectedAnswerType: null };
  }
}

function determineNextStage(s) {
  if (SCREENING_PARTS.some((p) => s.screening[p.key] === null)) return STAGES.EMERGENCY_SCREENING;
  if (s.duration === null) return STAGES.COLLECTING_DURATION;
  if (s.severity === null) return STAGES.COLLECTING_SEVERITY;
  if (s.fever === null || !s.otherSymptomsAnswered) return STAGES.COLLECTING_ASSOCIATED_SYMPTOMS;
  if (s.medicalHistory.noneReported === null && s.medicalHistory.conditions.length === 0 && s.medicalHistory.denied.length === 0) {
    return STAGES.COLLECTING_MEDICAL_HISTORY;
  }
  return STAGES.COMPLETED;
}

function mergeList(confirmed, denied, presentList, deniedList) {
  const cSet = new Set(confirmed);
  const dSet = new Set(denied);
  for (const key of presentList) {
    dSet.delete(key);
    cSet.add(key);
  }
  for (const key of deniedList) {
    cSet.delete(key);
    dSet.add(key);
  }
  return { confirmed: Array.from(cSet), denied: Array.from(dSet) };
}

function buildClarifyReply(state, intent) {
  const q = state.currentQuestion;
  const attempts = (state.invalidAttempts[q.id] || 0) + 1;
  let text;

  if (q.id === "duration" && (!intent || intent === "NONE")) {
    text = "I couldn't understand that as an answer. Could you tell me how many days you have experienced these symptoms?";
  } else if (intent === "GREETING") {
    text = `Hello! I am here to help. Could you please answer my previous question: ${q.text}`;
  } else if (intent === "SMALL_TALK" || intent === "ACK_ONLY") {
    text = `I'm here to help with your symptoms. Could you please answer my previous question: ${q.text}`;
  } else {
    text = `I couldn't understand that as an answer. ${q.text}`;
  }

  if (attempts >= 2) {
    const hints = {
      emergency_screening: '(You can answer "no", or tell me which one applies.)',
      duration: '(For example: "3 days" or "since yesterday".)',
      severity: "(Please enter a number from 1 to 10.)",
      fever: '(Please reply "yes" or "no".)',
      other_symptoms: '(Name any symptoms you have, or say "no".)',
      medical_history: '(Name a condition like "asthma", or say "no".)',
    };
    if (hints[q.id]) text = `${text} ${hints[q.id]}`;
  }

  return { text, attempts };
}

function buildEmergencyText(hits) {
  const labels = Array.from(new Set(hits.map((h) => h.label)));
  let text =
    `EMERGENCY SAFETY ADVISORY: Your message mentions ${formatListAnd(labels)}, ` +
    `which can be a sign of a medical emergency. Please stop this chat and seek emergency care now — ` +
    `${EMERGENCY_NUMBERS_TEXT}. If someone is with you, ask them to help.`;

  const suicideHit = hits.find((h) => h.ruleId === "R-SUICIDE-01");
  if (suicideHit) text = `${text} ${suicideHit.action}`;
  return text;
}

function escalateEmergency(next, seqRef, questionId, trimmed, hits) {
  next.stage = STAGES.EMERGENCY_ESCALATED;
  next.safety = {
    status: "EMERGENCY",
    triggeredRules: [...next.safety.triggeredRules, ...hits],
  };
  next.patientResponses.push({ questionId, text: trimmed, accepted: true });
  const advisory = nextMsg(seqRef, "SYSTEM", buildEmergencyText(hits), STAGES.EMERGENCY_ESCALATED, "EMERGENCY");
  next.messageSeq = seqRef.value;
  return { state: next, replies: [advisory], emergency: true, ignored: false };
}

function collectPrefillsAndCorrections(next, prevState, norm, { symExtracted, condExtracted, prevFever, prevCondCount, isCorrection }) {
  const acks = [];
  const dur = prevState.stage !== STAGES.COLLECTING_DURATION ? parseDuration(norm, { allowBareNumber: false }) : null;
  if (dur && !dur.error) {
    if (next.duration === null) next.duration = dur;
    else if (isCorrection && next.duration.text !== dur.text) {
      next.duration = dur;
      acks.push(`Thank you, I've updated your symptom duration to ${dur.text}.`);
    }
  }

  const sev = prevState.stage !== STAGES.COLLECTING_SEVERITY ? extractExplicitSeverity(norm) : null;
  if (sev && !sev.error) {
    if (next.severity === null) next.severity = sev;
    else if (isCorrection && next.severity.value !== sev.value) {
      next.severity = sev;
      acks.push(`Thank you, I've updated your severity to ${sev.value}/10.`);
    }
  }

  if (isCorrection && prevState.currentQuestion.id !== "fever" && prevFever !== null && next.fever !== prevFever) {
    acks.push(next.fever ? "Thank you, I've updated fever as present." : "Thank you, I've updated that you do not have fever.");
  }

  if (isCorrection && prevState.stage !== STAGES.COLLECTING_MEDICAL_HISTORY && next.medicalHistory.conditions.length > prevCondCount) {
    const condLabels = formatLabels(condExtracted.present, CONDITION_BY_KEY);
    acks.push(`Thank you, I've recorded ${formatListAnd(condLabels)} in your medical history.`);
  }
  return acks;
}

export function createInitialState() {
  const introText =
    "Hello! I'm the Smart Health Triage assistant (Phase 1 mock rule engine — not an AI model). " +
    "You can describe your symptoms in English, Hindi or Hinglish. What is bothering you today?";
  return {
    schemaVersion: 1,
    engineId: ENGINE_INFO.id,
    stage: STAGES.INITIAL_COMPLAINT,
    currentQuestion: { id: "chief_complaint", text: "What is bothering you today?", expectedAnswerType: ANSWER_TYPES.FREE_TEXT_COMPLAINT },
    chiefComplaint: "",
    screening: { breathlessness: null, fainting: null, radiatingPain: null },
    duration: null,
    severity: null,
    fever: null,
    otherSymptomsAnswered: false,
    awaitingOtherSymptomDetail: false,
    medicalHistory: { conditions: [], denied: [], noneReported: null },
    awaitingConditionDetail: false,
    confirmedSymptoms: [],
    deniedSymptoms: [],
    patientResponses: [],
    safety: { status: "NOT_SCREENED", triggeredRules: [] },
    invalidAttempts: {},
    history: [
      {
        id: "msg-1",
        sender: "ASSISTANT",
        text: introText,
        timestamp: nowTimestamp(),
        meta: { stage: STAGES.INITIAL_COMPLAINT, kind: "QUESTION", engine: ENGINE_INFO.id },
      },
    ],
    messageSeq: 1,
    turnCount: 0,
  };
}

/**
 * Pure state transition function for a single patient message.
 * Appends the PATIENT message to `state.history` and returns assistant/system `replies`
 * separately so the UI hook can render a typing indicator before appending them.
 */
export function processPatientMessage(prevState, rawText) {
  const trimmed = typeof rawText === "string" ? rawText.trim() : "";
  if (!trimmed) return { state: prevState, replies: [], emergency: false, ignored: true };

  const seqRef = { value: prevState.messageSeq || prevState.history.length };
  const patientMsg = nextMsg(seqRef, "PATIENT", trimmed, prevState.stage, "INFO");

  const next = {
    ...prevState,
    screening: { ...prevState.screening },
    medicalHistory: {
      conditions: [...prevState.medicalHistory.conditions],
      denied: [...prevState.medicalHistory.denied],
      noneReported: prevState.medicalHistory.noneReported,
    },
    confirmedSymptoms: [...prevState.confirmedSymptoms],
    deniedSymptoms: [...prevState.deniedSymptoms],
    patientResponses: [...prevState.patientResponses],
    safety: { ...prevState.safety, triggeredRules: [...prevState.safety.triggeredRules] },
    invalidAttempts: { ...prevState.invalidAttempts },
    history: [...prevState.history, patientMsg],
    turnCount: prevState.turnCount + 1,
  };

  if (prevState.stage === STAGES.EMERGENCY_ESCALATED) {
    const reply = nextMsg(seqRef, "SYSTEM", `This chat is paused because your messages suggested a possible emergency. Please seek emergency care now — ${EMERGENCY_NUMBERS_TEXT}.`, STAGES.EMERGENCY_ESCALATED, "EMERGENCY");
    next.messageSeq = seqRef.value;
    return { state: next, replies: [reply], emergency: true, ignored: false };
  }

  const norm = normalizeText(trimmed);
  const q = prevState.currentQuestion;

  // 1. PRIORITY: Independent Emergency Safety Scan on EVERY message at ANY stage
  const redFlags = scanForRedFlags(norm, { confirmedSymptoms: next.confirmedSymptoms });
  const symExtracted = extractSymptoms(norm);
  const mergedSym = mergeList(next.confirmedSymptoms, next.deniedSymptoms, symExtracted.present, symExtracted.denied);
  next.confirmedSymptoms = mergedSym.confirmed;
  next.deniedSymptoms = mergedSym.denied;

  if (redFlags.length > 0) {
    return escalateEmergency(next, seqRef, q.id, trimmed, redFlags);
  }

  const prevFever = next.fever;
  if (symExtracted.present.includes("fever")) next.fever = true;
  else if (symExtracted.denied.includes("fever")) next.fever = false;

  const condExtracted = extractConditions(norm);
  const prevCondCount = next.medicalHistory.conditions.length;
  const mergedCond = mergeList(next.medicalHistory.conditions, next.medicalHistory.denied, condExtracted.present, condExtracted.denied);
  next.medicalHistory = {
    conditions: mergedCond.confirmed,
    denied: mergedCond.denied,
    noneReported: mergedCond.confirmed.length > 0 ? false : next.medicalHistory.noneReported,
  };

  const isCorrection = hasCorrectionMarker(norm);
  const intent = detectConversationalIntent(norm);

  // 2. Screening mentions across clauses
  const screeningMentions = extractScreeningMentions(norm);
  for (const part of SCREENING_PARTS) {
    const val = screeningMentions[part.key];
    if (val === undefined) continue;
    if (val === false && (next.screening[part.key] === null || isCorrection)) {
      next.screening[part.key] = false;
    } else if (val === true && (prevState.stage === STAGES.EMERGENCY_SCREENING || isCorrection)) {
      next.screening[part.key] = true;
      return escalateEmergency(next, seqRef, q.id, trimmed, [{
        ruleId: `SCREEN-POSITIVE-${part.key.toUpperCase()}`,
        label: part.label,
        matchedText: part.label,
        action: `Please stop and ${EMERGENCY_NUMBERS_TEXT}.`,
      }]);
    }
  }

  // 3. Prefill & out-of-stage corrections
  const correctionAcks = collectPrefillsAndCorrections(next, prevState, norm, {
    symExtracted,
    condExtracted,
    prevFever,
    prevCondCount,
    isCorrection,
  });

  if (correctionAcks.length > 0 && prevState.stage !== STAGES.COMPLETED) {
    const reply = nextMsg(seqRef, "ASSISTANT", `${correctionAcks.join(" ")} ${q.text}`, next.stage, "ACK");
    next.patientResponses.push({ questionId: q.id, text: trimmed, accepted: true });
    next.messageSeq = seqRef.value;
    return { state: next, replies: [reply], emergency: false, ignored: false };
  }

  // 4. Stage handler for current question
  let accepted = false;
  let ackText = "";
  let directReplyText = null;
  let replyKind = "QUESTION";

  switch (prevState.stage) {
    case STAGES.INITIAL_COMPLAINT: {
      if (symExtracted.present.length >= 1) {
        next.chiefComplaint = trimmed;
        accepted = true;
        ackText = `Thank you for sharing that. I've noted ${formatListAnd(formatLabels(symExtracted.present, SYMPTOM_BY_KEY))}.`;
      } else if (intent) {
        directReplyText = buildClarifyReply(next, intent).text;
        replyKind = "CLARIFY";
      } else {
        directReplyText = 'I couldn\'t identify a symptom in that. Could you describe what you are feeling? For example: "fever and cough for 2 days".';
        replyKind = "CLARIFY";
      }
      break;
    }

    case STAGES.EMERGENCY_SCREENING: {
      const yn = parseYesNo(norm);
      const anyPartMentioned = Object.keys(screeningMentions).length > 0;
      if (yn === "YES" && !anyPartMentioned) {
        return escalateEmergency(next, seqRef, q.id, trimmed, [{
          ruleId: "SCREEN-POSITIVE-AFFIRMED",
          label: "a reported emergency warning sign",
          matchedText: trimmed,
          action: `Please stop and ${EMERGENCY_NUMBERS_TEXT}.`,
        }]);
      }
      if (isGlobalNegativeAll(norm) || (yn === "NO" && !anyPartMentioned)) {
        for (const part of SCREENING_PARTS) {
          if (next.screening[part.key] === null) next.screening[part.key] = false;
        }
      }
      const remaining = SCREENING_PARTS.filter((p) => next.screening[p.key] === null);
      if (remaining.length === 0) {
        next.safety.status = "CLEAR";
        accepted = true;
        ackText = "Thank you — I've noted no severe breathlessness, fainting or pain spreading to your arm or jaw.";
      } else if (anyPartMentioned) {
        next.safety.status = "PARTIAL";
        const nextQ = buildQuestion(next);
        next.currentQuestion = nextQ;
        directReplyText = `Thank you. ${nextQ.text}`;
        accepted = true;
      } else {
        const clarify = buildClarifyReply(next, intent);
        next.invalidAttempts[q.id] = clarify.attempts;
        directReplyText = clarify.text;
        replyKind = "CLARIFY";
      }
      break;
    }

    case STAGES.COLLECTING_DURATION: {
      if (intent) {
        const clarify = buildClarifyReply(next, intent);
        next.invalidAttempts[q.id] = clarify.attempts;
        directReplyText = clarify.text;
        replyKind = "CLARIFY";
        break;
      }
      const dur = parseDuration(norm, { allowBareNumber: true });
      if (dur && !dur.error) {
        next.duration = dur;
        accepted = true;
        ackText = `Thank you, I've noted ${dur.text}.`;
      } else {
        next.invalidAttempts[q.id] = (next.invalidAttempts[q.id] || 0) + 1;
        directReplyText = "I couldn't understand that as an answer. Could you tell me how many days you have experienced these symptoms?";
        replyKind = "CLARIFY";
      }
      break;
    }

    case STAGES.COLLECTING_SEVERITY: {
      if (intent) {
        const clarify = buildClarifyReply(next, intent);
        next.invalidAttempts[q.id] = clarify.attempts;
        directReplyText = clarify.text;
        replyKind = "CLARIFY";
        break;
      }
      const sev = parseSeverity(norm, { allowWords: true });
      if (sev?.error === "OUT_OF_RANGE") {
        next.invalidAttempts[q.id] = (next.invalidAttempts[q.id] || 0) + 1;
        directReplyText = "Please provide a number between 1 and 10.";
        replyKind = "CLARIFY";
      } else if (sev?.error === "NOT_INTEGER") {
        next.invalidAttempts[q.id] = (next.invalidAttempts[q.id] || 0) + 1;
        directReplyText = "Please provide a whole number between 1 and 10.";
        replyKind = "CLARIFY";
      } else if (sev && typeof sev.value === "number") {
        next.severity = sev;
        accepted = true;
        ackText = sev.approximate
          ? `I've recorded this as about ${sev.value}/10 — tell me a number if that's not right.`
          : `Thank you, I've recorded a severity of ${sev.value}/10.`;
      } else {
        const clarify = buildClarifyReply(next, null);
        next.invalidAttempts[q.id] = clarify.attempts;
        directReplyText = clarify.text;
        replyKind = "CLARIFY";
      }
      break;
    }

    case STAGES.COLLECTING_ASSOCIATED_SYMPTOMS: {
      const yn = parseYesNo(norm);
      if (q.id === "fever") {
        if (symExtracted.present.includes("fever") || yn === "YES") {
          next.fever = true;
          if (!next.confirmedSymptoms.includes("fever")) next.confirmedSymptoms.push("fever");
          accepted = true;
          ackText = "Thank you. I have recorded fever as present.";
        } else if (symExtracted.denied.includes("fever") || yn === "NO") {
          next.fever = false;
          if (!next.deniedSymptoms.includes("fever")) next.deniedSymptoms.push("fever");
          accepted = true;
          ackText = "Thank you. I have recorded that you do not have fever.";
        } else if (yn === "AMBIGUOUS") {
          directReplyText = "Sorry, I couldn't tell whether that means yes or no. Do you have fever?";
          replyKind = "CLARIFY";
        } else if (symExtracted.present.length > 0) {
          directReplyText = `I've noted ${formatListAnd(formatLabels(symExtracted.present, SYMPTOM_BY_KEY))}. Do you have fever?`;
        } else {
          const clarify = buildClarifyReply(next, intent);
          next.invalidAttempts[q.id] = clarify.attempts;
          directReplyText = clarify.text;
          replyKind = "CLARIFY";
        }
      } else {
        const newOther = symExtracted.present.filter((k) => k !== "fever");
        if (newOther.length > 0) {
          next.otherSymptomsAnswered = true;
          next.awaitingOtherSymptomDetail = false;
          accepted = true;
          ackText = `Thank you. I've added ${formatListAnd(formatLabels(newOther, SYMPTOM_BY_KEY))} to your symptoms.`;
        } else if (!next.awaitingOtherSymptomDetail && (yn === "NO" || isGlobalNegativeAll(norm))) {
          next.otherSymptomsAnswered = true;
          accepted = true;
          ackText = "Thank you, no other symptoms noted.";
        } else if (!next.awaitingOtherSymptomDetail && yn === "YES") {
          next.awaitingOtherSymptomDetail = true;
          const detailQ = buildQuestion(next);
          next.currentQuestion = detailQ;
          directReplyText = detailQ.text;
          accepted = true;
        } else {
          const clarify = buildClarifyReply(next, intent);
          next.invalidAttempts[q.id] = clarify.attempts;
          directReplyText = clarify.text;
          replyKind = "CLARIFY";
        }
      }
      break;
    }

    case STAGES.COLLECTING_MEDICAL_HISTORY: {
      const yn = parseYesNo(norm);
      if (condExtracted.present.length > 0) {
        next.awaitingConditionDetail = false;
        accepted = true;
        ackText = `Thank you. I have recorded ${formatListAnd(formatLabels(condExtracted.present, CONDITION_BY_KEY))} in your medical history.`;
      } else if (!next.awaitingConditionDetail && (yn === "NO" || isGlobalNegativeAll(norm))) {
        next.medicalHistory.noneReported = true;
        accepted = true;
        ackText = "Thank you, no existing medical conditions noted.";
      } else if (condExtracted.denied.length > 0) {
        accepted = true;
        ackText = `Thank you, I've noted no ${formatListAnd(formatLabels(condExtracted.denied, CONDITION_BY_KEY))}.`;
      } else if (!next.awaitingConditionDetail && yn === "YES") {
        next.awaitingConditionDetail = true;
        const detailQ = buildQuestion(next);
        next.currentQuestion = detailQ;
        directReplyText = detailQ.text;
        accepted = true;
      } else if (containsPhrase(norm, "i have") || containsPhrase(norm, "mujhe")) {
        directReplyText = 'I couldn\'t recognise that condition. Could you name it, or say "no" if you have none?';
        replyKind = "CLARIFY";
      } else {
        const clarify = buildClarifyReply(next, intent);
        next.invalidAttempts[q.id] = clarify.attempts;
        directReplyText = clarify.text;
        replyKind = "CLARIFY";
      }
      break;
    }

    case STAGES.COMPLETED: {
      directReplyText = correctionAcks.length > 0
        ? `${correctionAcks.join(" ")} You can view the triage result or restart the conversation.`
        : "Your pre-consultation details are already collected. You can view the triage result or restart the conversation.";
      replyKind = correctionAcks.length > 0 ? "ACK" : "INFO";
      accepted = true;
      break;
    }

    default:
      break;
  }

  next.patientResponses.push({ questionId: q.id, text: trimmed, accepted });

  if (directReplyText) {
    const reply = nextMsg(seqRef, "ASSISTANT", directReplyText, next.stage, replyKind);
    next.messageSeq = seqRef.value;
    return { state: next, replies: [reply], emergency: false, ignored: false };
  }

  next.stage = determineNextStage(next);
  next.currentQuestion = buildQuestion(next);

  const finalReplyText = next.stage === STAGES.COMPLETED
    ? `${ackText} Thank you. I have collected the key details for your pre-consultation summary. This Phase 1 mock engine does not diagnose — please review the summary and consult a doctor. (Real AI-assisted assessment arrives in Phase 3.)`
    : `${ackText} ${next.currentQuestion.text}`.trim();

  const reply = nextMsg(seqRef, "ASSISTANT", finalReplyText, next.stage, next.stage === STAGES.COMPLETED ? "SUMMARY" : "QUESTION");
  next.messageSeq = seqRef.value;
  return { state: next, replies: [reply], emergency: false, ignored: false };
}

export function appendAssistantMessages(state, replies) {
  if (!replies || replies.length === 0) return state;
  return { ...state, history: [...state.history, ...replies] };
}
