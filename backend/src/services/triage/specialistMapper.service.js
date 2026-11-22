/**
 * Configurable 12-Specialization Mapping Service (Phase 7).
 *
 * Maps ML predicted conditions & symptom clusters to the 12 platform specializations,
 * always falling back to "General Physician" when uncertainty or insufficiency is detected.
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
  { specialization: "Cardiologist", symptoms: ["sharp_chest_pain", "chest_tightness", "palpitations"] },
  { specialization: "Pulmonologist", symptoms: ["shortness_of_breath", "wheezing", "coughing_up_sputum"] },
  { specialization: "Neurologist", symptoms: ["headache", "dizziness", "paresthesia"] },
  { specialization: "Dermatologist", symptoms: ["skin_rash", "itching_of_skin"] },
  { specialization: "Gastroenterologist", symptoms: ["sharp_abdominal_pain", "burning_abdominal_pain", "vomiting", "diarrhea", "nausea"] },
  { specialization: "Orthopedist", symptoms: ["joint_pain", "back_pain", "neck_pain", "muscle_pain"] },
  { specialization: "ENT Specialist", symptoms: ["ear_pain", "sore_throat", "nasal_congestion"] },
  { specialization: "Ophthalmologist", symptoms: ["eye_redness", "pain_in_eye", "itchiness_of_eye", "diminished_vision"] },
  { specialization: "Psychiatrist", symptoms: ["anxiety_and_nervousness", "depression", "insomnia"] },
  { specialization: "Gynecologist", symptoms: ["pelvic_pain", "vaginal_discharge"] },
];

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

  if (mlResult?.available && Array.isArray(mlResult.predictions) && mlResult.predictions.length > 0) {
    const top = mlResult.predictions[0];
    const insufficient = Boolean(mlResult.insufficient_information) || Boolean(mlResult.ood_detected);
    if (insufficient) {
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

  // Fallback when ML service is offline: rule-based symptom cluster mapping (never pretends ML ran)
  for (const rule of SYMPTOM_FALLBACK_RULES) {
    const hits = rule.symptoms.filter((s) => symptoms.includes(s));
    if (hits.length >= 2) {
      return {
        recommendedSpecialization: rule.specialization,
        alternativeSpecialization: "General Physician",
        reason: `Symptom-cluster rule match (${hits.map((h) => h.replaceAll("_", " ")).join(", ")}) while ML service was unavailable.`,
        uncertainty: "ML inference unavailable; rule-based specialist fallback applied.",
      };
    }
  }

  return {
    recommendedSpecialization: "General Physician",
    alternativeSpecialization: "General Physician",
    reason: "General Physician recommended as safe initial evaluation for undifferentiated symptoms.",
    uncertainty: "Symptoms are non-specific across multiple organ systems.",
  };
}
