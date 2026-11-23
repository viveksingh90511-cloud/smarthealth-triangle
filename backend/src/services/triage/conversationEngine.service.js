/**
 * Backend Multi-Turn Conversational Triage State Machine (Phase 5).
 *
 * Preserves strict stage validation:
 * - Emergency Safety Engine ALWAYS runs first on every message.
 * - Unrelated inputs ("Hello", small talk, gibberish) NEVER clear safety or advance stages.
 * - Tracks duration, severity, associated symptoms, medical history, and medications.
 */

import { TRIAGE_STAGES } from "../../models/TriageSession.model.js";
import {
  containsPhrase,
  isClauseNegated,
  normalizeSafetyText,
  scanMessageForRedFlags,
  splitClauses,
  stripPunctuation,
} from "../safety/safetyEngine.service.js";
import {
  ACK_ONLY,
  COMMON_MEDICATION_HINTS,
  CONDITION_BY_KEY,
  CONDITIONS,
  CORRECTION_MARKERS,
  DURATION_UNITS,
  GLOBAL_NEGATIVE_ALL,
  GREETING_FILLER,
  GREETINGS,
  NEGATION_TOKENS,
  NUMBER_WORDS,
  RELATIVE_DURATIONS,
  SCREENING_PHRASES,
  SMALL_TALK,
  SYMPTOM_BY_KEY,
  SYMPTOMS,
  YES_WORDS,
} from "./lexicon.js";

const SCREENING_PARTS = [
  { key: "breathlessness", label: "severe shortness of breath at rest" },
  { key: "fainting", label: "fainting" },
  { key: "radiatingPain", label: "pain spreading to your arm or jaw" },
];

const COLLAPSED_SINGLE_GREETINGS = GREETINGS.filter((g) => !g.includes(" ")).map((w) => w.replace(/(.)\1+/gu, "$1"));
const MULTI_WORD_GREETINGS = GREETINGS.filter((g) => g.includes(" "));
const SIMPLE_YES_WORDS = YES_WORDS.filter((w) => w !== "i do" && w !== "i have");

function collapseRepeats(word) {
  return word ? word.replace(/(.)\1+/gu, "$1") : "";
}

function levenshtein(a, b) {
  const m = a.length;
  const n = b.length;
  if (!m) return n;
  if (!n) return m;
  const prev = Array.from({ length: n + 1 }, (_, j) => j);
  const curr = new Array(n + 1);
  for (let i = 1; i <= m; i += 1) {
    curr[0] = i;
    for (let j = 1; j <= n; j += 1) {
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    for (let j = 0; j <= n; j += 1) prev[j] = curr[j];
  }
  return prev[n];
}

function formatList(items, conj = "or") {
  if (!items || !items.length) return "";
  if (items.length === 1) return items[0];
  if (items.length === 2) return `${items[0]} ${conj} ${items[1]}`;
  return `${items.slice(0, -1).join(", ")}, ${conj} ${items[items.length - 1]}`;
}

const CLAUSE_PATTERN_SYMPTOMS = [
  { key: "sharp_abdominal_pain", re: /\b(?:pet|pait|stomach|abdomen|abdominal|belly|tummy)\b.*\b(?:dard|pain|ache|dukh|hurting|hurts)\b/i },
  { key: "stomach_bloating", re: /\b(?:pet|pait|stomach|abdomen)\b.*\b(?:gas|bloating|bloated|phool)\b/i },
  { key: "headache", re: /\b(?:sir|sar|head|forehead)\b.*\b(?:dard|pain|ache|dukh|hurting|hurts)\b/i },
  { key: "sharp_chest_pain", re: /\b(?:chest|seene|seena)\b.*\b(?:dard|pain|ache|dukh|hurting|hurts)\b/i },
  { key: "chest_tightness", re: /\b(?:chest|seene|seena)\b.*\b(?:heavy|bharipan|tight|tightness|jakdan)\b/i },
  { key: "sore_throat", re: /\b(?:gala|gale|throat)\b.*\b(?:dard|pain|kharab|kharash|kharaash|hurting|sore)\b/i },
  { key: "back_pain", re: /\b(?:kamar|back)\b.*\b(?:dard|pain|ache|dukh|hurting)\b/i },
  { key: "ear_pain", re: /\b(?:kaan|ear)\b.*\b(?:dard|pain|ache|dukh|hurting)\b/i },
];

export function extractSymptoms(norm) {
  const presentSet = new Set();
  const deniedSet = new Set();
  for (const clause of splitClauses(norm)) {
    for (const sym of SYMPTOMS) {
      const matched = sym.phrases.find((p) => containsPhrase(clause, p));
      if (!matched) continue;
      if (isClauseNegated(clause, matched)) {
        presentSet.delete(sym.key);
        deniedSet.add(sym.key);
      } else {
        deniedSet.delete(sym.key);
        presentSet.add(sym.key);
      }
    }
    for (const pat of CLAUSE_PATTERN_SYMPTOMS) {
      const m = clause.match(pat.re);
      if (!m) continue;
      if (NEGATION_TOKENS.some((neg) => containsPhrase(clause, neg))) {
        presentSet.delete(pat.key);
        deniedSet.add(pat.key);
      } else {
        deniedSet.delete(pat.key);
        presentSet.add(pat.key);
      }
    }
  }
  if (presentSet.has("dry_cough")) presentSet.delete("cough");
  if (deniedSet.has("dry_cough")) deniedSet.delete("cough");
  return { present: Array.from(presentSet), denied: Array.from(deniedSet) };
}

export function extractConditions(norm) {
  const presentSet = new Set();
  const deniedSet = new Set();
  for (const clause of splitClauses(norm)) {
    for (const cond of CONDITIONS) {
      const matched = cond.phrases.find((p) => containsPhrase(clause, p));
      if (!matched) continue;
      if (isClauseNegated(clause, matched)) {
        presentSet.delete(cond.key);
        deniedSet.add(cond.key);
      } else {
        deniedSet.delete(cond.key);
        presentSet.add(cond.key);
      }
    }
  }
  return { present: Array.from(presentSet), denied: Array.from(deniedSet) };
}

export function extractMedications(norm) {
  const found = [];
  for (const clause of splitClauses(norm)) {
    for (const med of COMMON_MEDICATION_HINTS) {
      if (containsPhrase(clause, med) && !isClauseNegated(clause, med) && !found.includes(med)) {
        found.push(med);
      }
    }
  }
  return found;
}

export function detectConversationalIntent(norm) {
  const clean = stripPunctuation(norm);
  if (!clean) return null;
  const { present, denied } = extractSymptoms(norm);
  if (present.length > 0 || denied.length > 0) return null;
  if (SMALL_TALK.some((p) => containsPhrase(clean, p))) return "SMALL_TALK";
  const collapsedClean = collapseRepeats(clean);
  if (ACK_ONLY.some((p) => clean === p || collapseRepeats(p) === collapsedClean)) return "ACK_ONLY";

  for (const multi of MULTI_WORD_GREETINGS) {
    if (clean === multi || clean.startsWith(`${multi} `)) {
      const restTokens = clean.slice(multi.length).trim().split(/\s+/).filter(Boolean);
      if (restTokens.every((t) => GREETING_FILLER.includes(t))) return "GREETING";
    }
  }

  let hasGreetingToken = false;
  for (const tok of clean.split(/\s+/)) {
    if (GREETING_FILLER.includes(tok)) continue;
    const collapsed = collapseRepeats(tok);
    const exact = COLLAPSED_SINGLE_GREETINGS.includes(collapsed);
    const fuzzy =
      !exact && tok.length >= 4 && COLLAPSED_SINGLE_GREETINGS.some((g) => g.length >= 3 && levenshtein(collapsed, g) <= 1);
    if (exact || fuzzy) hasGreetingToken = true;
    else return null;
  }
  return hasGreetingToken ? "GREETING" : null;
}

export function parseYesNo(norm) {
  if (!norm) return null;
  const adjusted = stripPunctuation(norm).replace(/\bbilkul nahi\b/g, "nahi");
  const clauses = splitClauses(adjusted);
  let hasYes = SIMPLE_YES_WORDS.some((w) => containsPhrase(adjusted, w));
  if (!hasYes) hasYes = clauses.some((c) => c === "i do" || c === "i have");
  const hasNo = NEGATION_TOKENS.some((w) => containsPhrase(adjusted, w));
  if (hasYes && hasNo) return "AMBIGUOUS";
  if (hasYes) return "YES";
  if (hasNo) return "NO";
  return null;
}

export function parseDuration(norm, { allowBareNumber = false } = {}) {
  if (!norm) return null;
  const cleaned = norm.replace(/[,;!?]+/g, " ").replace(/(^|\s)\.+|\.+(\s|$)/g, " ").replace(/\s+/g, " ").trim();
  const tokens = cleaned ? cleaned.split(/\s+/) : [];

  const parseNum = (tok) => {
    if (!tok) return null;
    if (/^-?\d+(?:\.\d+)?$/.test(tok)) return Number(tok);
    const rm = tok.match(/^(\d+)-(\d+)$/);
    if (rm) return Number(rm[2]);
    if (tok === "a" || tok === "an") return 1;
    if (tok === "do") return 2;
    return Object.prototype.hasOwnProperty.call(NUMBER_WORDS, tok) ? NUMBER_WORDS[tok] : null;
  };

  const toDays = (val, unit) => {
    if (unit === "minutes") return val / 1440;
    if (unit === "hours") return val / 24;
    if (unit === "weeks") return val * 7;
    if (unit === "months") return val * 30;
    return val;
  };

  for (let i = 0; i < tokens.length - 1; i += 1) {
    const unit = DURATION_UNITS[tokens[i + 1]];
    if (!unit) continue;
    const val = parseNum(tokens[i]);
    if (val === null) continue;
    const days = toDays(val, unit);
    if (days <= 0 || days > 3650) return { error: "OUT_OF_RANGE" };
    return { value: val, unit, days: Number(days.toFixed(2)), text: `${val} ${val === 1 ? unit.replace(/s$/, "") : unit}` };
  }

  for (const rel of RELATIVE_DURATIONS) {
    if (containsPhrase(cleaned, rel.phrase)) return { value: rel.value, unit: rel.unit, days: rel.days, text: rel.text };
  }

  if (allowBareNumber) {
    const filler = new Set(["about", "around", "almost", "nearly", "approx", "lagbhag", "karib", "for", "se", "hai"]);
    const remaining = tokens.filter((t) => !filler.has(t));
    if (remaining.length === 1) {
      const val = parseNum(remaining[0]);
      if (val !== null) {
        if (val <= 0 || val > 3650) return { error: "OUT_OF_RANGE" };
        return { value: val, unit: "days", days: val, text: `${val} ${val === 1 ? "day" : "days"}` };
      }
    }
  }
  return null;
}

export function parseSeverity(norm, { allowWords = true } = {}) {
  if (!norm) return null;
  const cleaned = norm.replace(/[,;!?]+/g, " ").replace(/(^|\s)\.+|\.+(\s|$)/g, " ").replace(/\s+/g, " ").trim();
  const frac = cleaned.match(/(-?\d+(?:\.\d+)?)\s*(?:\/|out of)\s*(\d+(?:\.\d+)?)/);
  if (frac) {
    const n = Number(frac[1]);
    if (n < 1 || n > 10) return { error: "OUT_OF_RANGE" };
    if (!Number.isInteger(n)) return { error: "NOT_INTEGER" };
    return { value: n, approximate: false };
  }
  const tokens = cleaned.split(/\s+/);
  const nonDur = [];
  for (let i = 0; i < tokens.length; i += 1) {
    if (i + 1 < tokens.length && DURATION_UNITS[tokens[i + 1]]) {
      i += 1;
      continue;
    }
    nonDur.push(tokens[i]);
  }
  const dm = nonDur.join(" ").match(/-?\d+(?:\.\d+)?/);
  if (dm) {
    const n = Number(dm[0]);
    if (n < 1 || n > 10) return { error: "OUT_OF_RANGE" };
    if (!Number.isInteger(n)) return { error: "NOT_INTEGER" };
    return { value: n, approximate: false };
  }
  const filler = new Set(["it", "is", "around", "about", "severity", "pain", "level", "hai", "lagbhag"]);
  const meaningful = nonDur.filter((t) => !filler.has(t));
  if (meaningful.length === 1) {
    const wv = meaningful[0] === "do" ? 2 : NUMBER_WORDS[meaningful[0]] ?? null;
    if (wv !== null) {
      if (wv < 1 || wv > 10) return { error: "OUT_OF_RANGE" };
      return { value: wv, approximate: false };
    }
  }
  if (allowWords) {
    if (["severe", "bahut", "tez", "very bad", "unbearable"].some((w) => containsPhrase(cleaned, w))) return { value: 8, approximate: true };
    if (["moderate", "medium", "theek thaak"].some((w) => containsPhrase(cleaned, w))) return { value: 5, approximate: true };
    if (["mild", "halka", "thoda", "kam", "low"].some((w) => containsPhrase(cleaned, w))) return { value: 3, approximate: true };
  }
  return null;
}

function buildQuestion(stage, state) {
  switch (stage) {
    case TRIAGE_STAGES.INITIAL_COMPLAINT:
      return { id: "chief_complaint", text: "What is bothering you today?", expectedAnswerType: "FREE_TEXT_COMPLAINT" };
    case TRIAGE_STAGES.EMERGENCY_SCREENING: {
      const rem = SCREENING_PARTS.filter((p) => state.screening[p.key] === null).map((p) => p.label);
      return { id: "emergency_screening", text: `Are you experiencing ${formatList(rem, "or")}?`, expectedAnswerType: "MULTI_PART_YES_NO" };
    }
    case TRIAGE_STAGES.COLLECTING_DURATION:
      return { id: "duration", text: "How many days have you experienced these symptoms? (You can answer in hours, days, or weeks.)", expectedAnswerType: "DURATION" };
    case TRIAGE_STAGES.COLLECTING_SEVERITY: {
      const lbl = (state.confirmedSymptoms[0] && SYMPTOM_BY_KEY[state.confirmedSymptoms[0]]?.label) || "discomfort";
      return { id: "severity", text: `On a scale of 1 to 10, how severe is your ${lbl}?`, expectedAnswerType: "SEVERITY_1_10" };
    }
    case TRIAGE_STAGES.COLLECTING_ASSOCIATED_SYMPTOMS:
      if (state.fever === null) return { id: "fever", text: "Do you have fever?", expectedAnswerType: "YES_NO" };
      if (state.awaitingOtherSymptomDetail) return { id: "other_symptoms_detail", text: "Which other symptoms are you experiencing?", expectedAnswerType: "SYMPTOM_LIST_OR_NONE" };
      return { id: "other_symptoms", text: 'Are you experiencing any other symptoms, such as cough, vomiting, headache or dizziness? You can say "no" if none.', expectedAnswerType: "SYMPTOM_LIST_OR_NONE" };
    case TRIAGE_STAGES.COLLECTING_MEDICAL_HISTORY:
      if (state.awaitingConditionDetail) return { id: "medical_history_detail", text: "Which medical condition(s) or regular medications do you take?", expectedAnswerType: "CONDITION_LIST_OR_NONE" };
      return { id: "medical_history", text: "Do you have asthma, allergies, diabetes, high blood pressure, heart disease, or take any regular medications?", expectedAnswerType: "CONDITION_LIST_OR_NONE" };
    default:
      return { id: "completed", text: "Pre-consultation summary ready.", expectedAnswerType: null };
  }
}

function determineNextStage(s) {
  if (SCREENING_PARTS.some((p) => s.screening[p.key] === null)) return TRIAGE_STAGES.EMERGENCY_SCREENING;
  if (!s.duration?.text) return TRIAGE_STAGES.COLLECTING_DURATION;
  if (s.severity?.value === null || s.severity?.value === undefined) return TRIAGE_STAGES.COLLECTING_SEVERITY;
  if (s.fever === null || !s.otherSymptomsAnswered) return TRIAGE_STAGES.COLLECTING_ASSOCIATED_SYMPTOMS;
  if (s.medicalHistory.noneReported === null && s.medicalHistory.conditions.length === 0 && s.medicalHistory.denied.length === 0) {
    return TRIAGE_STAGES.COLLECTING_MEDICAL_HISTORY;
  }
  return TRIAGE_STAGES.COMPLETED;
}

function mergeUnique(base, add, remove = []) {
  const set = new Set(base);
  for (const r of remove) set.delete(r);
  for (const a of add) set.add(a);
  return Array.from(set);
}

/**
 * Advance a persisted TriageSession state for a single patient turn.
 */
export function processTurn(sessionDoc, rawText, llmEntities = null) {
  const trimmed = String(rawText || "").trim();
  const state = JSON.parse(JSON.stringify(sessionDoc.structuredState || {}));
  state.screening = state.screening || { breathlessness: null, fainting: null, radiatingPain: null };
  state.duration = state.duration || { value: null, unit: null, days: null, text: null };
  state.severity = state.severity || { value: null, approximate: false };
  state.confirmedSymptoms = state.confirmedSymptoms || [];
  state.deniedSymptoms = state.deniedSymptoms || [];
  state.medicalHistory = state.medicalHistory || { conditions: [], denied: [], noneReported: null };
  state.currentMedications = state.currentMedications || [];
  state.triggeredRedFlags = state.triggeredRedFlags || [];
  state.invalidAttempts = state.invalidAttempts || {};

  let stage = sessionDoc.stage;
  let chiefComplaint = sessionDoc.chiefComplaint || "";
  const q = sessionDoc.currentQuestion || buildQuestion(stage, state);

  if (stage === TRIAGE_STAGES.EMERGENCY_ESCALATED) {
    return {
      stage,
      status: "EMERGENCY_ESCALATED",
      chiefComplaint,
      currentQuestion: q,
      structuredState: state,
      reply: {
        sender: "SYSTEM",
        kind: "EMERGENCY",
        text: "This triage session is locked because emergency warning signs were detected. Please call 112 or 108 immediately.",
      },
      safetyHits: [],
      extractedEntities: {},
      emergency: true,
      completed: false,
    };
  }

  const norm = normalizeSafetyText(trimmed);
  const symExtracted = extractSymptoms(norm);
  const condExtracted = extractConditions(norm);
  const medsExtracted = extractMedications(norm);

  // Merge optional Gemini-extracted canonical symptoms & meds safely
  if (llmEntities?.mode === "gemini-live") {
    for (const s of llmEntities.symptoms || []) {
      if (SYMPTOM_BY_KEY[s] && !symExtracted.present.includes(s) && !symExtracted.denied.includes(s)) {
        symExtracted.present.push(s);
      }
    }
    for (const m of llmEntities.medications || []) {
      if (m && !medsExtracted.includes(m.toLowerCase())) medsExtracted.push(m.toLowerCase());
    }
  }

  state.confirmedSymptoms = mergeUnique(state.confirmedSymptoms, symExtracted.present, symExtracted.denied);
  state.deniedSymptoms = mergeUnique(state.deniedSymptoms, symExtracted.denied, symExtracted.present);
  state.currentMedications = mergeUnique(state.currentMedications, medsExtracted);

  // 1. PRIORITY: Independent Emergency Safety Engine on EVERY turn
  const redFlags = scanMessageForRedFlags(trimmed, { confirmedSymptoms: state.confirmedSymptoms });
  if (redFlags.length > 0) {
    state.safetyStatus = "EMERGENCY";
    state.triggeredRedFlags = [...state.triggeredRedFlags, ...redFlags];
    const labels = Array.from(new Set(redFlags.map((h) => h.label)));
    return {
      stage: TRIAGE_STAGES.EMERGENCY_ESCALATED,
      status: "EMERGENCY_ESCALATED",
      chiefComplaint: chiefComplaint || trimmed,
      currentQuestion: buildQuestion(TRIAGE_STAGES.EMERGENCY_ESCALATED, state),
      structuredState: state,
      reply: {
        sender: "SYSTEM",
        kind: "EMERGENCY",
        text: `EMERGENCY SAFETY ADVISORY: Your message indicates ${formatList(labels, "and")}. Please stop and ${redFlags[0].action}`,
      },
      safetyHits: redFlags,
      extractedEntities: { symptoms: symExtracted.present, conditions: condExtracted.present, medications: medsExtracted },
      emergency: true,
      completed: false,
    };
  }

  if (symExtracted.present.includes("fever")) state.fever = true;
  else if (symExtracted.denied.includes("fever")) state.fever = false;

  state.medicalHistory.conditions = mergeUnique(
    state.medicalHistory.conditions,
    condExtracted.present,
    condExtracted.denied
  );
  state.medicalHistory.denied = mergeUnique(
    state.medicalHistory.denied,
    condExtracted.denied,
    condExtracted.present
  );
  if (state.medicalHistory.conditions.length > 0) state.medicalHistory.noneReported = false;

  const isCorrection = CORRECTION_MARKERS.some((m) => containsPhrase(norm, m));
  const intent = detectConversationalIntent(norm);

  // Extract partial screening mentions
  const screeningMentions = {};
  for (const clause of splitClauses(norm)) {
    for (const [key, phrases] of Object.entries(SCREENING_PHRASES)) {
      const m = phrases.find((p) => containsPhrase(clause, p));
      if (m) screeningMentions[key] = !isClauseNegated(clause, m);
    }
  }
  for (const part of SCREENING_PARTS) {
    const val = screeningMentions[part.key];
    if (val === undefined) continue;
    if (val === false && (state.screening[part.key] === null || isCorrection)) {
      state.screening[part.key] = false;
    } else if (val === true && (stage === TRIAGE_STAGES.EMERGENCY_SCREENING || isCorrection)) {
      state.screening[part.key] = true;
      const hit = {
        ruleId: `SCREEN-POSITIVE-${part.key.toUpperCase()}`,
        version: "1.0.0",
        label: part.label,
        severity: "EMERGENCY",
        matchedText: part.label,
        action: "call 112 (India emergency) or 108 (ambulance), or go immediately to the nearest emergency department",
      };
      state.safetyStatus = "EMERGENCY";
      state.triggeredRedFlags.push(hit);
      return {
        stage: TRIAGE_STAGES.EMERGENCY_ESCALATED,
        status: "EMERGENCY_ESCALATED",
        chiefComplaint: chiefComplaint || trimmed,
        currentQuestion: buildQuestion(TRIAGE_STAGES.EMERGENCY_ESCALATED, state),
        structuredState: state,
        reply: {
          sender: "SYSTEM",
          kind: "EMERGENCY",
          text: `EMERGENCY SAFETY ADVISORY: Positive screening for ${part.label}. Please stop and ${hit.action}.`,
        },
        safetyHits: [hit],
        extractedEntities: { symptoms: symExtracted.present, conditions: condExtracted.present, medications: medsExtracted },
        emergency: true,
        completed: false,
      };
    }
  }

  // Prefill duration if mentioned early (e.g. "dry cough for 4 days")
  if (stage !== TRIAGE_STAGES.COLLECTING_DURATION) {
    const preDur = parseDuration(norm, { allowBareNumber: false });
    if (preDur && !preDur.error && (!state.duration?.text || isCorrection)) {
      state.duration = preDur;
    }
  }

  let ackText = "";
  let directReply = null;
  let replyKind = "QUESTION";

  switch (stage) {
    case TRIAGE_STAGES.INITIAL_COMPLAINT: {
      if (symExtracted.present.length >= 1) {
        chiefComplaint = trimmed;
        const labels = symExtracted.present.map((k) => SYMPTOM_BY_KEY[k]?.label || k.replaceAll("_", " "));
        ackText = `Thank you for sharing that. I've noted ${formatList(labels, "and")}.`;
      } else if (intent) {
        directReply = `Hello! I am here to help. ${q.text}`;
        replyKind = "CLARIFY";
      } else {
        directReply = 'I could not identify a specific symptom yet. Please describe what you are feeling (e.g., "fever and dry cough for 3 days").';
        replyKind = "CLARIFY";
      }
      break;
    }

    case TRIAGE_STAGES.EMERGENCY_SCREENING: {
      const yn = parseYesNo(norm);
      const anyPart = Object.keys(screeningMentions).length > 0;
      const allNeg = GLOBAL_NEGATIVE_ALL.some((p) => containsPhrase(norm, p));
      if (yn === "YES" && !anyPart) {
        const hit = {
          ruleId: "SCREEN-POSITIVE-AFFIRMED",
          version: "1.0.0",
          label: "reported emergency screening sign",
          severity: "EMERGENCY",
          matchedText: trimmed,
          action: "call 112 (India emergency) or 108 (ambulance), or go immediately to the nearest emergency department",
        };
        state.safetyStatus = "EMERGENCY";
        state.triggeredRedFlags.push(hit);
        return {
          stage: TRIAGE_STAGES.EMERGENCY_ESCALATED,
          status: "EMERGENCY_ESCALATED",
          chiefComplaint,
          currentQuestion: buildQuestion(TRIAGE_STAGES.EMERGENCY_ESCALATED, state),
          structuredState: state,
          reply: {
            sender: "SYSTEM",
            kind: "EMERGENCY",
            text: `EMERGENCY SAFETY ADVISORY: You indicated an emergency symptom. Please stop and ${hit.action}.`,
          },
          safetyHits: [hit],
          extractedEntities: {},
          emergency: true,
          completed: false,
        };
      }
      if (allNeg || (yn === "NO" && !anyPart)) {
        for (const p of SCREENING_PARTS) {
          if (state.screening[p.key] === null) state.screening[p.key] = false;
        }
      }
      const rem = SCREENING_PARTS.filter((p) => state.screening[p.key] === null);
      if (rem.length === 0) {
        state.safetyStatus = "CLEAR";
        ackText = "Thank you — no immediate red-flag screening symptoms reported.";
      } else if (anyPart) {
        state.safetyStatus = "PARTIAL";
        const nextQ = buildQuestion(TRIAGE_STAGES.EMERGENCY_SCREENING, state);
        directReply = `Thank you. ${nextQ.text}`;
        replyKind = "QUESTION";
        return {
          stage,
          status: "ACTIVE",
          chiefComplaint,
          currentQuestion: nextQ,
          structuredState: state,
          reply: { sender: "ASSISTANT", kind: replyKind, text: directReply },
          safetyHits: [],
          extractedEntities: { symptoms: symExtracted.present, conditions: condExtracted.present, medications: medsExtracted },
          emergency: false,
          completed: false,
        };
      } else {
        // Strict validation: "Hello" or off-topic NEVER clears safety!
        state.invalidAttempts[q.id] = (state.invalidAttempts[q.id] || 0) + 1;
        directReply =
          intent === "GREETING"
            ? `Hello! Please answer my previous safety question first: ${q.text}`
            : `I couldn't understand that as an answer. ${q.text}`;
        replyKind = "CLARIFY";
      }
      break;
    }

    case TRIAGE_STAGES.COLLECTING_DURATION: {
      if (intent) {
        directReply = `Hello! Please answer my previous question: ${q.text}`;
        replyKind = "CLARIFY";
        break;
      }
      const dur = parseDuration(norm, { allowBareNumber: true });
      if (dur && !dur.error) {
        state.duration = dur;
        ackText = `Thank you, I've noted ${dur.text}.`;
      } else {
        state.invalidAttempts[q.id] = (state.invalidAttempts[q.id] || 0) + 1;
        directReply = 'I couldn\'t understand the duration. Please say how many days or hours (for example, "3 days" or "since yesterday").';
        replyKind = "CLARIFY";
      }
      break;
    }

    case TRIAGE_STAGES.COLLECTING_SEVERITY: {
      if (intent) {
        directReply = `Please answer my previous question: ${q.text}`;
        replyKind = "CLARIFY";
        break;
      }
      const sev = parseSeverity(norm, { allowWords: true });
      if (sev && !sev.error && typeof sev.value === "number") {
        state.severity = sev;
        ackText = `Thank you, I've recorded a severity of ${sev.value}/10.`;
      } else {
        state.invalidAttempts[q.id] = (state.invalidAttempts[q.id] || 0) + 1;
        directReply = "Please provide a whole number from 1 to 10 (for example, 6).";
        replyKind = "CLARIFY";
      }
      break;
    }

    case TRIAGE_STAGES.COLLECTING_ASSOCIATED_SYMPTOMS: {
      const yn = parseYesNo(norm);
      const allNeg = GLOBAL_NEGATIVE_ALL.some((p) => containsPhrase(norm, p));
      if (q.id === "fever") {
        if (symExtracted.present.includes("fever") || yn === "YES") {
          state.fever = true;
          state.confirmedSymptoms = mergeUnique(state.confirmedSymptoms, ["fever"], []);
          ackText = "Thank you, fever noted.";
        } else if (symExtracted.denied.includes("fever") || yn === "NO") {
          state.fever = false;
          state.deniedSymptoms = mergeUnique(state.deniedSymptoms, ["fever"], []);
          ackText = "Noted that you do not have fever.";
        } else {
          directReply = `Please answer yes or no: ${q.text}`;
          replyKind = "CLARIFY";
        }
      } else {
        const otherNew = symExtracted.present.filter((k) => k !== "fever");
        if (otherNew.length > 0) {
          state.otherSymptomsAnswered = true;
          state.awaitingOtherSymptomDetail = false;
          const lbls = otherNew.map((k) => SYMPTOM_BY_KEY[k]?.label || k.replaceAll("_", " "));
          ackText = `Thank you. I've added ${formatList(lbls, "and")}.`;
        } else if (!state.awaitingOtherSymptomDetail && (yn === "NO" || allNeg)) {
          state.otherSymptomsAnswered = true;
          ackText = "Thank you, no other associated symptoms noted.";
        } else if (!state.awaitingOtherSymptomDetail && yn === "YES") {
          state.awaitingOtherSymptomDetail = true;
          const detailQ = buildQuestion(stage, state);
          return {
            stage,
            status: "ACTIVE",
            chiefComplaint,
            currentQuestion: detailQ,
            structuredState: state,
            reply: { sender: "ASSISTANT", kind: "QUESTION", text: detailQ.text },
            safetyHits: [],
            extractedEntities: {},
            emergency: false,
            completed: false,
          };
        } else {
          directReply = `Could you name any other symptoms, or say "no"?`;
          replyKind = "CLARIFY";
        }
      }
      break;
    }

    case TRIAGE_STAGES.COLLECTING_MEDICAL_HISTORY: {
      const yn = parseYesNo(norm);
      const allNeg = GLOBAL_NEGATIVE_ALL.some((p) => containsPhrase(norm, p));
      if (condExtracted.present.length > 0 || medsExtracted.length > 0) {
        state.awaitingConditionDetail = false;
        if (state.medicalHistory.conditions.length === 0) state.medicalHistory.noneReported = false;
        ackText = "Thank you, I've updated your medical history and medication details.";
      } else if (!state.awaitingConditionDetail && (yn === "NO" || allNeg)) {
        state.medicalHistory.noneReported = true;
        ackText = "Thank you, no pre-existing medical conditions noted.";
      } else if (!state.awaitingConditionDetail && yn === "YES") {
        state.awaitingConditionDetail = true;
        const detailQ = buildQuestion(stage, state);
        return {
          stage,
          status: "ACTIVE",
          chiefComplaint,
          currentQuestion: detailQ,
          structuredState: state,
          reply: { sender: "ASSISTANT", kind: "QUESTION", text: detailQ.text },
          safetyHits: [],
          extractedEntities: {},
          emergency: false,
          completed: false,
        };
      } else {
        directReply = `Please name any chronic condition or medication, or reply "no".`;
        replyKind = "CLARIFY";
      }
      break;
    }

    default:
      directReply = "Your triage assessment is already completed. You can view your triage report.";
      replyKind = "INFO";
      break;
  }

  if (directReply) {
    return {
      stage,
      status: stage === TRIAGE_STAGES.COMPLETED ? "COMPLETED" : "ACTIVE",
      chiefComplaint,
      currentQuestion: q,
      structuredState: state,
      reply: { sender: "ASSISTANT", kind: replyKind, text: directReply },
      safetyHits: [],
      extractedEntities: { symptoms: symExtracted.present, conditions: condExtracted.present, medications: medsExtracted },
      emergency: false,
      completed: stage === TRIAGE_STAGES.COMPLETED,
    };
  }

  const nextStage = determineNextStage(state);
  const nextQ = buildQuestion(nextStage, state);
  const completed = nextStage === TRIAGE_STAGES.COMPLETED;
  const replyText = completed
    ? `${ackText} Your intake is complete — generating your ML-assisted triage report and specialist recommendation.`
    : `${ackText} ${nextQ.text}`.trim();

  return {
    stage: nextStage,
    status: completed ? "COMPLETED" : "ACTIVE",
    chiefComplaint,
    currentQuestion: nextQ,
    structuredState: state,
    reply: { sender: "ASSISTANT", kind: completed ? "SUMMARY" : "QUESTION", text: replyText },
    safetyHits: [],
    extractedEntities: { symptoms: symExtracted.present, conditions: condExtracted.present, medications: medsExtracted },
    emergency: false,
    completed,
  };
}
