/**
 * Multilingual Symptom, Condition, Duration, and Medication Lexicons (EN + Hinglish + Hindi).
 * Keys align directly with canonical 179-symptom vocabulary in ml-service.
 */

export const GREETINGS = [
  "hello", "helo", "hi", "hey", "hii", "heyy", "hlo", "namaste", "namaskar",
  "good morning", "good afternoon", "good evening", "hola", "yo",
  "hi there", "hello there", "नमस्ते",
];

export const GREETING_FILLER = [
  "there", "doctor", "sir", "madam", "ji", "bot", "assistant",
  "bhai", "bro", "yaar", "yrr", "dost", "friend", "buddy",
];

export const SMALL_TALK = ["how are you", "kaise ho", "who are you", "what can you do", "aap kaun ho"];

export const ACK_ONLY = ["ok", "okay", "k", "hmm", "thanks", "thank you", "theek hai", "accha", "achha"];

export const YES_WORDS = [
  "yes", "yeah", "yep", "yup", "ya", "yah", "haan", "han", "haa", "ha",
  "hanji", "ji", "sure", "correct", "right", "i do", "i have", "of course",
  "bilkul", "हाँ", "हां", "हा", "जी",
];

export const NEGATION_TOKENS = [
  "no", "nope", "nah", "not", "never", "none", "neither", "nor", "without",
  "don't", "dont", "do not", "didn't", "didnt", "haven't", "havent",
  "nahi", "nahin", "nhi", "nai", "na", "mat", "नहीं", "नही", "ना",
];

export const GLOBAL_NEGATIVE_ALL = [
  "none of these", "none of them", "no to all", "neither", "nothing like that",
  "aisa kuch nahi", "aisa kuch nahi hai", "kuch nahi", "koi nahi",
  "koi bhi nahi", "bilkul nahi", "not at all", "nothing", "कुछ नहीं", "ऐसा कुछ नहीं",
];

export const CORRECTION_MARKERS = [
  "actually", "sorry", "i meant", "correction", "let me correct",
  "change my answer", "galti se", "maaf kijiye", "nahi actually", "wait",
];

// Canonical keys map seamlessly to ml-service/data/processed/canonical_symptom_mapping.json
export const SYMPTOMS = [
  { key: "fever", label: "fever", phrases: ["fever", "fevr", "feaver", "temperature", "bukhar", "bukhaar", "bukhar aa raha", "bukhar aa rha", "fever aa raha", "fever aa rha", "taap", "बुखार"] },
  { key: "dry_cough", label: "dry cough", phrases: ["dry cough", "sukhi khansi", "sookhi khansi", "सूखी खांसी"] },
  { key: "cough", label: "cough", phrases: ["cough", "kough", "khansi", "khaansi", "खांसी"] },
  { key: "chest_tightness", label: "chest tightness", phrases: ["chest tightness", "tight chest", "chest tight", "chest feels heavy", "chest heavy", "chest mein tightness", "chest me tightness", "seene mein jakdan", "seene me bharipan", "seene mein bharipan"] },
  { key: "sharp_chest_pain", label: "chest pain", phrases: ["chest pain", "sharp chest pain", "pain in chest", "chest hurts", "seene mein dard", "seene me dard", "chest mein dard", "chest me dard", "सीने में दर्द"] },
  { key: "shortness_of_breath", label: "shortness of breath", phrases: ["shortness of breath", "short of breath", "breathless", "breathlessness", "difficulty breathing", "breathing difficulty", "trouble breathing", "breathing problem", "cannot breathe properly", "cant breathe properly", "saans phoolna", "saans phool rahi", "saans lene mein dikkat", "saans lene me dikkat", "सांस फूलना"] },
  { key: "headache", label: "headache", phrases: ["headache", "head ache", "headche", "hedache", "head hurts", "head is hurting", "migraine", "sir dard", "sar dard", "sir dukh", "sar dukh", "sir me dard", "sar me dard", "sir mein dard", "सिर दर्द"] },
  { key: "dizziness", label: "dizziness", phrases: ["dizzy", "dizziness", "vertigo", "lightheaded", "chakkar", "चक्कर"] },
  { key: "vomiting", label: "vomiting", phrases: ["vomit", "vomiting", "vomitting", "throwing up", "ulti", "उल्टी"] },
  { key: "nausea", label: "nausea", phrases: ["nausea", "nauseous", "ji machalna", "matli", "जी मिचलाना"] },
  { key: "upper_abdominal_pain", label: "upper abdominal pain", phrases: ["upper stomach pain", "upper abdominal pain", "upari pet me dard", "pet ke upar dard"] },
  { key: "lower_abdominal_pain", label: "lower abdominal pain", phrases: ["lower stomach pain", "lower abdominal pain", "niche pet me dard", "pet ke niche dard"] },
  { key: "side_pain", label: "side abdominal pain", phrases: ["side pain", "flank pain", "right side pain", "left side pain"] },
  { key: "sharp_abdominal_pain", label: "abdominal pain", phrases: ["stomach pain", "stomach is hurting", "stomach hurting", "stomach ache", "stomachache", "abdominal pain", "belly pain", "belly hurts", "tummy pain", "pet dard", "pet dukh", "pet mein dard", "pet me dard", "pait me dard", "pet me pain", "stomach mein pain", "stomach me pain", "पेट दर्द"] },
  { key: "stomach_bloating", label: "stomach gas / bloating", phrases: ["pet me gas", "pet mein gas", "gas ban rahi", "gas ban rhi", "gas problem", "stomach gas", "bloating", "bloated", "pet phoolna", "gas ho rahi"] },
  { key: "burning_abdominal_pain", label: "burning stomach pain", phrases: ["burning stomach", "burning abdominal pain", "acidity", "heartburn", "pet mein jalan", "pet me jalan", "seene mein jalan"] },
  { key: "sore_throat", label: "sore throat", phrases: ["sore throat", "throat pain", "gala kharab", "gale mein dard", "gale me dard", "गले में दर्द"] },
  { key: "fatigue", label: "fatigue", phrases: ["tired", "tired all the time", "feeling tired", "fatigue", "exhausted", "lethargy", "thakan", "bhot thakan", "bahut thakan", "bohot thakan", "थकान"] },
  { key: "weakness", label: "weakness", phrases: ["weakness", "weak", "feeling weak", "bhot weakness", "bahut weakness", "bohot weakness", "kamzori", "kamjori", "कमजोरी"] },
  { key: "feeling_ill", label: "feeling unwell", phrases: ["tabiyat kharab", "tabeeyat kharab", "feeling ill", "not feeling well", "unwell", "bimar lag raha"] },
  { key: "ache_all_over", label: "body ache", phrases: ["body ache", "body pain", "body me pain", "ache all over", "badan dard", "badan me dard", "बदन दर्द"] },
  { key: "diarrhea", label: "diarrhea", phrases: ["diarrhea", "diarrhoea", "loose motion", "loose motions", "dast", "दस्त"] },
  { key: "constipation", label: "constipation", phrases: ["constipation", "kabz", "कब्ज"] },
  { key: "skin_rash", label: "skin rash", phrases: ["rash", "skin rash", "hives", "daane", "चकत्ते"] },
  { key: "itching_of_skin", label: "itching", phrases: ["itching", "itchy", "khujli", "खुजली"] },
  { key: "wheezing", label: "wheezing", phrases: ["wheezing", "wheeze", "siti ki awaz"] },
  { key: "coryza", label: "runny nose", phrases: ["runny nose", "cold", "zukaam", "sardi", "जुकाम"] },
  { key: "nasal_congestion", label: "nasal congestion", phrases: ["nasal congestion", "blocked nose", "stuffy nose", "naak band"] },
  { key: "sneezing", label: "sneezing", phrases: ["sneezing", "sneeze", "chheenk", "छींक"] },
  { key: "back_pain", label: "back pain", phrases: ["back pain", "low back pain", "kamar dard", "kamar me dard", "कमर दर्द"] },
  { key: "neck_pain", label: "neck pain", phrases: ["neck pain", "gardan dard", "गर्दन दर्द"] },
  { key: "joint_pain", label: "joint pain", phrases: ["joint pain", "knee pain", "hip pain", "jodon mein dard", "ghutno me dard", "घुटने में दर्द"] },
  { key: "sweating", label: "sweating", phrases: ["sweating", "sweats", "pasina", "पसीना"] },
  { key: "chills", label: "chills", phrases: ["chills", "shivering", "thand lagna", "कंपकंपी"] },
  { key: "palpitations", label: "palpitations", phrases: ["palpitations", "racing heart", "heart pounding", "dil tez dhadakna"] },
  { key: "painful_urination", label: "painful urination", phrases: ["painful urination", "burning urination", "burning while peeing", "peshab mein jalan", "peshab me jalan"] },
  { key: "frequent_urination", label: "frequent urination", phrases: ["frequent urination", "peeing often", "baar baar peshab"] },
  { key: "ear_pain", label: "ear pain", phrases: ["ear pain", "earache", "kaan dard", "kaan me dard", "कान दर्द"] },
  { key: "eye_redness", label: "eye redness", phrases: ["red eyes", "eye redness", "pink eye", "aankh laal"] },
  { key: "pain_in_eye", label: "eye pain", phrases: ["eye pain", "pain in eye", "aankh dard"] },
  { key: "itchiness_of_eye", label: "itchy eyes", phrases: ["itchy eyes", "eye itching", "aankhon mein khujli"] },
  { key: "diminished_vision", label: "blurred vision", phrases: ["blurred vision", "blurry vision", "diminished vision", "dhundhla dikhna"] },
  { key: "anxiety_and_nervousness", label: "anxiety", phrases: ["anxiety", "anxious", "nervousness", "panic", "ghabrahat", "घबराहट"] },
  { key: "depression", label: "depressed mood", phrases: ["depression", "depressed", "sadness", "udas", "उदासी"] },
  { key: "insomnia", label: "insomnia", phrases: ["insomnia", "can't sleep", "cant sleep", "trouble sleeping", "difficulty sleeping", "sleeping problem", "neend nahi aati", "neend nhi aati", "sone me dikkat"] },
  { key: "paresthesia", label: "tingling / numbness", phrases: ["tingling", "numbness", "pins and needles", "paresthesia", "jhanjhanahat", "sunn"] },
  { key: "decreased_appetite", label: "loss of appetite", phrases: ["loss of appetite", "no appetite", "decreased appetite", "bhookh na lagna"] },
  { key: "muscle_pain", label: "muscle pain", phrases: ["muscle pain", "myalgia", "sore muscles", "maanspeshiyon mein dard"] },
  { key: "pelvic_pain", label: "pelvic pain", phrases: ["pelvic pain", "cramps", "period pain", "menstrual pain"] },
  { key: "vaginal_discharge", label: "vaginal discharge", phrases: ["vaginal discharge", "leukorrhea"] },
  { key: "hoarse_voice", label: "hoarse voice", phrases: ["hoarse voice", "hoarseness", "aawaz baithna"] },
  { key: "coughing_up_sputum", label: "phlegm / sputum", phrases: ["phlegm", "sputum", "mucus", "balgam"] },
  { key: "swollen_lymph_nodes", label: "swollen lymph nodes", phrases: ["swollen glands", "swollen lymph nodes", "gale mein ganth"] },
];

export const SYMPTOM_BY_KEY = Object.fromEntries(SYMPTOMS.map((s) => [s.key, s]));

// Exact 179 canonical symptom features accepted by ml-service/model_artifacts/triage_classifier.joblib
export const CANONICAL_ML_SYMPTOMS = [
  "abnormal_appearing_skin", "abnormal_breathing_sounds", "abnormal_involuntary_movements",
  "abnormal_movement_of_eyelid", "abusing_alcohol", "ache_all_over", "acne_or_pimples",
  "allergic_reaction", "ankle_pain", "ankle_swelling", "antisocial_behavior",
  "anxiety_and_nervousness", "arm_pain", "arm_weakness", "back_pain", "bleeding_from_ear",
  "bleeding_from_eye", "blindness", "blood_clots_during_menstrual_periods", "blood_in_stool",
  "breathing_fast", "burning_abdominal_pain", "burning_chest_pain", "chest_tightness", "chills",
  "congestion_in_chest", "constipation", "coryza", "cough", "coughing_up_sputum",
  "cramps_and_spasms", "decreased_appetite", "delusions_or_hallucinations", "depression",
  "depressive_or_psychotic_symptoms", "diaper_rash", "diarrhea", "difficulty_breathing",
  "difficulty_in_swallowing", "difficulty_speaking", "diminished_hearing", "diminished_vision",
  "disturbance_of_memory", "dizziness", "double_vision", "drug_abuse", "dry_or_flaky_scalp",
  "ear_pain", "elbow_pain", "excessive_anger", "eye_burns_or_stings", "eye_redness",
  "eyelid_swelling", "facial_pain", "fainting", "fatigue", "fears_and_phobias", "feeling_ill",
  "fever", "flu_like_syndrome", "fluid_in_ear", "fluid_retention", "focal_weakness",
  "foot_or_toe_pain", "foot_or_toe_swelling", "foreign_body_sensation_in_eye", "frontal_headache",
  "hand_or_finger_pain", "hand_or_finger_stiffness_or_tightness", "hand_or_finger_swelling",
  "hand_or_finger_weakness", "headache", "heartburn", "heavy_menstrual_flow", "hemoptysis",
  "hip_pain", "hoarse_voice", "hostile_behavior", "hot_flashes", "hurts_to_breath",
  "hysterical_behavior", "increased_heart_rate", "insomnia", "intermenstrual_bleeding",
  "irregular_appearing_scalp", "irregular_heartbeat", "irritable_infant", "itchiness_of_eye",
  "itching_of_skin", "itchy_scalp", "joint_pain", "knee_pain", "knee_swelling", "knee_weakness",
  "lack_of_growth", "lacrimation", "leg_pain", "leg_swelling", "leg_weakness", "lip_swelling",
  "long_menstrual_periods", "loss_of_sensation", "low_back_pain", "low_self_esteem",
  "lower_abdominal_pain", "lower_body_pain", "lymphedema", "muscle_pain", "nasal_congestion",
  "nausea", "neck_pain", "nosebleed", "obsessions_and_compulsions", "pain_during_intercourse",
  "pain_during_pregnancy", "pain_in_eye", "painful_menstruation", "painful_sinuses",
  "painful_urination", "palpitations", "paresthesia", "pelvic_pain", "peripheral_edema",
  "plugged_feeling_in_ear", "problems_during_pregnancy", "problems_with_movement",
  "pulling_at_ears", "pus_draining_from_ear", "recent_pregnancy", "rectal_bleeding",
  "redness_in_ear", "regurgitation", "restlessness", "rib_pain", "ringing_in_ear", "seizures",
  "sharp_abdominal_pain", "sharp_chest_pain", "shortness_of_breath", "shoulder_pain", "side_pain",
  "sinus_congestion", "skin_dryness_peeling_scaliness_or_roughness", "skin_growth",
  "skin_irritation", "skin_lesion", "skin_moles", "skin_rash", "skin_swelling", "sleepiness",
  "sneezing", "sore_throat", "spots_or_clouds_in_vision", "stomach_bloating", "suprapubic_pain",
  "sweating", "swollen_eye", "symptoms_of_eye", "symptoms_of_the_face", "symptoms_of_the_kidneys",
  "temper_problems", "throat_feels_tight", "throat_swelling", "too_little_hair",
  "unpredictable_menstruation", "upper_abdominal_pain", "vaginal_discharge", "vaginal_itching",
  "vaginal_pain", "vaginal_redness", "vomiting", "vomiting_blood", "warts", "weakness",
  "weight_gain", "wheezing", "white_discharge_from_eye", "wrist_pain", "wrist_swelling",
];

export const CANONICAL_ML_SYMPTOM_SET = new Set(CANONICAL_ML_SYMPTOMS);

export function mapFreeTextSymptomToCanonicalKey(symptomName, location = "") {
  if (!symptomName || typeof symptomName !== "string") return null;
  const raw = symptomName.toLowerCase().trim();
  const loc = String(location || "").toLowerCase().trim();
  const snake = raw.replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "");
  if (CANONICAL_ML_SYMPTOM_SET.has(snake)) return snake;

  if (/\b(abdominal|stomach|belly|tummy|pet)\b/.test(raw) && /\b(pain|ache|hurt|dard|cramp)\b/.test(raw)) {
    if (loc.includes("upper") || raw.includes("upper")) return "upper_abdominal_pain";
    if (loc.includes("lower") || raw.includes("lower")) return "lower_abdominal_pain";
    if (loc.includes("right") || loc.includes("left") || loc.includes("side")) return "side_pain";
    return "sharp_abdominal_pain";
  }
  if (/\b(gas|bloating|bloated)\b/.test(raw)) return "stomach_bloating";
  if (/\b(chest)\b/.test(raw) && /\b(heavy|tight|pressure|bharipan)\b/.test(raw)) return "chest_tightness";
  if (/\b(chest)\b/.test(raw) && /\b(pain|hurt|dard)\b/.test(raw)) return "sharp_chest_pain";
  if (/\b(acidity|heartburn|acid reflux|jalan)\b/.test(raw)) return "burning_abdominal_pain";
  if (/\b(sleep|insomnia|neend)\b/.test(raw)) return "insomnia";
  if (/\b(breath|saans)\b/.test(raw)) return "shortness_of_breath";
  if (/\b(unwell|tabiyat|ill)\b/.test(raw)) return "feeling_ill";

  for (const sym of SYMPTOMS) {
    if (sym.key === snake) return CANONICAL_ML_SYMPTOM_SET.has(sym.key) ? sym.key : null;
    if (sym.phrases.some((p) => raw.includes(p)) || raw.includes(sym.label)) {
      return CANONICAL_ML_SYMPTOM_SET.has(sym.key) ? sym.key : null;
    }
  }
  return null;
}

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
  { key: "arthritis", label: "arthritis", phrases: ["arthritis", "gathiya"] },
  { key: "pregnancy", label: "pregnancy", phrases: ["pregnant", "pregnancy", "garbhvati"] },
  { key: "tuberculosis", label: "tuberculosis", phrases: ["tb", "tuberculosis"] },
  { key: "high_cholesterol", label: "high cholesterol", phrases: ["high cholesterol", "cholesterol"] },
];

export const CONDITION_BY_KEY = Object.fromEntries(CONDITIONS.map((c) => [c.key, c]));

export const COMMON_MEDICATION_HINTS = [
  "paracetamol", "crocin", "dolo", "ibuprofen", "aspirin", "metformin",
  "insulin", "amlodipine", "atorvastatin", "salbutamol", "inhaler",
  "azithromycin", "amoxicillin", "pantoprazole", "omeprazole", "cetirizine",
  "montelukast", "levothyroxine", "thyronorm",
];

export const SCREENING_PHRASES = {
  breathlessness: [
    "shortness of breath", "short of breath", "breathless", "breathlessness",
    "breath", "breathing", "difficulty breathing", "trouble breathing",
    "saans", "sans", "saas", "सांस", "साँस",
  ],
  fainting: [
    "faint", "fainting", "fainted", "passed out", "pass out",
    "unconscious", "blackout", "behosh", "behoshi", "बेहोश",
  ],
  radiatingPain: [
    "arm", "jaw", "left arm", "baazu", "baju", "jabda",
    "बाजू", "जबड़ा", "radiating", "spreading",
  ],
};

export const NUMBER_WORDS = {
  one: 1, two: 2, three: 3, four: 4, five: 5,
  six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15,
  ek: 1, teen: 3, char: 4, chaar: 4, paanch: 5, panch: 5,
  chhe: 6, che: 6, saat: 7, aath: 8, nau: 9, das: 10,
};

export const DURATION_UNITS = {
  minute: "minutes", minutes: "minutes", min: "minutes", mins: "minutes",
  hour: "hours", hours: "hours", hr: "hours", hrs: "hours",
  ghanta: "hours", ghante: "hours", ghanton: "hours", घंटे: "hours",
  day: "days", days: "days", din: "days", dino: "days", dinon: "days", दिन: "days",
  week: "weeks", weeks: "weeks", wk: "weeks", wks: "weeks",
  hafta: "weeks", hafte: "weeks", हफ्ते: "weeks",
  month: "months", months: "months", mahina: "months", mahine: "months", महीने: "months",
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
