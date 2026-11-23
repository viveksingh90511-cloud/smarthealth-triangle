/**
 * Comprehensive Idempotent Development Seed Script.
 * Seeds 12 Specializations, verified demo Patient/Doctor/Admin accounts, DoctorProfiles,
 * DoctorAvailability schedules, a completed TriageSession + TriageResult, sample Appointments,
 * a ConsultationNote, and a MedicalDocument in MongoDB.
 *
 * Run with: cd backend && npm run seed
 */
import bcrypt from "bcryptjs";
import { connectDatabase, disconnectDatabase } from "../config/db.js";
import { env } from "../config/env.js";
import { APPOINTMENT_STATUS, Appointment } from "../models/Appointment.model.js";
import { ConsultationNote } from "../models/ConsultationNote.model.js";
import { ConversationMessage } from "../models/ConversationMessage.model.js";
import { DoctorAvailability } from "../models/DoctorAvailability.model.js";
import { DOCTOR_VERIFICATION_STATUS, DoctorProfile } from "../models/DoctorProfile.model.js";
import { DOCUMENT_VERIFICATION_STATUS, MedicalDocument } from "../models/MedicalDocument.model.js";
import { PatientProfile } from "../models/PatientProfile.model.js";
import { Specialization } from "../models/Specialization.model.js";
import { TriageResult, URGENCY_LEVELS } from "../models/TriageResult.model.js";
import { SESSION_STATUS, TRIAGE_STAGES, TriageSession } from "../models/TriageSession.model.js";
import { ACCOUNT_STATUS, USER_ROLES, User } from "../models/User.model.js";
import { buildDefaultWeeklySchedule } from "../controllers/doctors.controller.js";
import { SPECIALIZATION_CATALOG } from "../services/triage/specialistMapper.service.js";

const DEMO_USERS = [
  {
    name: "Aarav Sharma (Demo Patient)",
    email: "patient.demo@gmail.com",
    phone: "+919876500001",
    password: "Patient@123",
    role: USER_ROLES.PATIENT,
    profile: {
      age: 29,
      gender: "Male",
      bloodGroup: "O+",
      city: "Bengaluru",
      preferredLanguage: "hi-en",
      allergies: ["Penicillin"],
      chronicConditions: ["Mild Asthma"],
      emergencyContact: { name: "Neha Sharma", relation: "Sister", phone: "+919876500011" },
    },
  },
  {
    name: "Priya Nair",
    email: "priya.nair@gmail.com",
    phone: "+919876500004",
    password: "Patient@123",
    role: USER_ROLES.PATIENT,
    profile: { age: 46, gender: "Female", bloodGroup: "A+", city: "Kochi", preferredLanguage: "en" },
  },
  {
    name: "Dr. Meera Iyer (Demo Doctor)",
    email: "doctor.demo@gmail.com",
    phone: "+919876500002",
    password: "Doctor@123",
    role: USER_ROLES.DOCTOR,
    doctor: {
      specialization: "Cardiologist",
      qualification: "MBBS, MD, DM (Cardiology)",
      registrationNumber: "MCI-48291-KA",
      experienceYears: 11,
      hospital: "Apex Heart & Multispecialty Clinic",
      city: "Bengaluru",
      consultationFee: 900,
      languages: ["English", "Hindi", "Kannada"],
      rating: 4.9,
      bio: "Specializes in preventive cardiology, non-invasive cardiac diagnostics, and acute chest-pain triage.",
      verificationStatus: DOCTOR_VERIFICATION_STATUS.VERIFIED,
    },
  },
  {
    name: "Dr. Arjun Kulkarni",
    email: "arjun.kulkarni@gmail.com",
    phone: "+919876500005",
    password: "Doctor@123",
    role: USER_ROLES.DOCTOR,
    doctor: {
      specialization: "Pulmonologist",
      qualification: "MBBS, MD (Pulmonary Medicine)",
      registrationNumber: "MCI-51904-KA",
      experienceYears: 9,
      hospital: "BreatheWell Respiratory Center",
      city: "Bengaluru",
      consultationFee: 750,
      languages: ["English", "Hindi", "Marathi"],
      rating: 4.8,
      bio: "Focused on asthma, COPD, post-viral cough evaluation, and pulmonary function interpretation.",
      verificationStatus: DOCTOR_VERIFICATION_STATUS.VERIFIED,
    },
  },
  {
    name: "Dr. Ananya Deshmukh",
    email: "ananya.deshmukh@gmail.com",
    phone: "+919876500006",
    password: "Doctor@123",
    role: USER_ROLES.DOCTOR,
    doctor: {
      specialization: "General Physician",
      qualification: "MBBS, MD (General Medicine)",
      registrationNumber: "MCI-61209-MH",
      experienceYears: 8,
      hospital: "CareFirst Family Health",
      city: "Pune",
      consultationFee: 500,
      languages: ["English", "Hindi"],
      rating: 4.7,
      bio: "Primary care clinician experienced in multi-symptom internal medicine triage and chronic disease care.",
      verificationStatus: DOCTOR_VERIFICATION_STATUS.VERIFIED,
    },
  },
  {
    name: "Dr. Vikramaditya Rao",
    email: "vikram.rao@gmail.com",
    phone: "+919876500007",
    password: "Doctor@123",
    role: USER_ROLES.DOCTOR,
    doctor: {
      specialization: "Neurologist",
      qualification: "MBBS, MD, DM (Neurology)",
      registrationNumber: "MCI-39021-TS",
      experienceYears: 14,
      hospital: "NeuroCare Institute",
      city: "Hyderabad",
      consultationFee: 1000,
      languages: ["English", "Hindi", "Telugu"],
      rating: 4.9,
      bio: "Clinical neurologist focusing on migraine, vertigo, neuropathy, and stroke prevention.",
      verificationStatus: DOCTOR_VERIFICATION_STATUS.VERIFIED,
    },
  },
  {
    name: "Dr. Sana Khan",
    email: "sana.khan@gmail.com",
    phone: "+919876500008",
    password: "Doctor@123",
    role: USER_ROLES.DOCTOR,
    doctor: {
      specialization: "Dermatologist",
      qualification: "MBBS, MD (Dermatology)",
      registrationNumber: "MCI-77412-DL",
      experienceYears: 6,
      hospital: "ClearSkin Clinical Practice",
      city: "Delhi",
      consultationFee: 650,
      languages: ["English", "Hindi"],
      rating: 4.6,
      bio: "Awaiting admin credential verification — specializes in allergic dermatoses and infectious rashes.",
      verificationStatus: DOCTOR_VERIFICATION_STATUS.PENDING,
    },
  },
  {
    name: "Rohan Verma (Demo Admin)",
    email: "admin.demo@gmail.com",
    phone: "+919876500003",
    password: "Admin@123",
    role: USER_ROLES.ADMIN,
  },
];

    async function upsertUser(item) {
      const normalizedEmail = item.email.toLowerCase();
      let user = await User.findOne({ normalizedEmail });
      if (!user) {
        const passwordHash = await bcrypt.hash(item.password, env.bcryptSaltRounds);
          user = await User.create({
            name: item.name,
            email: item.email,
            normalizedEmail,
            phone: item.phone,
            normalizedPhone: item.phone,
            passwordHash,
            role: item.role,
            emailVerified: true,
            phoneVerified: true,
            accountStatus: ACCOUNT_STATUS.ACTIVE,
            termsAcceptedAt: new Date(),
          });
          console.log(`[seed] Created user: ${item.email} (${item.role})`);
        } else {
          console.log(`[seed] Existing user kept: ${item.email}`);
        }
  return user;
      }

      async function runSeed() {
        if (env.isProduction) {
          throw new Error("Refusing to run demo seed script in production.");
        }

        await connectDatabase();

        // 1. Seed 12 Specializations
        const specMap = new Map();
        for (const s of SPECIALIZATION_CATALOG) {
          const doc = await Specialization.findOneAndUpdate(
            { slug: s.slug },
            { $setOnInsert: { name: s.name, slug: s.slug, symptomHint: s.symptomHint, active: true } },
            { upsert: true, new: true }
          );
          specMap.set(s.name, doc);
        }
        console.log(`[seed] Verified ${specMap.size} medical specializations.`);

        // 2. Seed Users, PatientProfiles, DoctorProfiles & Weekly Availability
        const userByEmail = new Map();
        const docProfileByEmail = new Map();

        for (const item of DEMO_USERS) {
          const user = await upsertUser(item);
          userByEmail.set(item.email, user);

          if (item.role === USER_ROLES.PATIENT && item.profile) {
            await PatientProfile.findOneAndUpdate(
              { userId: user._id },
              { $setOnInsert: { userId: user._id, ...item.profile } },
              { upsert: true, new: true }
            );
          }

          if (item.role === USER_ROLES.DOCTOR && item.doctor) {
            const specDoc = specMap.get(item.doctor.specialization) || specMap.get("General Physician");
            const dProfile = await DoctorProfile.findOneAndUpdate(
              { userId: user._id },
              {
                $setOnInsert: {
                  userId: user._id,
                  specializationId: specDoc._id,
                  specializationName: specDoc.name,
                  qualification: item.doctor.qualification,
                  registrationNumber: item.doctor.registrationNumber,
                  experienceYears: item.doctor.experienceYears,
                  hospital: item.doctor.hospital,
                  city: item.doctor.city,
                  consultationFee: item.doctor.consultationFee,
                  languages: item.doctor.languages,
                  rating: item.doctor.rating,
                  bio: item.doctor.bio,
                  verificationStatus: item.doctor.verificationStatus,
                  verifiedAt: item.doctor.verificationStatus === DOCTOR_VERIFICATION_STATUS.VERIFIED ? new Date() : null,
                },
              },
              { upsert: true, new: true }
            );
            docProfileByEmail.set(item.email, dProfile);

            await DoctorAvailability.findOneAndUpdate(
              { doctorId: dProfile._id },
              {
                $setOnInsert: {
                  doctorId: dProfile._id,
                  weeklySchedule: buildDefaultWeeklySchedule(),
                  blockedDates: [],
                },
              },
              { upsert: true, new: true }
            );
          }
        }

        // 3. Seed Sample Completed Triage Session, Messages, Result, Appointments, Note & Report
        const demoPatient = userByEmail.get("patient.demo@gmail.com");
        const cardioDocProfile = docProfileByEmail.get("doctor.demo@gmail.com");
        const pulmoDocProfile = docProfileByEmail.get("arjun.kulkarni@gmail.com");

        const existingSession = await TriageSession.findOne({ patientId: demoPatient._id });
        if (!existingSession && cardioDocProfile && pulmoDocProfile) {
          const session = await TriageSession.create({
            patientId: demoPatient._id,
            status: SESSION_STATUS.COMPLETED,
            stage: TRIAGE_STAGES.COMPLETED,
            language: "hi-en",
            chiefComplaint: "Mujhe 4 din se dry cough aur raat mein wheezing aur chest tightness hai",
            turnCount: 6,
            currentQuestion: { id: "completed", text: "Pre-consultation summary ready.", expectedAnswerType: null },
            structuredState: {
              screening: { breathlessness: false, fainting: false, radiatingPain: false },
              duration: { value: 4, unit: "days", days: 4, text: "4 days" },
              severity: { value: 6, approximate: false },
              fever: false,
              otherSymptomsAnswered: true,
              awaitingOtherSymptomDetail: false,
              confirmedSymptoms: ["cough", "wheezing", "chest_tightness", "shortness_of_breath"],
              deniedSymptoms: ["fever"],
              medicalHistory: { conditions: ["asthma"], denied: [], noneReported: false },
              awaitingConditionDetail: false,
              currentMedications: ["salbutamol"],
              safetyStatus: "CLEAR",
              triggeredRedFlags: [],
            },
          });

          await ConversationMessage.insertMany([
            { sessionId: session._id, turnNumber: 1, sender: "ASSISTANT", text: "What is bothering you today?", stage: "INITIAL_COMPLAINT", kind: "QUESTION" },
            { sessionId: session._id, turnNumber: 2, sender: "PATIENT", text: session.chiefComplaint, stage: "INITIAL_COMPLAINT", kind: "INFO" },
            { sessionId: session._id, turnNumber: 3, sender: "ASSISTANT", text: "Are you experiencing severe shortness of breath at rest, fainting, or pain spreading to your arm or jaw?", stage: "EMERGENCY_SCREENING", kind: "QUESTION" },
            { sessionId: session._id, turnNumber: 4, sender: "PATIENT", text: "No, none of those.", stage: "EMERGENCY_SCREENING", kind: "INFO" },
          ]);

          const result = await TriageResult.create({
            sessionId: session._id,
            patientId: demoPatient._id,
            chiefComplaint: session.chiefComplaint,
            symptoms: ["cough", "wheezing", "chest_tightness", "shortness_of_breath"],
            deniedSymptoms: ["fever"],
            duration: "4 days",
            severity: "6 / 10",
            relevantHistory: ["asthma"],
            currentMedications: ["salbutamol"],
            possibleConditions: [
              { name: "asthma", score: 0.78, rank: 1, recommendedSpecialization: "Pulmonologist", modelNote: "Seeded sample ML output — not a clinical diagnosis", relevance: "High" },
              { name: "acute bronchitis", score: 0.16, rank: 2, recommendedSpecialization: "Pulmonologist", modelNote: "Seeded sample ML output — not a clinical diagnosis", relevance: "Low" },
            ],
            mlPredictions: {
              available: true,
              modelName: "BernoulliNB_alpha0.1",
              modelVersion: "2.1.0-bernoullinb_alpha0.1-60cls-179sym",
              predictions: [
                { condition: "asthma", score: 0.78, rank: 1, recommended_specialization: "Pulmonologist" },
                { condition: "acute bronchitis", score: 0.16, rank: 2, recommended_specialization: "Pulmonologist" },
              ],
              matchedSymptoms: ["cough", "wheezing", "chest_tightness", "shortness_of_breath"],
              unmatchedSymptoms: [],
              uncertainty: { entropy_bits: 0.89, normalized_entropy: 0.15, top1_top2_margin: 0.62, confidence_tier: "HIGH" },
              insufficientInformation: false,
              oodDetected: false,
            },
            llmAssessment: {
              provider: "rule-structured-engine",
              mode: "deterministic-fallback",
              configured: false,
              urgencySuggestion: URGENCY_LEVELS.URGENT,
              summary: "4-day dry cough with nocturnal wheezing and chest tightness in a patient with mild asthma.",
              explanation: "Escalated to URGENT due to asthma history and chest tightness.",
              unansweredQuestions: ["Recent peak expiratory flow reading?", "Any fever spike or sputum color change?"],
            },
            emergencyRules: { triggered: false, rules: [], actionGuidance: "No emergency red-flag rules triggered during intake." },
            finalUrgency: URGENCY_LEVELS.URGENT,
            recommendedSpecialization: "Pulmonologist",
            alternativeSpecialization: "General Physician",
            specialistReason: "Nocturnal wheezing and chest tightness with asthma history align with Pulmonologist evaluation.",
            explanation: "4-day dry cough with nocturnal wheezing and chest tightness in a patient with mild asthma.",
            uncertainty: "Educational research assessment; confirm with auscultation.",
            safetyDisclaimer: "Smart Health Triage is a B.Tech educational research prototype, NOT a clinical diagnosis.",
            aiSummary: { labelledAsAiGenerated: true, doctorVerified: false },
          });

          session.resultId = result._id;
          await session.save();

          // Create a future upcoming appointment on next weekday
          const futureDate = new Date(Date.now() + 2 * 86_400_000);
          if (futureDate.getDay() === 0) futureDate.setDate(futureDate.getDate() + 1);
          const futureIso = futureDate.toISOString().slice(0, 10);
          const slotStart = new Date(`${futureIso}T10:00:00`);
          const slotEnd = new Date(slotStart.getTime() + 30 * 60_000);

          const apt1 = await Appointment.create({
            patientId: demoPatient._id,
            doctorId: cardioDocProfile._id,
            doctorUserId: cardioDocProfile.userId,
            specializationName: cardioDocProfile.specializationName,
            date: futureIso,
            slot: "10:00 AM",
            slotStart,
            slotEnd,
            status: APPOINTMENT_STATUS.CONFIRMED,
            triageSessionId: session._id,
            triageResultId: result._id,
            urgency: URGENCY_LEVELS.URGENT,
            chiefComplaint: session.chiefComplaint,
            consultationFee: cardioDocProfile.consultationFee,
          });

          await ConsultationNote.create({
            appointmentId: apt1._id,
            doctorId: cardioDocProfile.userId,
            patientId: demoPatient._id,
            triageResultId: result._id,
            aiSummaryVerified: false,
            diagnosisNotes: "Pre-consultation review queued for upcoming visit.",
            followUpPlan: "Review spirometry report and auscultation during appointment.",
          });

          await MedicalDocument.create({
            patientId: demoPatient._id,
            triageSessionId: session._id,
            originalFileName: "CBC_Sample_Report.png",
            storedFileName: "seeded-sample-cbc.png",
            mimeType: "image/png",
            fileSizeBytes: 24576,
            documentType: "LAB_REPORT",
            reportDate: "2026-11-18",
            ocrEngine: "seeded-sample",
            ocrAvailable: true,
            rawOcrText: "Complete Blood Count\nHemoglobin: 14.2 g/dL (Ref: 13.5-17.5)\nWBC Count: 8,400 /uL\nPlatelets: 245,000 /uL",
            patientVerifiedText: "Complete Blood Count\nHemoglobin: 14.2 g/dL (Ref: 13.5-17.5)\nWBC Count: 8,400 /uL\nPlatelets: 245,000 /uL",
            averageConfidence: 0.96,
            structuredFields: [
              { test_name: "Hemoglobin", value: "14.2", unit: "g/dL", reference_range: "13.5-17.5" },
              { test_name: "WBC Count", value: "8,400", unit: "/uL", reference_range: "4,000-11,000" },
              { test_name: "Platelets", value: "245,000", unit: "/uL", reference_range: "150,000-450,000" },
            ],
            verificationStatus: DOCUMENT_VERIFICATION_STATUS.VERIFIED_BY_PATIENT,
            verifiedAt: new Date(),
          });

          console.log("[seed] Created sample triage session, appointment, consultation note & medical document.");
        }

        await disconnectDatabase();
      }

      runSeed().catch((err) => {
        console.error("[seed] Failed:", err);
        process.exit(1);
      });
