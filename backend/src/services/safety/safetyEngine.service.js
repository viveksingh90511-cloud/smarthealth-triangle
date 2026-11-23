/**
 * Independent Deterministic Emergency Safety Engine (Phase 6).
 *
 * Operates completely independently of the LLM and ML classifiers.
 * Evaluates every patient message and accumulated structured symptom state across
 * English, Hinglish, and Hindi Devanagari with Unicode-safe clause-level negation.
 *
 * Disclaimer: Research prototype rules — NOT clinically validated.
 */

export const EMERGENCY_NUMBERS_TEXT =
  "call 112 (India emergency) or 108 (ambulance), or go immediately to the nearest emergency department";

export const EMERGENCY_SAFETY_DISCLAIMER =
  "Emergency safety rules are deterministic research prototype safeguards, not a substitute for emergency dispatch or clinical triage.";

const DEVANAGARI_DIGITS = {
  "०": "0",
  "१": "1",
  "२": "2",
  "३": "3",
  "४": "4",
  "५": "5",
  "६": "6",
  "७": "7",
  "८": "8",
  "९": "9",
};

const NEGATION_TOKENS = [
  "no",
  "nope",
  "nah",
  "not",
  "never",
  "none",
  "neither",
  "nor",
  "without",
  "don't",
  "dont",
  "do not",
  "didn't",
  "didnt",
  "haven't",
  "havent",
  "nahi",
  "nahin",
  "nhi",
  "nai",
  "na",
  "mat",
  "नहीं",
  "नही",
  "ना",
];

export function normalizeSafetyText(raw) {
  if (typeof raw !== "string") return "";
  return raw
    .toLowerCase()
    .replace(/[०-९]/g, (d) => DEVANAGARI_DIGITS[d] || d)
    .replace(/[’‘]/g, "'")
    .replace(/[^\p{L}\p{M}\p{N}\s'/.,;!?-]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function stripPunctuation(text) {
  if (!text) return "";
  return text.replace(/[,.;!?]/g, " ").replace(/\s+/g, " ").trim();
}

export function splitClauses(norm) {
  if (!norm) return [];
  const byPunctuation = norm.split(/[,.;!?]+/);
  const clauses = [];

  for (const chunk of byPunctuation) {
    const trimmed = chunk.trim();
    if (!trimmed) continue;

    const withoutParts = trimmed.split(/(?=(?:^|\s)without(?:\s|$))/);
    for (const part of withoutParts) {
      const subParts = part
        .trim()
        .split(/(?:^|\s)(?:but|lekin|magar|par|and|aur|however|लेकिन|मगर|और)(?=\s|$)/u);
      for (const sub of subParts) {
        const cleaned = stripPunctuation(sub);
        if (cleaned) clauses.push(cleaned);
      }
    }
  }
  return clauses;
}

export function containsPhrase(text, phrase) {
  const cleanText = stripPunctuation(text);
  const cleanPhrase = stripPunctuation(phrase);
  if (!cleanText || !cleanPhrase) return false;
  return ` ${cleanText} `.includes(` ${cleanPhrase} `);
}

export function isClauseNegated(clause, matchedPhrase) {
  let padded = ` ${stripPunctuation(clause)} `;
  const target = ` ${stripPunctuation(matchedPhrase)} `;
  if (target.trim()) {
    while (padded.includes(target)) {
      padded = padded.replace(target, " ");
    }
  }
  const remainder = padded.replace(/\s+/g, " ").trim();
  if (!remainder) return false;
  return NEGATION_TOKENS.some((neg) => containsPhrase(remainder, neg));
}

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

const BREATH_EMERGENCY_PHRASES = [
  "can't breathe",
  "cant breathe",
  "cannot breathe",
  "cannot breathe properly",
  "can't breathe properly",
  "cant breathe properly",
  "unable to breathe",
  "can not breathe",
  "severe breathlessness",
  "severe shortness of breath",
  "severe breathing problem",
  "struggling to breathe",
  "gasping",
  "choking",
  "blue lips",
  "cyanosis",
  "saans nahi aa rahi",
  "saans nahi le pa raha",
  "saans nahi le pa rahi",
  "saans nahi le pa rha",
  "saans nahi le pa rhi",
  "saans lene mein bahut takleef",
  "saans lene me bahut takleef",
  "saans lene me dikkat",
  "saans ruk rahi",
  "saans ruk rhi",
  "bahut zyada saans phool rahi",
  "सांस नहीं आ रही",
  "सांस लेने में बहुत तकलीफ",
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
  "sharp chest pain",
  "crushing chest",
  "chest pressure",
  "chest feels heavy",
  "seene me bharipan",
  "seene mein bharipan",
  "seene mein dard",
  "seene me dard",
  "chest mein dard",
  "chest me dard",
  "सीने में दर्द",
];

const CHEST_CONCERN_WORDS = [
  ...ARM_JAW_WORDS,
  "sweating",
  "cold sweat",
  "pasina",
  "पसीना",
  "breathless",
  "shortness of breath",
  "short of breath",
  "dizziness",
  "dizzy",
  "chakkar",
  "nausea",
  "saans phool",
];

const STROKE_PHRASES = [
  "face drooping",
  "face droop",
  "slurred speech",
  "slurring words",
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
  "मुंह टेढ़ा",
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
  "hemoptysis",
  "bahut khoon",
  "khoon nahi ruk raha",
  "khoon ki ulti",
  "खून की उल्टी",
];

const LOC_PHRASES = [
  "fainted",
  "fainting",
  "passed out",
  "lost consciousness",
  "unconscious",
  "collapsed",
  "seizure",
  "fits",
  "behosh",
  "behosh ho gaya",
  "behosh ho gayi",
  "बेहोश",
  "दौरा",
];

const ANAPH_PHRASES = [
  "throat swelling",
  "throat is closing",
  "swollen tongue",
  "swollen lips",
  "lip swelling",
  "face swelling",
  "severe allergic reaction",
  "anaphylaxis",
  "gala band",
  "gala sooj",
  "hoth sooj",
  "गला बंद",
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

const RULES = [
  {
    id: "R-BREATH-01",
    version: "1.0.0",
    label: "severe breathing difficulty",
    severity: "EMERGENCY",
    action: `Please stop and ${EMERGENCY_NUMBERS_TEXT}.`,
    test: (clauses) => findPositivePhrase(clauses, BREATH_EMERGENCY_PHRASES),
  },
  {
    id: "R-CHEST-01",
    version: "1.0.0",
    label: "chest pain with concerning features",
    severity: "EMERGENCY",
    action: `Please stop and ${EMERGENCY_NUMBERS_TEXT}.`,
    test: (clauses, context) => {
      for (const clause of clauses) {
        const rad = RADIATION_WORDS.find(
          (w) => containsPhrase(clause, w) && !isClauseNegated(clause, w)
        );
        const target = ARM_JAW_WORDS.find(
          (w) => containsPhrase(clause, w) && !isClauseNegated(clause, w)
        );
        if (rad && target) return `${rad} -> ${target}`;
      }

      const syms = context?.confirmedSymptoms || [];
      const hasChestContext = syms.includes("chest_pain") || syms.includes("sharp_chest_pain");
      const chestClauseMatch = findPositivePhrase(clauses, CHEST_PAIN_PHRASES);
      if (hasChestContext || chestClauseMatch) {
        const concernMatch = findPositivePhrase(clauses, CHEST_CONCERN_WORDS);
        if (concernMatch) return `${chestClauseMatch || "chest_pain"} + ${concernMatch}`;
        // Also escalate if accumulated structured symptoms already combine chest pain with diaphoresis/dyspnea/fainting
        if (
          hasChestContext &&
          (syms.includes("shortness_of_breath") ||
            syms.includes("difficulty_breathing") ||
            syms.includes("sweating") ||
            syms.includes("fainting"))
        ) {
          return "accumulated chest_pain + cardiopulmonary red-flag combination";
        }
      }
      return null;
    },
  },
  {
    id: "R-STROKE-01",
    version: "1.0.0",
    label: "possible stroke warning signs",
    severity: "EMERGENCY",
    action: `Please stop and ${EMERGENCY_NUMBERS_TEXT}.`,
    test: (clauses) => findPositivePhrase(clauses, STROKE_PHRASES),
  },
  {
    id: "R-BLEED-01",
    version: "1.0.0",
    label: "severe or uncontrolled bleeding",
    severity: "EMERGENCY",
    action: `Please stop and ${EMERGENCY_NUMBERS_TEXT}.`,
    test: (clauses) => findPositivePhrase(clauses, BLEEDING_PHRASES),
  },
  {
    id: "R-LOC-01",
    version: "1.0.0",
    label: "fainting, seizure, or loss of consciousness",
    severity: "EMERGENCY",
    action: `Please stop and ${EMERGENCY_NUMBERS_TEXT}.`,
    test: (clauses) => findPositivePhrase(clauses, LOC_PHRASES),
  },
  {
    id: "R-ANAPH-01",
    version: "1.0.0",
    label: "severe allergic reaction / airway swelling",
    severity: "EMERGENCY",
    action: `Please stop and ${EMERGENCY_NUMBERS_TEXT}.`,
    test: (clauses) => findPositivePhrase(clauses, ANAPH_PHRASES),
  },
  {
    id: "R-SUICIDE-01",
    version: "1.0.0",
    label: "thoughts of self-harm or suicide",
    severity: "EMERGENCY",
    action:
      "You are not alone — please call 112 or the Tele-MANAS mental health helpline 14416 now, or reach out to someone you trust.",
    test: (clauses) => findPositivePhrase(clauses, SUICIDE_PHRASES, true),
  },
];

/**
 * Scan raw patient message and accumulated structured context independently of LLM/ML.
 */
export function scanMessageForRedFlags(rawText, context = { confirmedSymptoms: [] }) {
  const norm = normalizeSafetyText(rawText);
  const clauses = norm ? splitClauses(norm) : [];
  const hits = [];

  for (const rule of RULES) {
    const matchedText = rule.test(clauses, context);
    if (matchedText) {
      hits.push({
        ruleId: rule.id,
        version: rule.version,
        label: rule.label,
        severity: rule.severity,
        matchedText,
        action: rule.action,
      });
    }
  }

  return hits;
}
