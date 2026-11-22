/**
 * English, Hinglish, and Devanagari phrase lexicons for the Phase 1 Mock Triage Engine.
 * All phrases must be in lowercase normalized form.
 */

export const GREETINGS = [
  "hello",
  "helo",
  "hi",
  "hey",
  "hii",
  "hlo",
  "namaste",
  "namaskar",
  "good morning",
  "good afternoon",
  "good evening",
  "hola",
  "yo",
  "hi there",
  "hello there",
  "नमस्ते",
];

export const GREETING_FILLER = ["there", "doctor", "sir", "madam", "ji", "bot", "assistant"];

export const SMALL_TALK = [
  "how are you",
  "kaise ho",
  "who are you",
  "what can you do",
  "aap kaun ho",
];

export const ACK_ONLY = [
  "ok",
  "okay",
  "k",
  "hmm",
  "thanks",
  "thank you",
  "theek hai",
  "accha",
  "achha",
];

export const YES_WORDS = [
  "yes",
  "yeah",
  "yep",
  "yup",
  "ya",
  "yah",
  "haan",
  "han",
  "haa",
  "ha",
  "hanji",
  "ji",
  "sure",
  "correct",
  "right",
  "i do",
  "i have",
  "of course",
  "bilkul",
  "हाँ",
  "हां",
  "हा",
  "जी",
];

/**
 * NOTE: Intentionally excludes "can't", "cannot", "unable", "can not"
 * so phrases like "I can't breathe" are NEVER classified as negated.
 */
export const NEGATION_TOKENS = [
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

export const NO_WORDS = [...NEGATION_TOKENS];

export const GLOBAL_NEGATIVE_ALL = [
  "none of these",
  "none of them",
  "no to all",
  "neither",
  "nothing like that",
  "aisa kuch nahi",
  "aisa kuch nahi hai",
  "kuch nahi",
  "koi nahi",
  "koi bhi nahi",
  "bilkul nahi",
  "not at all",
  "nothing",
  "कुछ नहीं",
  "ऐसा कुछ नहीं",
];

export const CORRECTION_MARKERS = [
  "actually",
  "sorry",
  "i meant",
  "correction",
  "let me correct",
  "change my answer",
  "galti se",
  "maaf kijiye",
  "nahi actually",
  "wait",
];

export const SYMPTOMS = [
  {
    key: "fever",
    label: "fever",
    phrases: ["fever", "temperature", "bukhar", "bukhaar", "taap", "बुखार"],
  },
  {
    key: "dry_cough",
    label: "dry cough",
    phrases: ["dry cough", "sukhi khansi", "sookhi khansi"],
  },
  {
    key: "cough",
    label: "cough",
    phrases: ["cough", "khansi", "khaansi", "खांसी"],
  },
  {
    key: "chest_tightness",
    label: "chest tightness",
    phrases: [
      "chest tightness",
      "tight chest",
      "chest tight",
      "chest mein tightness",
      "chest me tightness",
      "chest mein thoda tightness",
      "seene mein jakdan",
    ],
  },
  {
    key: "chest_pain",
    label: "chest pain",
    phrases: [
      "chest pain",
      "pain in chest",
      "chest hurts",
      "seene mein dard",
      "seene me dard",
      "chest mein dard",
      "chest me dard",
      "सीने में दर्द",
    ],
  },
  {
    key: "shortness_of_breath",
    label: "shortness of breath",
    phrases: [
      "shortness of breath",
      "short of breath",
      "breathless",
      "breathlessness",
      "difficulty breathing",
      "breathing difficulty",
      "trouble breathing",
      "saans phoolna",
      "saans phool rahi",
      "saans lene mein dikkat",
      "सांस फूलना",
    ],
  },
  {
    key: "headache",
    label: "headache",
    phrases: ["headache", "sir dard", "sar dard", "sir mein dard", "सिर दर्द"],
  },
  {
    key: "dizziness",
    label: "dizziness",
    phrases: ["dizzy", "dizziness", "chakkar", "चक्कर"],
  },
  {
    key: "nausea_vomiting",
    label: "nausea / vomiting",
    phrases: ["nausea", "vomit", "vomiting", "ulti", "ji machalna", "उल्टी"],
  },
  {
    key: "abdominal_pain",
    label: "abdominal pain",
    phrases: ["stomach pain", "abdominal pain", "pet dard", "pet mein dard", "पेट दर्द"],
  },
  {
    key: "sore_throat",
    label: "sore throat",
    phrases: ["sore throat", "throat pain", "gala kharab", "gale mein dard"],
  },
  {
    key: "fatigue",
    label: "fatigue",
    phrases: ["tired", "fatigue", "weakness", "thakan", "kamzori", "थकान"],
  },
  {
    key: "body_ache",
    label: "body ache",
    phrases: ["body ache", "badan dard"],
  },
  {
    key: "diarrhea",
    label: "diarrhea",
    phrases: ["diarrhea", "diarrhoea", "loose motion", "loose motions", "dast"],
  },
  {
    key: "rash",
    label: "rash",
    phrases: ["rash", "itching", "khujli", "daane"],
  },
  {
    key: "wheezing",
    label: "wheezing",
    phrases: ["wheezing", "wheeze"],
  },
  {
    key: "runny_nose",
    label: "runny nose / cold",
    phrases: ["runny nose", "cold", "zukaam", "sardi"],
  },
  {
    key: "back_pain",
    label: "back pain",
    phrases: ["back pain", "kamar dard"],
  },
  {
    key: "joint_pain",
    label: "joint pain",
    phrases: ["joint pain", "jodon mein dard"],
  },
  {
    key: "sweating",
    label: "sweating",
    phrases: ["sweating", "pasina", "पसीना"],
  },
];

export const SYMPTOM_BY_KEY = Object.fromEntries(SYMPTOMS.map((s) => [s.key, s]));

export const CONDITIONS = [
  { key: "asthma", label: "asthma", phrases: ["asthma", "dama", "दमा"] },
  { key: "allergies", label: "allergies", phrases: ["allergy", "allergies", "allergic", "एलर्जी"] },
  { key: "diabetes", label: "diabetes", phrases: ["diabetes", "sugar", "madhumeh", "शुगर", "मधुमेह"] },
  { key: "hypertension", label: "hypertension", phrases: ["hypertension", "high bp", "high blood pressure", "bp", "बीपी"] },
  { key: "heart_disease", label: "heart disease", phrases: ["heart disease", "heart problem", "heart patient", "dil ki bimari"] },
  { key: "copd", label: "COPD", phrases: ["copd"] },
  { key: "thyroid", label: "thyroid condition", phrases: ["thyroid"] },
  { key: "kidney_disease", label: "kidney disease", phrases: ["kidney disease", "kidney problem"] },
  { key: "migraine", label: "migraine", phrases: ["migraine"] },
  { key: "epilepsy", label: "epilepsy", phrases: ["epilepsy"] },
  { key: "arthritis", label: "arthritis", phrases: ["arthritis"] },
  { key: "pregnancy", label: "pregnancy", phrases: ["pregnant", "pregnancy", "garbhvati"] },
  { key: "tuberculosis", label: "tuberculosis", phrases: ["tb", "tuberculosis"] },
  { key: "high_cholesterol", label: "high cholesterol", phrases: ["high cholesterol", "cholesterol"] },
];

export const CONDITION_BY_KEY = Object.fromEntries(CONDITIONS.map((c) => [c.key, c]));

export const SCREENING_PHRASES = {
  breathlessness: [
    "shortness of breath",
    "short of breath",
    "breathless",
    "breathlessness",
    "breath",
    "breathing",
    "difficulty breathing",
    "trouble breathing",
    "saans",
    "sans",
    "saas",
    "सांस",
    "साँस",
  ],
  fainting: [
    "faint",
    "fainting",
    "fainted",
    "passed out",
    "pass out",
    "unconscious",
    "blackout",
    "behosh",
    "behoshi",
    "बेहोश",
  ],
  radiatingPain: [
    "arm",
    "jaw",
    "left arm",
    "baazu",
    "baju",
    "jabda",
    "बाजू",
    "जबड़ा",
    "radiating",
    "spreading",
  ],
};

export const NUMBER_WORDS = {
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  eleven: 11,
  twelve: 12,
  thirteen: 13,
  fourteen: 14,
  fifteen: 15,
  sixteen: 16,
  seventeen: 17,
  eighteen: 18,
  nineteen: 19,
  twenty: 20,
  ek: 1,
  teen: 3,
  char: 4,
  chaar: 4,
  paanch: 5,
  panch: 5,
  chhe: 6,
  che: 6,
  saat: 7,
  aath: 8,
  nau: 9,
  das: 10,
};

// "do" is handled separately so English "I do" / "do you" is never misparsed as 2
export const HINDI_DO = "do";

export const DURATION_UNITS = {
  minute: "minutes",
  minutes: "minutes",
  min: "minutes",
  mins: "minutes",
  hour: "hours",
  hours: "hours",
  hr: "hours",
  hrs: "hours",
  ghanta: "hours",
  ghante: "hours",
  ghanton: "hours",
  घंटे: "hours",
  day: "days",
  days: "days",
  din: "days",
  dino: "days",
  dinon: "days",
  दिन: "days",
  week: "weeks",
  weeks: "weeks",
  wk: "weeks",
  wks: "weeks",
  hafta: "weeks",
  hafte: "weeks",
  हफ्ते: "weeks",
  month: "months",
  months: "months",
  mahina: "months",
  mahine: "months",
  महीने: "months",
};

export const RELATIVE_DURATIONS = [
  { phrase: "since yesterday", value: 1, unit: "days", days: 1, text: "since yesterday (1 day)" },
  { phrase: "kal se", value: 1, unit: "days", days: 1, text: "since yesterday (1 day)" },
  { phrase: "yesterday", value: 1, unit: "days", days: 1, text: "1 day" },
  { phrase: "this morning", value: 0.5, unit: "days", days: 0.5, text: "less than a day" },
  { phrase: "since morning", value: 0.5, unit: "days", days: 0.5, text: "less than a day" },
  { phrase: "subah se", value: 0.5, unit: "days", days: 0.5, text: "less than a day" },
  { phrase: "aaj se", value: 0.5, unit: "days", days: 0.5, text: "less than a day" },
  { phrase: "today", value: 0.5, unit: "days", days: 0.5, text: "less than a day" },
  { phrase: "since last week", value: 7, unit: "days", days: 7, text: "1 week" },
  { phrase: "pichle hafte se", value: 7, unit: "days", days: 7, text: "1 week" },
];
