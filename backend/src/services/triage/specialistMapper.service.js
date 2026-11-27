/**
 * Configurable 12-Specialization Mapping Service (Phase 7).
 *
 * Maps ML predicted conditions & symptom clusters to the 12 platform specializations,
 * falling back to organ-system symptom clusters when ML uncertainty splits across related
 * conditions, and defaulting to "General Physician" only for truly undifferentiated inputs.
 * Disclaimer: Research prototype mapping — not clinically validated.
 */

export const SPECIALIZATION_CATALOG = [
  { name: "General Physician", slug: "general-physician", symptomHint: "Fever, fatigue, general viral illness, safe fallback referral" },
  { name: "Cardiologist", slug: "cardiologist", symptomHint: "Chest pain, palpitations, hypertension, angina" },
  { name: "Pulmonologist", slug: "pulmonologist", symptomHint: "Shortness of breath, wheezing, chronic cough, asthma, pneumonia" },
  { name: "Neurologist", slug: "neurologist", symptomHint: "Headache, dizziness, numbness/tingling, weakness, seizure history" },
  { name: "Dermatologist", slug: "dermatologist", symptomHint: "Skin rash, itching, eczema, psoriasis, fungal/skin infections" },
  { name: "Gastroenterologist", slug: "gastroenterologist", symptomHint: "Abdominal pain, vomiting, diarrhea, heartburn, gastritis" },
  { name: "Orthopedist", slug: "orthopedist", symptomHint: "Joint pain, back pain, neck pain, sprains, sciatica" },
  { name: "ENT Specialist", slug: "ent-specialist", symptomHint: "Sore throat, sinusitis, ear pain, nasal congestion" },
  { name: "Ophthalmologist", slug: "ophthalmologist", symptomHint: "Eye redness, eye pain, blurred vision, itchy eyelids" },
  { name: "Psychiatrist", slug: "psychiatrist", symptomHint: "Anxiety, depression, panic attacks, insomnia" },
  { name: "Gynecologist", slug: "gynecologist", symptomHint: "Pelvic pain, menstrual disorders, vaginal discharge, pregnancy symptoms" },
  { name: "Pediatrician", slug: "pediatrician", symptomHint: "Childhood fever, croup, bronchiolitis, pediatric care" },
];

const SYMPTOM_FALLBACK_RULES = [
  {
    specialization: "Pulmonologist",
    symptoms: ["shortness_of_breath", "wheezing", "cough", "dry_cough", "coughing_up_sputum", "chest_tightness"],
    strongSymptoms: ["shortness_of_breath", "wheezing", "coughing_up_sputum"],
  },
  {
    specialization: "Dermatologist",
    symptoms: ["skin_rash", "itching_of_skin", "itching", "skin_lesion", "acne_or_pimples"],
    strongSymptoms: ["skin_rash", "itching_of_skin", "skin_lesion"],
  },
  {
    specialization: "Cardiologist",
    symptoms: ["sharp_chest_pain", "chest_tightness", "palpitations", "irregular_heartbeat"],
    strongSymptoms: ["sharp_chest_pain", "palpitations"],
  },
  {
    specialization: "Neurologist",
    symptoms: ["headache", "dizziness", "paresthesia", "loss_of_sensation", "migraine", "nausea"],
    strongSymptoms: ["paresthesia", "loss_of_sensation", "migraine"],
  },
  {
    specialization: "Gastroenterologist",
    symptoms: [
      "sharp_abdominal_pain",
      "upper_abdominal_pain",
      "lower_abdominal_pain",
      "burning_abdominal_pain",
      "heartburn",
      "constipation",
      "vomiting",
      "diarrhea",
      "nausea",
      "stomach_bloating",
    ],
    strongSymptoms: ["heartburn", "burning_abdominal_pain", "sharp_abdominal_pain"],
  },
  {
    specialization: "Orthopedist",
    symptoms: ["joint_pain", "back_pain", "low_back_pain", "lower_back_pain", "neck_pain", "knee_pain", "muscle_pain"],
    strongSymptoms: ["low_back_pain", "lower_back_pain", "joint_pain"],
  },
  {
    specialization: "ENT Specialist",
    symptoms: ["ear_pain", "sore_throat", "nasal_congestion", "hoarse_voice", "sinus_pain"],
    strongSymptoms: ["ear_pain", "hoarse_voice"],
  },
  {
    specialization: "Ophthalmologist",
    symptoms: ["eye_redness", "pain_in_eye", "itchiness_of_eye", "diminished_vision", "blurred_vision"],
    strongSymptoms: ["eye_redness", "pain_in_eye", "diminished_vision", "blurred_vision"],
  },
  {
    specialization: "Psychiatrist",
    symptoms: ["anxiety_and_nervousness", "depression", "insomnia", "panic_attack"],
    strongSymptoms: ["anxiety_and_nervousness", "depression", "panic_attack"],
  },
  {
    specialization: "Gynecologist",
    symptoms: ["pelvic_pain", "vaginal_discharge", "irregular_menstruation"],
    strongSymptoms: ["pelvic_pain", "vaginal_discharge"],
  },
];

export function findOrganSystemSpecialist(symptoms = []) {
  if (!Array.isArray(symptoms) || symptoms.length === 0) return null;
  const symSet = new Set(symptoms.map((s) => String(s || "").trim().toLowerCase()));

  // Respiratory + chest_tightness without cardiac palpitations/sharp pain prioritizes Pulmonologist
  const hasResp = symSet.has("cough") || symSet.has("dry_cough") || symSet.has("shortness_of_breath") || symSet.has("wheezing");
  const hasCardiacLead = symSet.has("sharp_chest_pain") || symSet.has("palpitations") || symSet.has("irregular_heartbeat");

  let best = null;
  let bestScore = 0;

  for (const rule of SYMPTOM_FALLBACK_RULES) {
    const hits = rule.symptoms.filter((s) => symSet.has(s));
    const strongHits = rule.strongSymptoms.filter((s) => symSet.has(s));
    if (hits.length < 2 && strongHits.length < 1) continue;

    let score = hits.length * 10 + strongHits.length * 6;
    if (rule.specialization === "Pulmonologist" && hasResp && !hasCardiacLead) {
      score += 5;
    }
    if (score > bestScore) {
      bestScore = score;
      best = { specialization: rule.specialization, hits };
    }
  }

  return best;
}

export function recommendSpecialist({ symptoms = [], mlResult = null, emergencyTriggered = false }) {
  if (emergencyTriggered) {
    const hasChest = symptoms.includes("sharp_chest_pain") || symptoms.includes("chest_tightness");
    const hasNeuro = symptoms.includes("paresthesia") || symptoms.includes("dizziness");
    const hasBreath = symptoms.includes("shortness_of_breath");
    const followUp = hasChest ? "Cardiologist" : hasNeuro ? "Neurologist" : hasBreath ? "Pulmonologist" : "General Physician";
    return {
      recommendedSpecialization: followUp,
      alternativeSpecialization: "General Physician",
      reason: "Emergency red-flag rules triggered: seek immediate emergency department care first; follow up with specialist care.",
      uncertainty: "Emergency symptoms require immediate in-person resuscitation/ED evaluation rather than outpatient triage.",
    };
  }

  const organMatch = findOrganSystemSpecialist(symptoms);

  if (mlResult?.available && Array.isArray(mlResult.predictions) && mlResult.predictions.length > 0) {
    const top = mlResult.predictions[0];
    const insufficient = Boolean(mlResult.insufficient_information) || Boolean(mlResult.ood_detected);
    if (insufficient) {
      const hasZeroMatches =
        Boolean(mlResult.ood_detected) &&
        Array.isArray(mlResult.matched_symptoms) &&
        mlResult.matched_symptoms.length === 0;

      if (!hasZeroMatches && organMatch) {
        return {
          recommendedSpecialization: organMatch.specialization,
          alternativeSpecialization: "General Physician",
          reason: `Symptom-cluster clinical alignment (${organMatch.hits.map((h) => h.replaceAll("_", " ")).join(", ")}) alongside calibrated ML top pattern (${top.condition}) -> ${organMatch.specialization}.`,
          uncertainty: `Differential certainty distributed across related conditions (entropy=${mlResult.prediction_entropy_bits ?? "N/A"} bits); General Physician listed as alternative.`,
        };
      }

      return {
        recommendedSpecialization: "General Physician",
        alternativeSpecialization: top.recommended_specialization || "General Physician",
        reason:
          mlResult.insufficient_information_reason ||
          "Symptom overlap or low confidence detected; General Physician recommended as a safe initial triage fallback.",
        uncertainty: `Entropy=${mlResult.prediction_entropy_bits ?? "N/A"} bits; ${mlResult.ood_reasons?.join(" ") || "Limited symptom specificity."}`,
      };
    }

    return {
      recommendedSpecialization: mlResult.recommended_specialization || top.recommended_specialization || "General Physician",
      alternativeSpecialization: mlResult.alternative_specialization || "General Physician",
      reason: `ML model (${mlResult.model_name}) matched symptoms to ${top.condition} (${(top.score * 100).toFixed(1)}% pattern score) -> ${top.recommended_specialization}.`,
      uncertainty:
        mlResult.uncertainty?.confidence_tier === "HIGH"
          ? `High model confidence (entropy=${mlResult.prediction_entropy_bits} bits); confirm with clinical examination.`
          : `Moderate/low differential certainty (entropy=${mlResult.prediction_entropy_bits} bits); consider ${mlResult.alternative_specialization || "General Physician"} if needed.`,
    };
  }

  // Fallback when ML service is offline: organ-system cluster mapping (never pretends ML ran)
  if (organMatch) {
    return {
      recommendedSpecialization: organMatch.specialization,
      alternativeSpecialization: "General Physician",
      reason: `Symptom-cluster rule match (${organMatch.hits.map((h) => h.replaceAll("_", " ")).join(", ")}) while ML service was unavailable.`,
      uncertainty: "ML inference unavailable; rule-based specialist fallback applied.",
    };
  }

  return {
    recommendedSpecialization: "General Physician",
    alternativeSpecialization: "General Physician",
    reason: "General Physician recommended as safe initial evaluation for undifferentiated symptoms.",
    uncertainty: "Symptoms are non-specific across multiple organ systems.",
  };
}
