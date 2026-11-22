/**
 * Deterministic natural-language parsers (English, Hinglish, Devanagari)
 * for the Phase 1 Mock Triage Engine. Pure functions — no React or side effects.
 */

import {
  ACK_ONLY,
  CONDITIONS,
  CORRECTION_MARKERS,
  DURATION_UNITS,
  GLOBAL_NEGATIVE_ALL,
  GREETINGS,
  GREETING_FILLER,
  HINDI_DO,
  NO_WORDS,
  NUMBER_WORDS,
  RELATIVE_DURATIONS,
  SCREENING_PHRASES,
  SMALL_TALK,
  SYMPTOMS,
  YES_WORDS,
} from "./lexicon.js";
import {
  collapseRepeats,
  containsPhrase,
  isClauseNegated,
  levenshtein,
  splitClauses,
  stripPunctuation,
} from "./textUtils.js";

const COLLAPSED_SINGLE_GREETINGS = GREETINGS.filter((g) => !g.includes(" ")).map(collapseRepeats);
const MULTI_WORD_GREETINGS = GREETINGS.filter((g) => g.includes(" "));

// Words excluded from bare-clause yes-phrase matching to avoid matching "I do not" or "I have no"
const CONTEXTUAL_YES_PHRASES = new Set(["i do", "i have"]);
const SIMPLE_YES_WORDS = YES_WORDS.filter((w) => !CONTEXTUAL_YES_PHRASES.has(w));

/**
 * Detect whether a normalized message is purely conversational (greeting, small talk, or ack)
 * rather than a symptom or clinical answer.
 */
export function detectConversationalIntent(norm) {
  if (!norm) return null;
  const clean = stripPunctuation(norm);
  if (!clean) return null;

  const { present, denied } = extractSymptoms(norm);
  if (present.length > 0 || denied.length > 0) return null;

  // Small talk check
  if (SMALL_TALK.some((phrase) => containsPhrase(clean, phrase))) {
    return "SMALL_TALK";
  }

  // Ack-only check
  const collapsedClean = collapseRepeats(clean);
  if (
    ACK_ONLY.some(
      (phrase) => clean === phrase || collapseRepeats(phrase) === collapsedClean
    )
  ) {
    return "ACK_ONLY";
  }

  // Multi-word greetings (e.g. "good morning", "good morning doctor")
  for (const multi of MULTI_WORD_GREETINGS) {
    if (clean === multi || clean.startsWith(`${multi} `)) {
      const rest = clean.slice(multi.length).trim();
      const restTokens = rest ? rest.split(/\s+/) : [];
      if (restTokens.every((t) => GREETING_FILLER.includes(t))) {
        return "GREETING";
      }
    }
  }

  // Single-word / repeated-char / typo-tolerant greeting tokens (e.g. "heelo", "hiii", "hi there")
  const tokens = clean.split(/\s+/);
  let hasGreetingToken = false;

  for (const tok of tokens) {
    if (GREETING_FILLER.includes(tok)) continue;

    const collapsed = collapseRepeats(tok);
    const exact = COLLAPSED_SINGLE_GREETINGS.includes(collapsed);
    const fuzzy =
      !exact &&
      tok.length >= 4 &&
      COLLAPSED_SINGLE_GREETINGS.some((g) => g.length >= 3 && levenshtein(collapsed, g) <= 1);

    if (exact || fuzzy) {
      hasGreetingToken = true;
    } else {
      return null;
    }
  }

  return hasGreetingToken ? "GREETING" : null;
}

/**
 * Parse a yes/no response across English, Hinglish, and Devanagari.
 * Returns "YES", "NO", "AMBIGUOUS", or null.
 */
export function parseYesNo(norm) {
  if (!norm) return null;
  // "bilkul nahi" is an emphatic NO, not YES + NO
  const adjusted = stripPunctuation(norm).replace(/\bbilkul nahi\b/g, "nahi");
  const clauses = splitClauses(adjusted);

  let hasYes = SIMPLE_YES_WORDS.some((w) => containsPhrase(adjusted, w));
  if (!hasYes) {
    hasYes = clauses.some((c) => c === "i do" || c === "i have");
  }

  const hasNo = NO_WORDS.some((w) => containsPhrase(adjusted, w));

  if (hasYes && hasNo) return "AMBIGUOUS";
  if (hasYes) return "YES";
  if (hasNo) return "NO";
  return null;
}

/**
 * Extract present and denied canonical symptom keys using clause-level negation.
 * Deduplicates "cough" when "dry_cough" is already captured.
 */
export function extractSymptoms(norm) {
  const presentSet = new Set();
  const deniedSet = new Set();
  const clauses = splitClauses(norm);

  for (const clause of clauses) {
    for (const symptom of SYMPTOMS) {
      const matched = symptom.phrases.find((p) => containsPhrase(clause, p));
      if (!matched) continue;

      if (isClauseNegated(clause, matched)) {
        presentSet.delete(symptom.key);
        deniedSet.add(symptom.key);
      } else {
        deniedSet.delete(symptom.key);
        presentSet.add(symptom.key);
      }
    }
  }

  if (presentSet.has("dry_cough")) presentSet.delete("cough");
  if (deniedSet.has("dry_cough")) deniedSet.delete("cough");

  return {
    present: Array.from(presentSet),
    denied: Array.from(deniedSet),
  };
}

/**
 * Extract present and denied pre-existing medical condition keys using clause-level negation.
 */
export function extractConditions(norm) {
  const presentSet = new Set();
  const deniedSet = new Set();
  const clauses = splitClauses(norm);

  for (const clause of clauses) {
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

  return {
    present: Array.from(presentSet),
    denied: Array.from(deniedSet),
  };
}

/**
 * Extract partial mentions of emergency screening parts per clause.
 * Returns { breathlessness?: boolean, fainting?: boolean, radiatingPain?: boolean }.
 */
export function extractScreeningMentions(norm) {
  const mentions = {};
  const clauses = splitClauses(norm);

  for (const clause of clauses) {
    for (const [key, phrases] of Object.entries(SCREENING_PHRASES)) {
      const matched = phrases.find((p) => containsPhrase(clause, p));
      if (!matched) continue;
      mentions[key] = !isClauseNegated(clause, matched);
    }
  }

  return mentions;
}

/**
 * Check if the patient explicitly denied all listed items ("none of these", "aisa kuch nahi", etc.).
 */
export function isGlobalNegativeAll(norm) {
  if (!norm) return false;
  return GLOBAL_NEGATIVE_ALL.some((phrase) => containsPhrase(norm, phrase));
}

function parseNumericToken(token) {
  if (!token) return null;
  if (/^-?\d+(?:\.\d+)?$/.test(token)) return Number(token);
  const rangeMatch = token.match(/^(\d+)-(\d+)$/);
  if (rangeMatch) return Number(rangeMatch[2]);
  if (token === "a" || token === "an") return 1;
  if (token === HINDI_DO) return 2;
  if (Object.prototype.hasOwnProperty.call(NUMBER_WORDS, token)) {
    return NUMBER_WORDS[token];
  }
  return null;
}

function formatDurationText(value, unit) {
  const singular = value === 1 ? unit.replace(/s$/, "") : unit;
  return `${value} ${singular}`;
}

function unitToDays(value, unit) {
  switch (unit) {
    case "minutes":
      return value / 1440;
    case "hours":
      return value / 24;
    case "days":
      return value;
    case "weeks":
      return value * 7;
    case "months":
      return value * 30;
    default:
      return value;
  }
}

/**
 * Parse symptom duration from text (numeric + unit, relative phrases, or bare number when allowed).
 * Returns { value, unit, days, text }, { error: "OUT_OF_RANGE" }, or null.
 */
export function parseDuration(norm, { allowBareNumber = false } = {}) {
  if (!norm) return null;

  // Preserve internal decimal points like "1.5 days" while trimming trailing punctuation
  const cleaned = norm
    .replace(/[,;!?]+/g, " ")
    .replace(/(^|\s)\.+|\.+(\s|$)/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  const tokens = cleaned ? cleaned.split(/\s+/) : [];

  // 1. "<number|word> <unit>" (checks first match with unit)
  for (let i = 0; i < tokens.length - 1; i += 1) {
    const unit = DURATION_UNITS[tokens[i + 1]];
    if (!unit) continue;

    const val = parseNumericToken(tokens[i]);
    if (val === null) continue;

    const days = unitToDays(val, unit);
    if (days <= 0 || days > 3650) {
      return { error: "OUT_OF_RANGE" };
    }
    return {
      value: val,
      unit,
      days: Number(days.toFixed(2)),
      text: formatDurationText(val, unit),
    };
  }

  // 2. Relative duration phrases ("since yesterday", "kal se", "today", etc.)
  for (const rel of RELATIVE_DURATIONS) {
    if (containsPhrase(cleaned, rel.phrase)) {
      return {
        value: rel.value,
        unit: rel.unit,
        days: rel.days,
        text: rel.text,
      };
    }
  }

  // 3. Bare number (days) only when answering the duration question directly
  if (allowBareNumber) {
    const durationFiller = new Set([
      "about",
      "around",
      "almost",
      "nearly",
      "approx",
      "approximately",
      "lagbhag",
      "karib",
      "kareeb",
      "it's",
      "its",
      "is",
      "hai",
      "maybe",
      "for",
      "se",
    ]);
    const remaining = tokens.filter((t) => !durationFiller.has(t));
    if (remaining.length === 1) {
      const val = parseNumericToken(remaining[0]);
      if (val !== null) {
        if (val <= 0 || val > 3650) return { error: "OUT_OF_RANGE" };
        return {
          value: val,
          unit: "days",
          days: val,
          text: formatDurationText(val, "days"),
        };
      }
    }
  }

  return null;
}

const SEVERITY_FILLER = new Set([
  "it",
  "is",
  "its",
  "it's",
  "around",
  "about",
  "maybe",
  "severity",
  "pain",
  "level",
  "hai",
  "lagbhag",
  "rate",
]);

/**
 * Parse a 1–10 severity rating (digits, "/10" fractions, standalone number words, or descriptors).
 * Returns { value, approximate }, { error: "OUT_OF_RANGE" | "NOT_INTEGER" }, or null.
 */
export function parseSeverity(norm, { allowWords = true } = {}) {
  if (!norm) return null;

  const cleaned = norm
    .replace(/[,;!?]+/g, " ")
    .replace(/(^|\s)\.+|\.+(\s|$)/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  // Handle "7/10" or "4 out of 10" — ignore denominator after "/" or "out of"
  const fractionMatch = cleaned.match(/(-?\d+(?:\.\d+)?)\s*(?:\/|out of)\s*(\d+(?:\.\d+)?)/);
  if (fractionMatch) {
    const n = Number(fractionMatch[1]);
    if (n < 1 || n > 10) return { error: "OUT_OF_RANGE" };
    if (!Number.isInteger(n)) return { error: "NOT_INTEGER" };
    return { value: n, approximate: false };
  }

  // Strip numbers paired with duration units (e.g. "5 days") so duration corrections aren't misread
  const tokens = cleaned.split(/\s+/);
  const nonDurationTokens = [];
  for (let i = 0; i < tokens.length; i += 1) {
    if (i + 1 < tokens.length && DURATION_UNITS[tokens[i + 1]]) {
      i += 1; // skip number + duration unit pair
      continue;
    }
    nonDurationTokens.push(tokens[i]);
  }
  const withoutDurationPairs = nonDurationTokens.join(" ");

  const digitMatch = withoutDurationPairs.match(/-?\d+(?:\.\d+)?/);
  if (digitMatch) {
    const n = Number(digitMatch[0]);
    if (n < 1 || n > 10) return { error: "OUT_OF_RANGE" };
    if (!Number.isInteger(n)) return { error: "NOT_INTEGER" };
    return { value: n, approximate: false };
  }

  // Number words only when the message is essentially that number word
  const meaningful = nonDurationTokens.filter((t) => !SEVERITY_FILLER.has(t));
  if (meaningful.length === 1) {
    const wordVal =
      meaningful[0] === HINDI_DO ? 2 : NUMBER_WORDS[meaningful[0]] ?? null;
    if (wordVal !== null) {
      if (wordVal < 1 || wordVal > 10) return { error: "OUT_OF_RANGE" };
      return { value: wordVal, approximate: false };
    }
  }

  if (allowWords) {
    const mildWords = ["mild", "halka", "thoda", "kam", "low"];
    const moderateWords = ["moderate", "medium", "theek-thaak", "theek thaak"];
    const severeWords = ["severe", "bahut", "tez", "very bad", "unbearable", "intense"];

    if (severeWords.some((w) => containsPhrase(cleaned, w))) {
      return { value: 8, approximate: true };
    }
    if (moderateWords.some((w) => containsPhrase(cleaned, w))) {
      return { value: 5, approximate: true };
    }
    if (mildWords.some((w) => containsPhrase(cleaned, w))) {
      return { value: 3, approximate: true };
    }
  }

  return null;
}

/**
 * Extract severity only when an explicit severity cue is present ("out of 10", "/10",
 * "severity", "pain is", etc.), for prefill or out-of-stage corrections.
 */
export function extractExplicitSeverity(norm) {
  if (!norm) return null;
  const hasCue =
    /\d+(?:\.\d+)?\s*(?:\/|out of)\s*10\b/.test(norm) ||
    ["severity", "rate", "scale", "pain is", "pain level", "dard"].some((cue) =>
      containsPhrase(norm, cue)
    );
  if (!hasCue) return null;
  return parseSeverity(norm, { allowWords: false });
}

/**
 * Detect whether the patient is correcting or updating a previously stated answer.
 */
export function hasCorrectionMarker(norm) {
  if (!norm) return false;
  return CORRECTION_MARKERS.some((marker) => containsPhrase(norm, marker));
}
