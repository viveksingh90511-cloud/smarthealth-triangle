/**
 * Context-Aware Multilingual Fallback Engine (English + Hindi + Hinglish + Typos).
 *
 * Used automatically whenever GEMINI_API_KEY is absent, rate-limited, or returns
 * malformed output. Handles all natural human phrasing, contextual continuation,
 * greetings, off-topic questions, medicine/report questions, and single-question follow-ups.
 */

import { containsPhrase, normalizeSafetyText, scanMessageForRedFlags } from "../safety/safetyEngine.service.js";
import {
  detectConversationalIntent,
  extractConditions,
  extractMedications,
  extractSymptoms,
  parseDuration,
  parseSeverity,
  parseYesNo,
} from "./conversationEngine.service.js";
import { SYMPTOM_BY_KEY } from "./lexicon.js";

const HINGLISH_HINT_WORDS = [
  "mere", "mera", "meri", "mujhe", "mujhko", "pet", "pait", "dard", "dukh", "ho raha",
  "ho rahi", "ho rha", "ho rhi", "kal se", "aaj se", "din se", "bhot", "bahut", "bohot",
  "thoda", "abhi", "ab", "bhi", "bhai", "yaar", "yrr", "haan", "hanji", "nahi", "nhi",
  "kya", "kaise", "lag raha", "lag rha", "tabiyat", "kharab", "bukhar", "sar", "sir",
  "gala", "saans", "kamzori", "kamjori", "thakan", "ulti", "chakkar", "ban rahi", "ban rhi",
  "pet mein", "pet me", "sir mein", "sir me", "side mein", "lagatar", "kabhi",
];

const IRRELEVANT_KEYWORDS = [
  "weather", "temperature outside", "mausam", "rain", "cricket", "score", "match",
  "movie", "song", "music", "joke", "funny", "capital of", "president", "prime minister",
  "coding", "python", "javascript", "stock market", "bitcoin", "news", "time kya",
];

const GENERAL_HEALTH_KEYWORDS = [
  "drink water", "hydration", "paani", "diet", "healthy food", "exercise", "yoga", "sleep tips",
  "kitne ghante sona", "immunity", "vitamin", "healthy lifestyle", "prevent",
];

const REPORT_KEYWORDS = [
  "blood test", "cbc", "hemoglobin", "wbc", "platelet", "lft", "kft", "thyroid", "tsh",
  "lipid", "cholesterol", "hba1c", "report", "lab report", "ocr",
];

const MEDICINE_KEYWORDS = [
  "medicine", "tablet", "tab ", "capsule", "dawai", "dawa", "syrup", "paracetamol",
  "dolo", "crocin", "ibuprofen", "pantoprazole", "antibiotic", "dose", "dosage", "khau",
];

function detectLanguageStyle(rawText) {
  if (/[\u0900-\u097F]/.test(rawText || "")) return "hindi";
  const norm = normalizeSafetyText(rawText);
  let hits = 0;
  for (const w of HINGLISH_HINT_WORDS) {
    if (containsPhrase(norm, w) || norm.includes(w)) hits += 1;
  }
  return hits >= 1 ? "hinglish" : "english";
}

function extractLocation(norm) {
  if (/\b(right side|right mein|right me|daayein|dayein)\b/.test(norm)) return "right side";
  if (/\b(left side|left mein|left me|baayein|bayein)\b/.test(norm)) return "left side";
  if (/\b(upper|upari|upar|upper part)\b/.test(norm)) return "upper abdomen";
  if (/\b(lower|niche|neeche|lower part)\b/.test(norm)) return "lower abdomen";
  if (/\b(poora|whole|entire|all over)\b/.test(norm)) return "whole abdomen";
  return null;
}

function extractFrequency(norm) {
  if (/\b(continuous|continuously|lagatar|lagaatar|constant|constantly|har waqt|all the time|nonstop)\b/.test(norm)) {
    return "continuous";
  }
  if (/\b(intermittent|kabhi kabhi|kabhi-kabhi|comes and goes|ruk ruk kar|occasionally|sometimes)\b/.test(norm)) {
    return "intermittent";
  }
  return null;
}

function extractDemographics(norm) {
  const ageMatch = norm.match(/\b(\d{1,2})\s*(?:years?\s*old|yrs?|saal|years)\b/);
  const age = ageMatch ? Number(ageMatch[1]) : null;
  let gender = null;
  if (/\b(male|man|boy|ladka|purush)\b/.test(norm)) gender = "male";
  else if (/\b(female|woman|girl|ladki|mahila)\b/.test(norm)) gender = "female";
  return { age, gender };
}

function symptomDisplay(symKey) {
  const map = {
    sharp_abdominal_pain: "abdominal pain",
    upper_abdominal_pain: "upper abdominal pain",
    lower_abdominal_pain: "lower abdominal pain",
    side_pain: "side abdominal pain",
    stomach_bloating: "stomach gas / bloating",
    burning_abdominal_pain: "burning stomach pain / acidity",
    ache_all_over: "body pain",
    shortness_of_breath: "breathing difficulty",
    feeling_ill: "feeling unwell",
  };
  return map[symKey] || SYMPTOM_BY_KEY[symKey]?.label || symKey.replaceAll("_", " ");
}

function isImprovementUpdate(norm) {
  return /\b(better|thoda better|pehle se better|thoda kam|kam hai|kam ho raha|improving|relief|aaram|better lag raha|pehle se theek|ab theek)\b/.test(
    norm
  );
}

function isWorseningUpdate(norm) {
  return /\b(worse|badh gaya|badh raha|zyada ho raha|jyada ho raha|tez ho gaya|aggravated)\b/.test(norm);
}

export function analyzeTriageTurnFallback({ message, memory = {} }) {
  const raw = String(message || "").trim();
  const norm = normalizeSafetyText(raw);
  const lang = detectLanguageStyle(raw);
  const priorSymptoms = Array.isArray(memory.symptoms) ? memory.symptoms : [];
  const priorAsked = new Set(Array.isArray(memory.askedTopics) ? memory.askedTopics : []);
  const Demographics = extractDemographics(norm);

  // 1. Emergency Check First
  const confirmedKeys = priorSymptoms.map((s) => s.canonicalKey).filter(Boolean);
  const safetyHits = scanMessageForRedFlags(raw, { confirmedSymptoms: confirmedKeys });
  if (safetyHits.length > 0) {
    const labels = safetyHits.map((h) => h.label);
    const resp =
      lang === "hinglish" || lang === "hindi"
        ? `Emergency chetavani: Aapke message mein gambhir lakshan (${labels.join(", ")}) dikh rahe hain. Kripya bilkul delay na karein aur turant 112 / 108 par call karein ya nazdeeki emergency hospital jayein.`
        : `EMERGENCY ADVISORY: Your message describes urgent warning signs (${labels.join(", ")}). Please do not delay and call 112 / 108 or go to the nearest emergency department immediately.`;
    return {
      ok: true,
      mode: "multilingual-fallback",
      provider: "rule-structured-engine",
      data: {
        intent: "emergency",
        language: lang,
        understood_message: `Emergency warning signs detected: ${labels.join(", ")}`,
        symptoms: [],
        associated_symptoms: [],
        denied_symptoms: [],
        medical_history: [],
        current_medications: [],
        demographics: Demographics,
        topic_changed: false,
        urgency: "emergency",
        red_flags: labels,
        follow_up_question: null,
        response: resp,
        specialist_recommendation: "Emergency Medicine",
        ready_for_ml: false,
      },
    };
  }

  // Extract clinical concepts from current message
  const symEx = extractSymptoms(norm);
  const condEx = extractConditions(norm);
  const medsEx = extractMedications(norm);
  const dur = parseDuration(norm, { allowBareNumber: priorSymptoms.length > 0 && memory.lastIntent === "symptom_reporting" });
  const sev = parseSeverity(norm, { allowWords: true });
  const loc = extractLocation(norm);
  const freq = extractFrequency(norm);
  const yn = parseYesNo(norm);
  const improving = isImprovementUpdate(norm);
  const worsening = isWorseningUpdate(norm);

  const hasNewSymptomTerms = symEx.present.length > 0;
  const hasContextualFollowUp = Boolean(
    priorSymptoms.length > 0 &&
      (loc || freq || (dur && !dur.error) || (sev && !sev.error) || improving || worsening || yn || symEx.denied.length > 0)
  );

  // 2. Greetings (when no symptom & not answering a symptom question)
  const convIntent = detectConversationalIntent(norm);
  if (!hasNewSymptomTerms && !hasContextualFollowUp && (convIntent === "GREETING" || convIntent === "SMALL_TALK")) {
    const resp =
      lang === "hinglish" || lang === "hindi"
        ? "Namaste! Main Smart Health Triage assistant hoon. Batayein aaj aapko kya problem ho rahi hai ya kaunse symptoms feel ho rahe hain?"
        : "Hello! I'm the Smart Health Triage assistant. Tell me in your own words what symptoms or health concern you are experiencing today.";
    return {
      ok: true,
      mode: "multilingual-fallback",
      provider: "rule-structured-engine",
      data: {
        intent: "greeting",
        language: lang,
        understood_message: "User greeted the assistant",
        symptoms: [],
        associated_symptoms: [],
        denied_symptoms: [],
        medical_history: [],
        current_medications: [],
        demographics: Demographics,
        topic_changed: false,
        urgency: "self_care",
        red_flags: [],
        follow_up_question: resp,
        response: resp,
        specialist_recommendation: null,
        ready_for_ml: false,
      },
    };
  }

  // 3. Irrelevant / Off-Topic questions
  if (!hasNewSymptomTerms && !hasContextualFollowUp && IRRELEVANT_KEYWORDS.some((kw) => norm.includes(kw))) {
    const resp =
      lang === "hinglish" || lang === "hindi"
        ? "Main sirf medical symptom assessment aur health guidance mein madad kar sakta hoon (weather ya general chat ke liye nahi). Agar aapko koi tabiyat ya symptom ki dikkat hai toh zarur batayein."
        : "I can only assist with health and symptom triage questions rather than general topics like weather or news. If you are experiencing any symptoms or health concerns, feel free to describe them.";
    return {
      ok: true,
      mode: "multilingual-fallback",
      provider: "rule-structured-engine",
      data: {
        intent: "irrelevant",
        language: lang,
        understood_message: "Off-topic / non-medical query",
        symptoms: [],
        associated_symptoms: [],
        denied_symptoms: [],
        medical_history: [],
        current_medications: [],
        demographics: Demographics,
        topic_changed: true,
        urgency: "self_care",
        red_flags: [],
        follow_up_question: null,
        response: resp,
        specialist_recommendation: null,
        ready_for_ml: false,
      },
    };
  }

  // 4. Medicine / Report / General Health Questions without new symptom reporting
  if (!hasNewSymptomTerms && !hasContextualFollowUp) {
    if (medsEx.length > 0 || MEDICINE_KEYWORDS.some((kw) => norm.includes(kw))) {
      const resp =
        lang === "hinglish" || lang === "hindi"
          ? "Bina doctor ki salah ke dawai ki exact dose lena safe nahi hota. Batayein aapko kaunse symptoms hain taaki main sahi specialist suggest karne mein madad kar sakun?"
          : "I cannot prescribe medications or dosages without a clinician's evaluation. If you share the symptoms you are managing, I can help assess urgency and suggest a specialist.";
      return {
        ok: true,
        mode: "multilingual-fallback",
        provider: "rule-structured-engine",
        data: {
          intent: "medicine_question",
          language: lang,
          understood_message: "User asked a medication-related question",
          symptoms: [],
          associated_symptoms: [],
          denied_symptoms: [],
          medical_history: condEx.present,
          current_medications: medsEx,
          demographics: Demographics,
          topic_changed: false,
          urgency: "routine",
          red_flags: [],
          follow_up_question: null,
          response: resp,
          specialist_recommendation: null,
          ready_for_ml: false,
        },
      };
    }

    if (REPORT_KEYWORDS.some((kw) => norm.includes(kw))) {
      const resp =
        lang === "hinglish" || lang === "hindi"
          ? "Lab reports (CBC, LFT, KFT, Thyroid, Sugar) scan aur verify karne ke liye aap sidebar ke Medical Reports (OCR) section ka use kar sakte hain. Agar koi symptom bhi hai toh yahan batayein."
          : "You can upload and analyze PDF or image lab reports in the Medical Reports (OCR) section. You can also describe any current symptoms here for triage.";
      return {
        ok: true,
        mode: "multilingual-fallback",
        provider: "rule-structured-engine",
        data: {
          intent: "medical_report_question",
          language: lang,
          understood_message: "User asked about a medical/lab report",
          symptoms: [],
          associated_symptoms: [],
          denied_symptoms: [],
          medical_history: condEx.present,
          current_medications: medsEx,
          demographics: Demographics,
          topic_changed: false,
          urgency: "routine",
          red_flags: [],
          follow_up_question: null,
          response: resp,
          specialist_recommendation: null,
          ready_for_ml: false,
        },
      };
    }

    if (GENERAL_HEALTH_KEYWORDS.some((kw) => norm.includes(kw))) {
      const resp =
        lang === "hinglish" || lang === "hindi"
          ? "Acchi hydration, balanced diet aur 7-8 ghante ki neend general health ke liye helpful hoti hai. Agar aapko koi specific symptom feel ho raha hai toh please batayein."
          : "General habits like adequate hydration, balanced nutrition, and 7-8 hours of sleep support overall wellness. Please share if you have any active symptoms you'd like triaged.";
      return {
        ok: true,
        mode: "multilingual-fallback",
        provider: "rule-structured-engine",
        data: {
          intent: "general_health_question",
          language: lang,
          understood_message: "General health inquiry",
          symptoms: [],
          associated_symptoms: [],
          denied_symptoms: [],
          medical_history: [],
          current_medications: [],
          demographics: Demographics,
          topic_changed: false,
          urgency: "self_care",
          red_flags: [],
          follow_up_question: null,
          response: resp,
          specialist_recommendation: null,
          ready_for_ml: false,
        },
      };
    }
  }

  // 5. Symptom Reporting & Context-Aware Continuation
  const durationStr = dur && !dur.error ? dur.text : null;
  const severityStr = sev && !sev.error && typeof sev.value === "number" ? `${sev.value}/10` : null;
  const statusStr = improving ? "improving" : worsening ? "worsening" : null;

  const extractedList = symEx.present.map((key) => ({
    name: symptomDisplay(key),
    canonicalKey: key,
    location: loc,
    duration: durationStr,
    severity: severityStr,
    frequency: freq,
    status: statusStr,
  }));

  // Contextual reply with or without an accompanying new symptom -> attach modifiers to primary symptom!
  const hasPrimaryInExtracted =
    priorSymptoms.length > 0 &&
    extractedList.some(
      (s) =>
        (s.canonicalKey && s.canonicalKey === priorSymptoms[0].canonicalKey) ||
        s.name.toLowerCase() === String(priorSymptoms[0].name || "").toLowerCase()
    );

  if (priorSymptoms.length > 0 && !hasPrimaryInExtracted && (loc || freq || durationStr || severityStr || statusStr)) {
    const primary = priorSymptoms[0];
    // Strip contextual modifiers meant for prior primary symptom from newly added associated symptoms
    for (const item of extractedList) {
      item.location = null;
      item.frequency = null;
      item.status = null;
    }
    extractedList.unshift({
      name: primary.name,
      canonicalKey: primary.canonicalKey || null,
      location: loc || null,
      duration: durationStr || null,
      severity: severityStr || null,
      frequency: freq || null,
      status: statusStr || null,
    });
  }

  if (extractedList.length === 0 && priorSymptoms.length === 0) {
    const resp =
      lang === "hinglish" || lang === "hindi"
        ? "Mujhe abhi specific health symptom samajh nahi aaya. Aap simple shabdon mein bata sakte hain—jaise 'kal se sar dard hai' ya 'pet mein dard ho raha hai'."
        : "I couldn't spot a specific symptom yet. Tell me naturally what you are feeling—for example, 'headache since yesterday' or 'stomach pain and weakness'.";
    return {
      ok: true,
      mode: "multilingual-fallback",
      provider: "rule-structured-engine",
      data: {
        intent: "general_health_question",
        language: lang,
        understood_message: "Clarification requested for unparsed input",
        symptoms: [],
        associated_symptoms: [],
        denied_symptoms: [],
        medical_history: condEx.present,
        current_medications: medsEx,
        demographics: Demographics,
        topic_changed: false,
        urgency: "routine",
        red_flags: [],
        follow_up_question: resp,
        response: resp,
        specialist_recommendation: null,
        ready_for_ml: false,
      },
    };
  }

  // Preview merged primary symptom state to decide the best next single follow-up question
  const mergedPrimary = {
    ...(priorSymptoms[0] || {}),
    ...(extractedList[0] || {}),
    location: extractedList[0]?.location || priorSymptoms[0]?.location || null,
    duration: extractedList[0]?.duration || priorSymptoms[0]?.duration || null,
    severity: extractedList[0]?.severity || priorSymptoms[0]?.severity || null,
    frequency: extractedList[0]?.frequency || priorSymptoms[0]?.frequency || null,
    status: extractedList[0]?.status || priorSymptoms[0]?.status || null,
  };

  const allAssociatedNames = Array.from(
    new Set([
      ...(memory.associatedSymptoms || []),
      ...extractedList.slice(1).map((s) => s.name),
    ])
  );
  const allCanonical = new Set([
    ...priorSymptoms.map((s) => s.canonicalKey).filter(Boolean),
    ...symEx.present,
  ]);

  // Urgent clinical red-flag combination check: right-sided continuous abdominal pain + vomiting
  const isAbdominal =
    allCanonical.has("sharp_abdominal_pain") ||
    allCanonical.has("upper_abdominal_pain") ||
    allCanonical.has("lower_abdominal_pain") ||
    allCanonical.has("side_pain") ||
    (mergedPrimary.name || "").includes("abdominal");
  const isRightSide = (mergedPrimary.location || "").toLowerCase().includes("right");
  const isContinuous = (mergedPrimary.frequency || "").toLowerCase().includes("continuous");
  const hasVomiting = allCanonical.has("vomiting") || allAssociatedNames.some((n) => n.includes("vomit"));

  if (isAbdominal && isRightSide && isContinuous && hasVomiting) {
    const resp =
      lang === "hinglish" || lang === "hindi"
        ? "Continuous right-side abdominal pain ke saath vomiting ko urgently medical evaluation ki zarurat ho sakti hai. Please delay na karein aur abhi doctor ya emergency department se contact karein."
        : "Continuous right-sided abdominal pain accompanied by vomiting requires prompt medical evaluation. Please do not delay and consult a doctor or visit an urgent care / emergency department today.";
    return {
      ok: true,
      mode: "multilingual-fallback",
      provider: "rule-structured-engine",
      data: {
        intent: "symptom_reporting",
        language: lang,
        understood_message: "Continuous right-sided abdominal pain with vomiting",
        symptoms: extractedList,
        associated_symptoms: extractedList.slice(1).map((s) => s.name),
        denied_symptoms: symEx.denied,
        medical_history: condEx.present,
        current_medications: medsEx,
        demographics: Demographics,
        topic_changed: false,
        urgency: "urgent",
        red_flags: ["continuous right-sided abdominal pain with vomiting"],
        follow_up_question: null,
        response: resp,
        specialist_recommendation: "Gastroenterologist",
        ready_for_ml: true,
      },
    };
  }

  // Decide ONE missing follow-up question without repeating already-asked topics
  const primaryLabel = mergedPrimary.name || "your symptoms";
  let followUp = null;
  let ack = "";

  if (improving && priorSymptoms.length > 0 && symEx.present.length === 0) {
    ack =
      lang === "hinglish" || lang === "hindi"
        ? `Accha laga sunkar ki aapka ${primaryLabel} ab pehle se thoda better hai.`
        : `Glad to hear your ${primaryLabel} is feeling a bit better.`;
  } else if (mergedPrimary.location && !priorSymptoms[0]?.location) {
    ack =
      lang === "hinglish" || lang === "hindi"
        ? `Samajh gaya, ${mergedPrimary.location} mein dikkat hai.`
        : `Understood, located in the ${mergedPrimary.location}.`;
  } else if (mergedPrimary.duration && !priorSymptoms[0]?.duration) {
    ack =
      lang === "hinglish" || lang === "hindi"
        ? `Samajh gaya, aapko ${mergedPrimary.duration} se ${primaryLabel} hai.`
        : `Understood, you have had ${primaryLabel} for ${mergedPrimary.duration}.`;
  } else {
    ack =
      lang === "hinglish" || lang === "hindi"
        ? `Samajh gaya, aapko ${primaryLabel} ki dikkat hai.`
        : `I understand you are experiencing ${primaryLabel}.`;
  }

  if (isAbdominal && !mergedPrimary.location && !priorAsked.has("location")) {
    followUp =
      lang === "hinglish" || lang === "hindi"
        ? "Kya dard pet ke upper part mein hai, lower part mein hai, right/left side mein hai, ya poore pet mein?"
        : "Is the abdominal pain mainly in the upper part, lower part, right/left side, or all over?";
  } else if (isAbdominal && !mergedPrimary.frequency && !priorAsked.has("frequency")) {
    followUp =
      lang === "hinglish" || lang === "hindi"
        ? "Kya yeh dard lagatar (continuous) ho raha hai ya kabhi-kabhi hota hai?"
        : "Is the pain continuous or does it come and go?";
  } else if (!mergedPrimary.duration && !priorAsked.has("duration")) {
    followUp =
      lang === "hinglish" || lang === "hindi"
        ? `Yeh ${primaryLabel} kab se ho raha hai (jaise aaj se, kal se, ya kuch din)?`
        : `How long have you been experiencing this ${primaryLabel}?`;
  } else if (!mergedPrimary.severity && !priorAsked.has("severity")) {
    followUp =
      lang === "hinglish" || lang === "hindi"
        ? "1 se 10 ke scale par yeh kitna tez (severe) lag raha hai?"
        : "On a scale of 1 to 10, how severe does it feel right now?";
  } else if (!priorAsked.has("associated_symptoms") && allCanonical.size < 2) {
    followUp =
      lang === "hinglish" || lang === "hindi"
        ? "Kya iske saath aapko bukhar, ulti/matli, ya chakkar jaisa koi aur symptom bhi hai?"
        : "Are you having any associated symptoms such as fever, nausea/vomiting, or dizziness?";
  }

  const enoughContext =
    Boolean(mergedPrimary.duration) &&
    (Boolean(mergedPrimary.severity) || allCanonical.size >= 2 || priorSymptoms.length >= 2);
  const readyForMl = Boolean(!followUp || enoughContext);

  const responseText = followUp
    ? `${ack} ${followUp}`.trim()
    : `${ack} ${
        lang === "hinglish" || lang === "hindi"
          ? "Dhanyavaad, maine aapke symptoms note kar liye hain."
          : "Thank you, I have recorded your symptom details."
      }`;

  return {
    ok: true,
    mode: "multilingual-fallback",
    provider: "rule-structured-engine",
    data: {
      intent: "symptom_reporting",
      language: lang,
      understood_message: `Patient reported ${primaryLabel}`,
      symptoms: extractedList,
      associated_symptoms: extractedList.slice(1).map((s) => s.name),
      denied_symptoms: symEx.denied,
      medical_history: condEx.present,
      current_medications: medsEx,
      demographics: Demographics,
      topic_changed: false,
      urgency: hasVomiting && isContinuous ? "urgent" : "routine",
      red_flags: [],
      follow_up_question: followUp,
      response: responseText,
      specialist_recommendation: null,
      ready_for_ml: readyForMl,
    },
  };
}
