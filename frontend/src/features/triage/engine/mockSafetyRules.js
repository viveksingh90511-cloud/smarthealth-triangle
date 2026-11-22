/**
 * PHASE 1 FRONTEND PREVIEW SAFETY RULES
 *
 * IMPORTANT: Not clinically validated. The independent authoritative Emergency Safety Engine
 * will live on the Express backend in Phase 4.
 *
 * Documented limitations:
 * - Keyword and pattern based with clause-level negation.
 * - May over-trigger on hypothetical mentions or under-trigger on uncommon phrasing.
 * - English, Hinglish, and Devanagari support is limited to configured patterns.
 */

import { EMERGENCY_NUMBERS_TEXT } from "./constants.js";
import { containsPhrase, isClauseNegated, splitClauses } from "./textUtils.js";

const BREATH_EMERGENCY_PHRASES = [
  "can't breathe",
  "cant breathe",
  "cannot breathe",
  "unable to breathe",
  "can not breathe",
  "severe breathlessness",
  "severe shortness of breath",
  "struggling to breathe",
  "gasping",
  "choking",
  "saans nahi aa rahi",
  "saans nahi le pa raha",
  "saans nahi le pa rahi",
  "saans lene mein bahut takleef",
  "सांस नहीं आ रही",
];

const RADIATION_WORDS = [
  "spreading",
  "radiating",
  "going to",
  "moving to",
  "tak ja raha",
  "tak jaa raha",
  "phail",
  "failta",
];

const ARM_JAW_WORDS = ["arm", "jaw", "left arm", "baazu", "baju", "jabda", "बाजू", "जबड़ा"];

const CHEST_PAIN_PHRASES = [
  "chest pain",
  "pain in chest",
  "chest hurts",
  "seene mein dard",
  "seene me dard",
  "chest mein dard",
  "chest me dard",
  "सीने में दर्द",
];

const CHEST_CONCERN_WORDS = [
  ...ARM_JAW_WORDS,
  "sweating",
  "pasina",
  "पसीना",
  "breathless",
  "short of breath",
  "saans phool",
];

const STROKE_PHRASES = [
  "face drooping",
  "face droop",
  "slurred speech",
  "can't speak",
  "sudden weakness",
  "weakness on one side",
  "one side weak",
  "numb on one side",
  "paralysis",
  "muh tedha",
  "munh tedha",
  "bolne mein dikkat",
  "ek taraf kamzori",
  "लकवा",
];

const BLEEDING_PHRASES = [
  "heavy bleeding",
  "severe bleeding",
  "bleeding a lot",
  "bleeding won't stop",
  "bleeding wont stop",
  "vomiting blood",
  "coughing blood",
  "coughing up blood",
  "bahut khoon",
  "khoon nahi ruk raha",
  "khoon ki ulti",
];

const LOC_PHRASES = [
  "fainted",
  "fainting",
  "passed out",
  "lost consciousness",
  "unconscious",
  "collapsed",
  "behosh",
  "behosh ho gaya",
  "behosh ho gayi",
  "बेहोश",
];

const ANAPH_PHRASES = [
  "throat swelling",
  "throat is closing",
  "swollen tongue",
  "swollen lips",
  "face swelling",
  "severe allergic reaction",
  "anaphylaxis",
  "gala band",
  "gala sooj",
  "hoth sooj",
];

const SUICIDE_PHRASES = [
  "suicide",
  "suicidal",
  "kill myself",
  "end my life",
  "want to die",
  "self harm",
  "self-harm",
  "hurt myself",
  "khudkushi",
  "aatmahatya",
  "mar jaana chahta",
  "mar jana chahti",
  "जान देना",
  "आत्महत्या",
];

function findPositivePhrase(clauses, phrases, ignoreNegation = false) {
  for (const clause of clauses) {
    for (const phrase of phrases) {
      if (!containsPhrase(clause, phrase)) continue;
      if (ignoreNegation || !isClauseNegated(clause, phrase)) {
        return phrase;
      }
    }
  }
  return null;
}

const RULES = [
  {
    id: "R-BREATH-01",
    version: "0.1-preview",
    label: "severe breathing difficulty",
    severity: "EMERGENCY",
    action: `Please stop and ${EMERGENCY_NUMBERS_TEXT}.`,
    ignoreNegation: false,
    test: (clauses) => findPositivePhrase(clauses, BREATH_EMERGENCY_PHRASES),
  },
  {
    id: "R-CHEST-01",
    version: "0.1-preview",
    label: "chest pain with concerning features",
    severity: "EMERGENCY",
    action: `Please stop and ${EMERGENCY_NUMBERS_TEXT}.`,
    ignoreNegation: false,
    test: (clauses, context) => {
      // (a) Any non-negated clause has radiation word + arm/jaw word
      for (const clause of clauses) {
        const rad = RADIATION_WORDS.find(
          (w) => containsPhrase(clause, w) && !isClauseNegated(clause, w)
        );
        const target = ARM_JAW_WORDS.find(
          (w) => containsPhrase(clause, w) && !isClauseNegated(clause, w)
        );
        if (rad && target) return `${rad} -> ${target}`;
      }

      // (b) Chest pain (present or confirmed earlier) + concerning feature in a non-negated clause
      const hasChestContext = (context?.confirmedSymptoms || []).includes("chest_pain");
      const chestClauseMatch = findPositivePhrase(clauses, CHEST_PAIN_PHRASES);
      if (hasChestContext || chestClauseMatch) {
        const concernMatch = findPositivePhrase(clauses, CHEST_CONCERN_WORDS);
        if (concernMatch) return `${chestClauseMatch || "chest_pain"} + ${concernMatch}`;
      }
      return null;
    },
  },
  {
    id: "R-STROKE-01",
    version: "0.1-preview",
    label: "possible stroke warning signs",
    severity: "EMERGENCY",
    action: `Please stop and ${EMERGENCY_NUMBERS_TEXT}.`,
    ignoreNegation: false,
    test: (clauses) => findPositivePhrase(clauses, STROKE_PHRASES),
  },
  {
    id: "R-BLEED-01",
    version: "0.1-preview",
    label: "severe or uncontrolled bleeding",
    severity: "EMERGENCY",
    action: `Please stop and ${EMERGENCY_NUMBERS_TEXT}.`,
    ignoreNegation: false,
    test: (clauses) => findPositivePhrase(clauses, BLEEDING_PHRASES),
  },
  {
    id: "R-LOC-01",
    version: "0.1-preview",
    label: "fainting or loss of consciousness",
    severity: "EMERGENCY",
    action: `Please stop and ${EMERGENCY_NUMBERS_TEXT}.`,
    ignoreNegation: false,
    test: (clauses) => findPositivePhrase(clauses, LOC_PHRASES),
  },
  {
    id: "R-ANAPH-01",
    version: "0.1-preview",
    label: "severe allergic reaction / airway swelling",
    severity: "EMERGENCY",
    action: `Please stop and ${EMERGENCY_NUMBERS_TEXT}.`,
    ignoreNegation: false,
    test: (clauses) => findPositivePhrase(clauses, ANAPH_PHRASES),
  },
  {
    id: "R-SUICIDE-01",
    version: "0.1-preview",
    label: "thoughts of self-harm or suicide",
    severity: "EMERGENCY",
    action:
      "You are not alone — please call 112 or the Tele-MANAS mental health helpline 14416 now, or reach out to someone you trust.",
    ignoreNegation: true,
    test: (clauses) => findPositivePhrase(clauses, SUICIDE_PHRASES, true),
  },
];

/**
 * Scan every normalized patient message independently of the LLM / conversation stage.
 * Returns array of triggered rules: [{ ruleId, label, matchedText, action }].
 */
export function scanForRedFlags(norm, context = { confirmedSymptoms: [] }) {
  if (!norm) return [];
  const clauses = splitClauses(norm);
  const hits = [];

  for (const rule of RULES) {
    const matchedText = rule.test(clauses, context);
    if (matchedText) {
      hits.push({
        ruleId: rule.id,
        label: rule.label,
        matchedText,
        action: rule.action,
      });
    }
  }

  return hits;
}
