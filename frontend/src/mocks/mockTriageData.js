/**
 * PHASE 1 FRONTEND MOCK DATA — Multi-Turn Triage, Safety Engine & OCR Previews
 * Replaced by Gemini Multi-Turn Engine (Phase 3), Safety Engine (Phase 4),
 * ML Service (Phase 5), Triage Decision Engine (Phase 6) & EasyOCR (Phase 9).
 */
export const IS_MOCK_DATA = true;

export const MOCK_TRIAGE_SESSIONS = [
  {
    id: "tri-101",
    date: "2026-11-19 10:25",
    patientName: "Aarav Sharma",
    patientAge: 29,
    language: "English / Hinglish",
    chiefComplaint: "Persistent dry cough and mild chest tightness for 4 days",
    duration: "4 days",
    severity: "6 / 10 (Moderate)",
    urgency: "URGENT",
    recommendedSpecialization: "Pulmonologist",
    alternativeSpecialization: "General Physician",
    uncertaintyNote: "Moderate overlap between reactive airway flare and lower respiratory infection; in-person auscultation recommended.",
    redFlagsDetected: [],
    safetyEngineStatus: "PASS — No immediate emergency red-flag rules triggered (v1.0-preview)",
    extractedSymptoms: [
      "dry_cough",
      "mild_chest_tightness",
      "wheezing_at_night",
      "low_grade_fever",
    ],
    medicalHistory: ["Mild Asthma (childhood inhaler use)"],
    currentMedications: ["Salbutamol inhaler (as needed)"],
    possibleConditions: [
      { name: "Asthma Exacerbation", modelNote: "Prototype score — not a clinical diagnosis", relevance: "High" },
      { name: "Acute Bronchitis", modelNote: "Prototype score — not a clinical diagnosis", relevance: "Moderate" },
      { name: "Upper Respiratory Tract Infection", modelNote: "Prototype score — not a clinical diagnosis", relevance: "Low" },
    ],
    unansweredQuestions: [
      "Recent peak expiratory flow reading?",
      "Any known exposure to sick contacts or new dust/pollen triggers?",
    ],
    specialistReason: "Nocturnal wheezing and chest tightness with an asthma history align strongly with Pulmonology evaluation.",
    aiSummaryVerifiedByDoctor: false,
  },
  {
    id: "tri-102",
    date: "2026-11-12 18:10",
    patientName: "Aarav Sharma",
    patientAge: 29,
    language: "English",
    chiefComplaint: "Throbbing headache on right side with light sensitivity",
    duration: "18 hours",
    severity: "5 / 10",
    urgency: "ROUTINE",
    recommendedSpecialization: "Neurologist",
    alternativeSpecialization: "General Physician",
    uncertaintyNote: "Symptoms suggest episodic migraine pattern; red-flag thunderclap or neurological deficits were absent.",
    redFlagsDetected: [],
    safetyEngineStatus: "PASS — No stroke or acute intracranial red flags detected",
    extractedSymptoms: ["unilateral_headache", "photophobia", "mild_nausea"],
    medicalHistory: ["Mild Asthma"],
    currentMedications: ["Paracetamol 500mg (1 dose)"],
    possibleConditions: [
      { name: "Migraine Without Aura", modelNote: "Prototype score — not a clinical diagnosis", relevance: "High" },
      { name: "Tension Headache", modelNote: "Prototype score — not a clinical diagnosis", relevance: "Moderate" },
    ],
    unansweredQuestions: ["Sleep duration over the past 72 hours?"],
    specialistReason: "Recurrent unilateral headache with photophobia warrants routine Neurologist or General Physician workup.",
    aiSummaryVerifiedByDoctor: true,
  },
  {
    id: "tri-103",
    date: "2026-10-28 09:05",
    patientName: "Aarav Sharma",
    patientAge: 29,
    language: "Hinglish",
    chiefComplaint: "Halka gala kharab aur thakan (mild sore throat & fatigue)",
    duration: "2 days",
    severity: "2 / 10",
    urgency: "SELF_CARE",
    recommendedSpecialization: "General Physician",
    alternativeSpecialization: "ENT Specialist",
    uncertaintyNote: "Self-limiting viral symptoms suspected; escalate if high fever or swallowing difficulty appears.",
    redFlagsDetected: [],
    safetyEngineStatus: "PASS — Low risk self-care guidance",
    extractedSymptoms: ["sore_throat", "fatigue"],
    medicalHistory: ["Mild Asthma"],
    currentMedications: [],
    possibleConditions: [
      { name: "Viral Pharyngitis", modelNote: "Prototype score — not a clinical diagnosis", relevance: "High" },
    ],
    unansweredQuestions: ["Any ear pain or swollen neck lymph nodes?"],
    specialistReason: "General Physician follow-up only if symptoms persist beyond 5 days.",
    aiSummaryVerifiedByDoctor: true,
  },
];

export const MOCK_MEDICAL_REPORTS = [
  {
    id: "rep-01",
    fileName: "CBC_Blood_Panel_Nov2026.pdf",
    uploadedAt: "2026-11-18",
    fileSize: "420 KB",
    status: "VERIFIED_BY_PATIENT",
    ocrText:
      "Complete Blood Count (Demo OCR Extract)\nHemoglobin: 14.2 g/dL (Ref: 13.5-17.5)\nWBC Count: 8,400 /uL (Ref: 4,500-11,000)\nPlatelets: 245,000 /uL (Ref: 150,000-450,000)",
    structuredFields: { Hemoglobin: "14.2 g/dL", WBC: "8,400 /uL", Platelets: "245,000 /uL" },
  },
  {
    id: "rep-02",
    fileName: "Spirometry_Summary_Oct2026.png",
    uploadedAt: "2026-10-14",
    fileSize: "1.1 MB",
    status: "PENDING_VERIFICATION",
    ocrText:
      "Spirometry Report (Unverified Demo OCR)\nFEV1: 82% predicted\nFVC: 91% predicted\nFEV1/FVC Ratio: 0.74 — Mild reversible airway obstruction noted.",
    structuredFields: { FEV1: "82% predicted", FVC: "91% predicted", Ratio: "0.74" },
  },
];
