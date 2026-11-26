/**
 * Comprehensive Idempotent Presentation & Development Seed Script.
 * Seeds:
 * - All 12 Medical Specializations
 * - 21 Doctors (18 VERIFIED covering all 12 specializations + 3 PENDING for Admin Verification)
 * - 8 Demo Patients + Demo Doctor + Demo Admin (+ auto-enriches viveksingh@gmail.com if registered)
 * - 18+ Triage Sessions + Conversation Transcripts + Calibrated ML Triage Results across all urgencies
 * - 18+ Medical Lab Reports (CBC, Lipid, Thyroid, HbA1c, LFT, KFT, Vitamins, Iron, Cardiac, Spirometry)
 * - 18+ Appointments (Confirmed, Booked, Completed, Cancelled) & Verified Consultation Notes
 *
 * Run locally: cd backend && npm run seed
 * Run against remote DB (dev): MONGODB_URI="..." ALLOW_DEMO_SEED=true node src/seeds/seedUsers.js
 */
import bcrypt from "bcryptjs";
import { connectDatabase, disconnectDatabase } from "../config/db.js";
import { env } from "../config/env.js";
import { APPOINTMENT_STATUS, Appointment } from "../models/Appointment.model.js";
import { ConsultationNote } from "../models/ConsultationNote.model.js";
import { ConversationMessage } from "../models/ConversationMessage.model.js";
import { DoctorAvailability } from "../models/DoctorAvailability.model.js";
import { DOCTOR_VERIFICATION_STATUS, DoctorProfile } from "../models/DoctorProfile.model.js";
import {
  DOCUMENT_PROCESSING_STATUS,
  DOCUMENT_VERIFICATION_STATUS,
  MedicalDocument,
} from "../models/MedicalDocument.model.js";
import { PatientProfile } from "../models/PatientProfile.model.js";
import { Specialization } from "../models/Specialization.model.js";
import { TriageResult, URGENCY_LEVELS } from "../models/TriageResult.model.js";
import { SESSION_STATUS, TRIAGE_STAGES, TriageSession } from "../models/TriageSession.model.js";
import { ACCOUNT_STATUS, USER_ROLES, User } from "../models/User.model.js";
import { buildDefaultWeeklySchedule } from "../controllers/doctors.controller.js";
import {
  buildLocalFallbackAnalysis,
  formatVerifiedTextFromTests,
  toStructuredFields,
} from "../services/ocr/ocrReport.service.js";
import { SPECIALIZATION_CATALOG } from "../services/triage/specialistMapper.service.js";

const SAFETY_DISCLAIMER =
  "Smart Health Triage is a B.Tech educational research prototype, NOT a clinical diagnosis.";

function daysAgo(n, hour = 11, minute = 15) {
  const d = new Date();
  d.setDate(d.getDate() - n);
  d.setHours(hour, minute, 0, 0);
  return d;
}

function upcomingWeekdayIso(offsetDays = 1) {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  while (d.getDay() === 0) {
    d.setDate(d.getDate() + 1);
  }
  return d.toISOString().slice(0, 10);
}

function pastWeekdayIso(offsetDays = 5) {
  const d = new Date();
  d.setDate(d.getDate() - offsetDays);
  while (d.getDay() === 0) {
    d.setDate(d.getDate() - 1);
  }
  return d.toISOString().slice(0, 10);
}

function makeSlotBounds(dateIso, slotLabel) {
  const m = String(slotLabel || "10:00 AM")
    .trim()
    .match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  let hours = m ? Number(m[1]) : 10;
  const mins = m ? Number(m[2]) : 0;
  const period = m ? m[3].toUpperCase() : "AM";
  if (period === "PM" && hours !== 12) hours += 12;
  if (period === "AM" && hours === 12) hours = 0;

  const slotStart = new Date(
    `${dateIso}T${String(hours).padStart(2, "0")}:${String(mins).padStart(2, "0")}:00`
  );
  const slotEnd = new Date(slotStart.getTime() + 30 * 60_000);
  return { slotStart, slotEnd };
}

function format12hLabel(dt) {
  const hrs24 = dt.getHours();
  const mins = dt.getMinutes();
  const period = hrs24 >= 12 ? "PM" : "AM";
  const hrs12 = hrs24 % 12 === 0 ? 12 : hrs24 % 12;
  return `${String(hrs12).padStart(2, "0")}:${String(mins).padStart(2, "0")} ${period}`;
}

const DEMO_USERS = [
  // ---- PATIENTS (8) ----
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
      allergies: ["Penicillin", "Dust Mites"],
      chronicConditions: ["Mild Asthma"],
      emergencyContact: { name: "Neha Sharma", relation: "Sister", phone: "+919876500091" },
    },
  },
  {
    name: "Priya Nair",
    email: "priya.nair@gmail.com",
    phone: "+919876500004",
    password: "Patient@123",
    role: USER_ROLES.PATIENT,
    profile: {
      age: 46,
      gender: "Female",
      bloodGroup: "A+",
      city: "Kochi",
      preferredLanguage: "en",
      allergies: ["Sulfa Drugs"],
      chronicConditions: ["Hypothyroidism", "Borderline Hypertension"],
      emergencyContact: { name: "Suresh Nair", relation: "Spouse", phone: "+919876500092" },
    },
  },
  {
    name: "Kabir Singh",
    email: "kabir.singh@gmail.com",
    phone: "+919876500009",
    password: "Patient@123",
    role: USER_ROLES.PATIENT,
    profile: {
      age: 34,
      gender: "Male",
      bloodGroup: "B+",
      city: "New Delhi",
      preferredLanguage: "hi-en",
      allergies: [],
      chronicConditions: ["GERD"],
      emergencyContact: { name: "Simran Kaur", relation: "Spouse", phone: "+919876500093" },
    },
  },
  {
    name: "Anjali Verma",
    email: "anjali.verma@gmail.com",
    phone: "+919876500010",
    password: "Patient@123",
    role: USER_ROLES.PATIENT,
    profile: {
      age: 38,
      gender: "Female",
      bloodGroup: "AB+",
      city: "Lucknow",
      preferredLanguage: "hi-en",
      allergies: ["Aspirin"],
      chronicConditions: ["Migraine", "Iron Deficiency Anemia"],
      emergencyContact: { name: "Rajeev Verma", relation: "Brother", phone: "+919876500094" },
    },
  },
  {
    name: "Ramesh Patel",
    email: "ramesh.patel@gmail.com",
    phone: "+919876500011",
    password: "Patient@123",
    role: USER_ROLES.PATIENT,
    profile: {
      age: 58,
      gender: "Male",
      bloodGroup: "O+",
      city: "Ahmedabad",
      preferredLanguage: "en",
      allergies: [],
      chronicConditions: ["Type 2 Diabetes Mellitus", "Hypertension"],
      emergencyContact: { name: "Kiran Patel", relation: "Son", phone: "+919876500095" },
    },
  },
  {
    name: "Sneha Reddy",
    email: "sneha.reddy@gmail.com",
    phone: "+919876500012",
    password: "Patient@123",
    role: USER_ROLES.PATIENT,
    profile: {
      age: 26,
      gender: "Female",
      bloodGroup: "B-",
      city: "Hyderabad",
      preferredLanguage: "en",
      allergies: ["Latex"],
      chronicConditions: ["Allergic Rhinitis"],
      emergencyContact: { name: "Karthik Reddy", relation: "Father", phone: "+919876500096" },
    },
  },
  {
    name: "Vikram Mehta",
    email: "vikram.mehta@gmail.com",
    phone: "+919876500013",
    password: "Patient@123",
    role: USER_ROLES.PATIENT,
    profile: {
      age: 52,
      gender: "Male",
      bloodGroup: "A-",
      city: "Mumbai",
      preferredLanguage: "hi-en",
      allergies: ["NSAIDs"],
      chronicConditions: ["Dyslipidemia", "Pre-diabetes"],
      emergencyContact: { name: "Pooja Mehta", relation: "Spouse", phone: "+919876500097" },
    },
  },
  {
    name: "Meenakshi Iyer",
    email: "meenakshi.iyer@gmail.com",
    phone: "+919876500014",
    password: "Patient@123",
    role: USER_ROLES.PATIENT,
    profile: {
      age: 31,
      gender: "Female",
      bloodGroup: "O-",
      city: "Chennai",
      preferredLanguage: "en",
      allergies: [],
      chronicConditions: ["PCOS", "Vitamin D Deficiency"],
      emergencyContact: { name: "Arvind Iyer", relation: "Father", phone: "+919876500098" },
    },
  },

  // ---- DOCTORS (21: 18 VERIFIED covering ALL 12 specializations + 3 PENDING) ----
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
    name: "Dr. Rajeshwar Deshpande",
    email: "rajeshwar.deshpande@gmail.com",
    phone: "+919876500021",
    password: "Doctor@123",
    role: USER_ROLES.DOCTOR,
    doctor: {
      specialization: "Cardiologist",
      qualification: "MBBS, MD, DM (Cardiology), FACC",
      registrationNumber: "MCI-41872-MH",
      experienceYears: 16,
      hospital: "Sahyadri Cardiac Institute",
      city: "Mumbai",
      consultationFee: 1200,
      languages: ["English", "Hindi", "Marathi"],
      rating: 4.9,
      bio: "Senior interventional cardiologist focused on refractory hypertension, arrhythmia, and metabolic heart risk.",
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
    name: "Dr. Kavita Subramanian",
    email: "kavita.subramanian@gmail.com",
    phone: "+919876500022",
    password: "Doctor@123",
    role: USER_ROLES.DOCTOR,
    doctor: {
      specialization: "Pulmonologist",
      qualification: "MBBS, MD, DNB (Respiratory Medicine)",
      registrationNumber: "MCI-53018-TN",
      experienceYears: 13,
      hospital: "Apollo Chest & Sleep Clinic",
      city: "Chennai",
      consultationFee: 850,
      languages: ["English", "Hindi", "Tamil"],
      rating: 4.8,
      bio: "Experienced in sleep apnea, allergic bronchitis, occupational lung disease, and spirometry diagnostics.",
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
    name: "Dr. Suresh Malhotra",
    email: "suresh.malhotra@gmail.com",
    phone: "+919876500023",
    password: "Doctor@123",
    role: USER_ROLES.DOCTOR,
    doctor: {
      specialization: "General Physician",
      qualification: "MBBS, MD (Internal Medicine)",
      registrationNumber: "MCI-29410-DL",
      experienceYears: 15,
      hospital: "Metro Care Medical Centre",
      city: "New Delhi",
      consultationFee: 600,
      languages: ["English", "Hindi", "Punjabi"],
      rating: 4.8,
      bio: "Handles acute febrile illnesses, diabetes, thyroid disorders, and preventive adult health checkups.",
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
    name: "Dr. Nandini Chatterjee",
    email: "nandini.chatterjee@gmail.com",
    phone: "+919876500024",
    password: "Doctor@123",
    role: USER_ROLES.DOCTOR,
    doctor: {
      specialization: "Neurologist",
      qualification: "MBBS, MD, DM (Neurology)",
      registrationNumber: "MCI-44109-WB",
      experienceYears: 11,
      hospital: "Eastern Neuro Sciences Clinic",
      city: "Kolkata",
      consultationFee: 950,
      languages: ["English", "Hindi", "Bengali"],
      rating: 4.8,
      bio: "Specialist in refractory headaches, peripheral neuropathy, epilepsy, and vestibular disorders.",
      verificationStatus: DOCTOR_VERIFICATION_STATUS.VERIFIED,
    },
  },
  {
    name: "Dr. Ritu Agarwal",
    email: "ritu.agarwal@gmail.com",
    phone: "+919876500025",
    password: "Doctor@123",
    role: USER_ROLES.DOCTOR,
    doctor: {
      specialization: "Dermatologist",
      qualification: "MBBS, MD (Dermatology & Venereology)",
      registrationNumber: "MCI-64810-RJ",
      experienceYears: 10,
      hospital: "DermaGlow Clinical Practice",
      city: "Jaipur",
      consultationFee: 700,
      languages: ["English", "Hindi"],
      rating: 4.8,
      bio: "Treats eczema, psoriasis, fungal skin infections, urticaria, and inflammatory dermatoses.",
      verificationStatus: DOCTOR_VERIFICATION_STATUS.VERIFIED,
    },
  },
  {
    name: "Dr. Siddharth Menon",
    email: "siddharth.menon@gmail.com",
    phone: "+919876500026",
    password: "Doctor@123",
    role: USER_ROLES.DOCTOR,
    doctor: {
      specialization: "Gastroenterologist",
      qualification: "MBBS, MD, DM (Gastroenterology)",
      registrationNumber: "MCI-58214-KL",
      experienceYears: 12,
      hospital: "Digestive & Liver Care Institute",
      city: "Kochi",
      consultationFee: 850,
      languages: ["English", "Hindi", "Malayalam"],
      rating: 4.9,
      bio: "Specializes in GERD, peptic ulcer disease, fatty liver, IBS, and hepatobiliary lab evaluation.",
      verificationStatus: DOCTOR_VERIFICATION_STATUS.VERIFIED,
    },
  },
  {
    name: "Dr. Pooja Bansal",
    email: "pooja.bansal@gmail.com",
    phone: "+919876500027",
    password: "Doctor@123",
    role: USER_ROLES.DOCTOR,
    doctor: {
      specialization: "Gastroenterologist",
      qualification: "MBBS, MD, DNB (Gastroenterology)",
      registrationNumber: "MCI-66320-CH",
      experienceYears: 9,
      hospital: "Fortis GI & Endoscopy Unit",
      city: "Chandigarh",
      consultationFee: 750,
      languages: ["English", "Hindi", "Punjabi"],
      rating: 4.7,
      bio: "Focuses on acute gastritis, hepatic enzyme elevation, celiac screening, and GI motility.",
      verificationStatus: DOCTOR_VERIFICATION_STATUS.VERIFIED,
    },
  },
  {
    name: "Dr. Harshvardhan Singh",
    email: "harsh.singh@gmail.com",
    phone: "+919876500028",
    password: "Doctor@123",
    role: USER_ROLES.DOCTOR,
    doctor: {
      specialization: "Orthopedist",
      qualification: "MBBS, MS (Orthopedics)",
      registrationNumber: "MCI-37112-UP",
      experienceYears: 14,
      hospital: "Bone & Joint Trauma Centre",
      city: "Lucknow",
      consultationFee: 800,
      languages: ["English", "Hindi"],
      rating: 4.8,
      bio: "Consultant orthopedic surgeon focusing on sciatica, cervical spondylosis, knee osteoarthritis, and sports injuries.",
      verificationStatus: DOCTOR_VERIFICATION_STATUS.VERIFIED,
    },
  },
  {
    name: "Dr. Snehal Patil",
    email: "snehal.patil@gmail.com",
    phone: "+919876500029",
    password: "Doctor@123",
    role: USER_ROLES.DOCTOR,
    doctor: {
      specialization: "Orthopedist",
      qualification: "MBBS, DNB (Orthopedics)",
      registrationNumber: "MCI-70129-MH",
      experienceYears: 8,
      hospital: "Deccan Spine & Rehab Clinic",
      city: "Pune",
      consultationFee: 700,
      languages: ["English", "Hindi", "Marathi"],
      rating: 4.7,
      bio: "Specializes in spine rehabilitation, repetitive strain injuries, vitamin D bone health, and ligament sprains.",
      verificationStatus: DOCTOR_VERIFICATION_STATUS.VERIFIED,
    },
  },
  {
    name: "Dr. Vivek Joshi",
    email: "vivek.joshi@gmail.com",
    phone: "+919876500030",
    password: "Doctor@123",
    role: USER_ROLES.DOCTOR,
    doctor: {
      specialization: "ENT Specialist",
      qualification: "MBBS, MS (Otorhinolaryngology)",
      registrationNumber: "MCI-49203-GJ",
      experienceYears: 10,
      hospital: "ClearVoice & Sinus ENT Hospital",
      city: "Ahmedabad",
      consultationFee: 650,
      languages: ["English", "Hindi", "Gujarati"],
      rating: 4.8,
      bio: "ENT surgeon experienced in chronic sinusitis, otitis media, tonsillitis, tinnitus, and vertigo.",
      verificationStatus: DOCTOR_VERIFICATION_STATUS.VERIFIED,
    },
  },
  {
    name: "Dr. Deepika Venkataraman",
    email: "deepika.venkat@gmail.com",
    phone: "+919876500031",
    password: "Doctor@123",
    role: USER_ROLES.DOCTOR,
    doctor: {
      specialization: "Ophthalmologist",
      qualification: "MBBS, MS (Ophthalmology)",
      registrationNumber: "MCI-51882-TN",
      experienceYears: 12,
      hospital: "Sankara Vision Eye Care",
      city: "Chennai",
      consultationFee: 700,
      languages: ["English", "Tamil", "Hindi"],
      rating: 4.9,
      bio: "Senior ophthalmologist specializing in red-eye triage, allergic conjunctivitis, diabetic retinopathy, and digital eye strain.",
      verificationStatus: DOCTOR_VERIFICATION_STATUS.VERIFIED,
    },
  },
  {
    name: "Dr. Rohan Mukherjee",
    email: "rohan.mukherjee@gmail.com",
    phone: "+919876500032",
    password: "Doctor@123",
    role: USER_ROLES.DOCTOR,
    doctor: {
      specialization: "Psychiatrist",
      qualification: "MBBS, MD (Psychiatry)",
      registrationNumber: "MCI-62910-KA",
      experienceYears: 11,
      hospital: "MindBridge Behavioral Health",
      city: "Bengaluru",
      consultationFee: 1100,
      languages: ["English", "Hindi", "Bengali"],
      rating: 4.9,
      bio: "Consultant psychiatrist treating generalized anxiety disorder, panic attacks, insomnia, and burnout.",
      verificationStatus: DOCTOR_VERIFICATION_STATUS.VERIFIED,
    },
  },
  {
    name: "Dr. Shalini Tiwari",
    email: "shalini.tiwari@gmail.com",
    phone: "+919876500033",
    password: "Doctor@123",
    role: USER_ROLES.DOCTOR,
    doctor: {
      specialization: "Gynecologist",
      qualification: "MBBS, MD (Obstetrics & Gynecology)",
      registrationNumber: "MCI-43721-DL",
      experienceYears: 13,
      hospital: "Matritva Women's Wellness Clinic",
      city: "New Delhi",
      consultationFee: 850,
      languages: ["English", "Hindi"],
      rating: 4.9,
      bio: "Specialist in PCOS, menstrual irregularity, pelvic pain evaluation, and maternal thyroid/anemia care.",
      verificationStatus: DOCTOR_VERIFICATION_STATUS.VERIFIED,
    },
  },
  {
    name: "Dr. Manish Gupta",
    email: "manish.gupta@gmail.com",
    phone: "+919876500034",
    password: "Doctor@123",
    role: USER_ROLES.DOCTOR,
    doctor: {
      specialization: "Pediatrician",
      qualification: "MBBS, MD (Pediatrics)",
      registrationNumber: "MCI-59032-UP",
      experienceYears: 10,
      hospital: "Rainbow Child Care Hospital",
      city: "Noida",
      consultationFee: 600,
      languages: ["English", "Hindi"],
      rating: 4.8,
      bio: "Pediatric specialist focusing on childhood fever, croup, bronchiolitis, immunization, and nutrition.",
      verificationStatus: DOCTOR_VERIFICATION_STATUS.VERIFIED,
    },
  },
  // ---- PENDING DOCTORS FOR ADMIN VERIFICATION QUEUE (3) ----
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
    name: "Dr. Tanvi Gokhale",
    email: "tanvi.gokhale@gmail.com",
    phone: "+919876500035",
    password: "Doctor@123",
    role: USER_ROLES.DOCTOR,
    doctor: {
      specialization: "Cardiologist",
      qualification: "MBBS, MD, DNB (Cardiology)",
      registrationNumber: "MCI-81204-MH",
      experienceYears: 7,
      hospital: "HeartBeat Diagnostics Clinic",
      city: "Mumbai",
      consultationFee: 850,
      languages: ["English", "Hindi", "Marathi"],
      rating: 4.7,
      bio: "Awaiting admin credential verification — echocardiographic & preventive cardiac risk specialist.",
      verificationStatus: DOCTOR_VERIFICATION_STATUS.PENDING,
    },
  },
  {
    name: "Dr. Imran Qureshi",
    email: "imran.qureshi@gmail.com",
    phone: "+919876500036",
    password: "Doctor@123",
    role: USER_ROLES.DOCTOR,
    doctor: {
      specialization: "Orthopedist",
      qualification: "MBBS, MS (Ortho)",
      registrationNumber: "MCI-83910-TS",
      experienceYears: 5,
      hospital: "Deccan Ortho & Joint Clinic",
      city: "Hyderabad",
      consultationFee: 650,
      languages: ["English", "Hindi", "Urdu", "Telugu"],
      rating: 4.5,
      bio: "Awaiting admin credential verification — focused on acute fracture triage and sports injury clinic.",
      verificationStatus: DOCTOR_VERIFICATION_STATUS.PENDING,
    },
  },

  // ---- ADMIN (1) ----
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
      accountStatus: ACCOUNT_STATUS.ACTIVE,
      termsAcceptedAt: new Date(),
    });
    console.log(`[seed] Created user: ${item.email} (${item.role})`);
  } else {
    console.log(`[seed] Existing user kept: ${item.email}`);
  }
  return user;
}

async function upsertTriageCase(cfg) {
  const { patientUser, doctorVerifierUser, item } = cfg;
  const existingSession = await TriageSession.findOne({
    patientId: patientUser._id,
    chiefComplaint: item.chiefComplaint,
  });
  if (existingSession) {
    const existingResult = await TriageResult.findOne({ sessionId: existingSession._id });
    return { session: existingSession, result: existingResult, created: false };
  }

  const isEmergency = item.urgency === URGENCY_LEVELS.EMERGENCY;
  const session = await TriageSession.create({
    patientId: patientUser._id,
    status: isEmergency ? SESSION_STATUS.EMERGENCY_ESCALATED : SESSION_STATUS.COMPLETED,
    stage: isEmergency ? TRIAGE_STAGES.EMERGENCY_ESCALATED : TRIAGE_STAGES.COMPLETED,
    language: item.language || "hi-en",
    conversationMode: "STRUCTURED_FLOW",
    title: item.title,
    chiefComplaint: item.chiefComplaint,
    turnCount: item.messages?.length || 4,
    currentQuestion: {
      id: "completed",
      text: isEmergency
        ? "Emergency red-flag screening triggered — seek immediate emergency care."
        : "Pre-consultation summary ready.",
      expectedAnswerType: null,
    },
    structuredState: {
      screening: {
        breathlessness: isEmergency && item.symptoms.includes("shortness_of_breath"),
        fainting: isEmergency && item.symptoms.includes("dizziness"),
        radiatingPain: isEmergency && item.symptoms.includes("sharp_chest_pain"),
      },
      duration: item.durationObj || { value: 3, unit: "days", days: 3, text: item.duration || "3 days" },
      severity: { value: item.severityScore || 5, approximate: false },
      fever: item.symptoms.includes("fever"),
      otherSymptomsAnswered: true,
      awaitingOtherSymptomDetail: false,
      confirmedSymptoms: item.symptoms,
      deniedSymptoms: item.deniedSymptoms || [],
      medicalHistory: {
        conditions: item.relevantHistory || [],
        denied: [],
        noneReported: (item.relevantHistory || []).length === 0,
      },
      awaitingConditionDetail: false,
      currentMedications: item.currentMedications || [],
      safetyStatus: isEmergency ? "EMERGENCY" : "CLEAR",
      triggeredRedFlags: isEmergency ? item.redFlags || [] : [],
    },
    createdAt: item.createdAt,
  });

  if (Array.isArray(item.messages) && item.messages.length > 0) {
    await ConversationMessage.insertMany(
      item.messages.map((m, idx) => ({
        sessionId: session._id,
        turnNumber: idx + 1,
        sender: m.sender,
        text: m.text,
        stage: m.stage || "INITIAL_COMPLAINT",
        kind: m.kind || "INFO",
        safetyScanResult: {
          triggered: Boolean(m.triggered),
          rules: m.triggered ? item.redFlags || [] : [],
        },
        createdAt: item.createdAt,
      }))
    );
  }

  const predictions = item.possibleConditions.map((c, idx) => ({
    condition: c.name,
    score: c.score,
    rank: idx + 1,
    recommended_specialization: c.recommendedSpecialization || item.recommendedSpecialization,
  }));

  const result = await TriageResult.create({
    sessionId: session._id,
    patientId: patientUser._id,
    chiefComplaint: item.chiefComplaint,
    symptoms: item.symptoms,
    deniedSymptoms: item.deniedSymptoms || [],
    duration: item.duration || "3 days",
    severity: `${item.severityScore || 5} / 10`,
    relevantHistory: item.relevantHistory || [],
    currentMedications: item.currentMedications || [],
    possibleConditions: item.possibleConditions.map((c, idx) => ({
      name: c.name,
      score: c.score,
      rank: idx + 1,
      recommendedSpecialization: c.recommendedSpecialization || item.recommendedSpecialization,
      modelNote: "Seeded ML model prediction — educational prototype only",
      relevance: idx === 0 ? "High" : idx === 1 ? "Moderate" : "Low",
    })),
    mlPredictions: {
      available: true,
      modelName: "BernoulliNB_alpha0.1",
      modelVersion: "2.1.0-bernoullinb_alpha0.1-60cls-179sym",
      predictions,
      matchedSymptoms: item.symptoms,
      unmatchedSymptoms: [],
      contributingFeatures:
        item.contributingFeatures ||
        item.symptoms.slice(0, 4).map((sym, idx) => ({
          feature: sym,
          label: sym.replaceAll("_", " "),
          weight: Number((0.42 - idx * 0.08).toFixed(2)),
        })),
      uncertainty: {
        entropy_bits: item.entropyBits ?? 0.94,
        normalized_entropy: Number(((item.entropyBits ?? 0.94) / 5.9).toFixed(2)),
        top1_top2_margin: Number(
          Math.max(0.1, (predictions[0]?.score || 0.7) - (predictions[1]?.score || 0.2)).toFixed(2)
        ),
        confidence_tier: item.confidenceTier || "HIGH",
      },
      insufficientInformation: false,
      oodDetected: false,
    },
    llmAssessment: {
      provider: "rule-structured-engine",
      mode: "deterministic-fallback",
      configured: false,
      urgencySuggestion: item.urgency,
      summary: item.summary,
      explanation: item.explanation,
      unansweredQuestions: item.unansweredQuestions || [
        "Recent vital signs (BP, HR, SpO2)?",
        "Any new medications or trigger exposure in the past 7 days?",
      ],
    },
    emergencyRules: {
      triggered: isEmergency,
      rules: isEmergency ? item.redFlags || [] : [],
      actionGuidance: isEmergency
        ? "Red-flag screening triggered. Call emergency services (112 / 108) or visit the nearest Emergency Department immediately."
        : "No emergency red-flag rules triggered during intake.",
    },
    finalUrgency: item.urgency,
    recommendedSpecialization: item.recommendedSpecialization,
    alternativeSpecialization: item.alternativeSpecialization || "General Physician",
    specialistReason: item.specialistReason,
    explanation: item.explanation,
    uncertainty:
      item.uncertaintyNote ||
      "Educational research assessment; correlate with clinical examination and diagnostic labs.",
    safetyDisclaimer: SAFETY_DISCLAIMER,
    aiSummary: {
      labelledAsAiGenerated: true,
      doctorVerified: Boolean(item.doctorVerified),
      verifiedByDoctorId: item.doctorVerified && doctorVerifierUser ? doctorVerifierUser._id : null,
      verifiedAt: item.doctorVerified ? item.createdAt : null,
    },
    createdAt: item.createdAt,
  });

  session.resultId = result._id;
  await session.save();
  return { session, result, created: true };
}

async function upsertMedicalReport({
  patientUser,
  triageSessionId = null,
  originalFileName,
  panelType,
  documentType = "LAB_REPORT",
  reportDate,
  labInfo,
  tests,
  pendingVerification = false,
  recommendedSpecialists = ["General Physician"],
  createdAt = daysAgo(3),
}) {
  const normalizedTests = tests.map((t) => ({
    canonical_name: t.canonical_name || t.test_name,
    test_name: t.test_name,
    panel: panelType,
    value: t.value,
    unit: t.unit || null,
    reference_range: t.reference_range || null,
    ref_low: typeof t.ref_low === "number" ? t.ref_low : null,
    ref_high: typeof t.ref_high === "number" ? t.ref_high : null,
    status: t.status || "normal",
    ocr_confidence: t.ocr_confidence ?? 0.95,
    flags: t.flags || [],
  }));

  const rawOcrText = formatVerifiedTextFromTests(normalizedTests);
  const analysis = buildLocalFallbackAnalysis(normalizedTests);
  analysis.recommended_specialists_to_discuss = recommendedSpecialists;

  const avgConf = Number(
    (
      normalizedTests.reduce((acc, t) => acc + (t.ocr_confidence || 0.93), 0) /
      Math.max(1, normalizedTests.length)
    ).toFixed(2)
  );

  const existing = await MedicalDocument.findOne({
    patientId: patientUser._id,
    originalFileName,
  });

  if (existing) {
    // Enrich older sparse docs that lacked rich extractedTests/analysisResults
    if (!existing.extractedTests?.length || !existing.analysisResults) {
      existing.panelType = panelType;
      existing.labInfo = labInfo;
      existing.patientInfo = { patient_name: patientUser.name };
      existing.extractedTests = normalizedTests;
      existing.verifiedTests = pendingVerification ? [] : normalizedTests;
      existing.structuredFields = toStructuredFields(normalizedTests);
      existing.analysisResults = pendingVerification ? null : analysis;
      existing.averageConfidence = avgConf;
      existing.processingStatus = pendingVerification
        ? DOCUMENT_PROCESSING_STATUS.EXTRACTED_PENDING_VERIFICATION
        : DOCUMENT_PROCESSING_STATUS.VERIFIED_AND_ANALYZED;
      await existing.save();
    }
    return { doc: existing, created: false };
  }

  const doc = await MedicalDocument.create({
    patientId: patientUser._id,
    triageSessionId,
    originalFileName,
    storedFileName: `seeded-${originalFileName.toLowerCase().replace(/[^a-z0-9.]+/g, "-")}`,
    mimeType: originalFileName.endsWith(".png") ? "image/png" : "application/pdf",
    fileSizeBytes: 184320,
    documentType,
    panelType,
    reportDate,
    patientInfo: { patient_name: patientUser.name },
    labInfo,
    ocrEngine: "opencv+tesseract-seeded",
    ocrAvailable: true,
    rawOcrText,
    patientVerifiedText: pendingVerification ? "" : rawOcrText,
    averageConfidence: avgConf,
    lowConfidenceWarning: avgConf < 0.85,
    extractedTests: normalizedTests,
    verifiedTests: pendingVerification ? [] : normalizedTests,
    userCorrections: [],
    structuredFields: toStructuredFields(normalizedTests),
    analysisResults: pendingVerification ? null : analysis,
    processingStatus: pendingVerification
      ? DOCUMENT_PROCESSING_STATUS.EXTRACTED_PENDING_VERIFICATION
      : DOCUMENT_PROCESSING_STATUS.VERIFIED_AND_ANALYZED,
    verificationStatus: pendingVerification
      ? DOCUMENT_VERIFICATION_STATUS.PENDING_VERIFICATION
      : DOCUMENT_VERIFICATION_STATUS.VERIFIED_BY_PATIENT,
    verifiedAt: pendingVerification ? null : createdAt,
    createdAt,
  });
  return { doc, created: true };
}

async function upsertAppointment({
  patientUser,
  doctorProfile,
  date,
  slot,
  status,
  triageSessionId = null,
  triageResultId = null,
  urgency = URGENCY_LEVELS.ROUTINE,
  chiefComplaint,
  note = null,
}) {
  const existing = await Appointment.findOne({
    patientId: patientUser._id,
    doctorId: doctorProfile._id,
    chiefComplaint,
  });
  if (existing) {
    if (note) {
      const existingNote = await ConsultationNote.findOne({ appointmentId: existing._id });
      if (!existingNote) {
        await ConsultationNote.create({
          appointmentId: existing._id,
          doctorId: doctorProfile.userId,
          patientId: patientUser._id,
          triageResultId,
          aiSummaryVerified: Boolean(note.aiSummaryVerified),
          diagnosisNotes: note.diagnosisNotes,
          followUpPlan: note.followUpPlan,
        });
      }
    }
    return { appointment: existing, created: false };
  }

  let { slotStart, slotEnd } = makeSlotBounds(date, slot);
  let resolvedSlot = slot;
  const isActive =
    status === APPOINTMENT_STATUS.BOOKED || status === APPOINTMENT_STATUS.CONFIRMED;

  if (isActive) {
    // Advance in 30-min increments if this doctor or patient already holds an active slot here
    for (let attempt = 0; attempt < 12; attempt += 1) {
      const conflict = await Appointment.findOne({
        status: { $in: [APPOINTMENT_STATUS.BOOKED, APPOINTMENT_STATUS.CONFIRMED] },
        slotStart,
        $or: [{ doctorId: doctorProfile._id }, { patientId: patientUser._id }],
      });
      if (!conflict) break;
      slotStart = new Date(slotStart.getTime() + 30 * 60_000);
      slotEnd = new Date(slotStart.getTime() + 30 * 60_000);
      resolvedSlot = format12hLabel(slotStart);
    }
  }

  const appointment = await Appointment.create({
    patientId: patientUser._id,
    doctorId: doctorProfile._id,
    doctorUserId: doctorProfile.userId,
    specializationName: doctorProfile.specializationName,
    date,
    slot: resolvedSlot,
    slotStart,
    slotEnd,
    status,
    triageSessionId,
    triageResultId,
    urgency,
    chiefComplaint,
    consultationFee: doctorProfile.consultationFee,
  });

  if (note) {
    await ConsultationNote.create({
      appointmentId: appointment._id,
      doctorId: doctorProfile.userId,
      patientId: patientUser._id,
      triageResultId,
      aiSummaryVerified: Boolean(note.aiSummaryVerified),
      diagnosisNotes: note.diagnosisNotes,
      followUpPlan: note.followUpPlan,
    });
  }

  return { appointment, created: true };
}

async function runSeed() {
  if (env.isProduction && process.env.ALLOW_DEMO_SEED !== "true") {
    throw new Error(
      "Refusing to run demo seed script in production unless ALLOW_DEMO_SEED=true is set."
    );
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
            verifiedAt:
              item.doctor.verificationStatus === DOCTOR_VERIFICATION_STATUS.VERIFIED
                ? new Date()
                : null,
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

  // Also check if owner account viveksingh@gmail.com exists so their dashboard is rich too
  const ownerUser = await User.findOne({ normalizedEmail: "viveksingh@gmail.com" });
  if (ownerUser) {
    if (ownerUser.accountStatus !== ACCOUNT_STATUS.ACTIVE || !ownerUser.emailVerified) {
      ownerUser.accountStatus = ACCOUNT_STATUS.ACTIVE;
      ownerUser.emailVerified = true;
      await ownerUser.save();
    }
    await PatientProfile.findOneAndUpdate(
      { userId: ownerUser._id },
      {
        $setOnInsert: {
          userId: ownerUser._id,
          age: 23,
          gender: "Male",
          bloodGroup: "B+",
          city: "New Delhi",
          preferredLanguage: "hi-en",
          allergies: ["Dust Mites"],
          chronicConditions: [],
        },
      },
      { upsert: true, new: true }
    );
    console.log(`[seed] Found registered owner user viveksingh@gmail.com — adding presentation records.`);
  }

  // Convenience handles
  const pDemo = userByEmail.get("patient.demo@gmail.com");
  const pPriya = userByEmail.get("priya.nair@gmail.com");
  const pKabir = userByEmail.get("kabir.singh@gmail.com");
  const pAnjali = userByEmail.get("anjali.verma@gmail.com");
  const pRamesh = userByEmail.get("ramesh.patel@gmail.com");
  const pSneha = userByEmail.get("sneha.reddy@gmail.com");
  const pVikram = userByEmail.get("vikram.mehta@gmail.com");
  const pMeenakshi = userByEmail.get("meenakshi.iyer@gmail.com");

  const dCardioDemo = docProfileByEmail.get("doctor.demo@gmail.com");
  const dPulmo = docProfileByEmail.get("arjun.kulkarni@gmail.com");
  const dGp = docProfileByEmail.get("ananya.deshmukh@gmail.com");
  const dNeuro = docProfileByEmail.get("vikram.rao@gmail.com");
  const dDerm = docProfileByEmail.get("ritu.agarwal@gmail.com");
  const dGastro = docProfileByEmail.get("siddharth.menon@gmail.com");
  const dOrtho = docProfileByEmail.get("harsh.singh@gmail.com");
  const dEnt = docProfileByEmail.get("vivek.joshi@gmail.com");
  const dPsych = docProfileByEmail.get("rohan.mukherjee@gmail.com");
  const dGyn = docProfileByEmail.get("shalini.tiwari@gmail.com");

  const dCardioUser = userByEmail.get("doctor.demo@gmail.com");
  const dNeuroUser = userByEmail.get("vikram.rao@gmail.com");
  const dGpUser = userByEmail.get("ananya.deshmukh@gmail.com");

  // 3. Seed 18 Triage Sessions + Conversation Transcripts + ML Results (spread across last 7 days + older months)
  const triageSpecs = [
    {
      key: "demo_asthma",
      patientUser: pDemo,
      verifier: dCardioUser,
      title: "Asthma / Nocturnal Wheezing Assessment",
      chiefComplaint: "Mujhe 4 din se dry cough aur raat mein wheezing aur chest tightness hai",
      language: "hi-en",
      duration: "4 days",
      severityScore: 6,
      urgency: URGENCY_LEVELS.URGENT,
      recommendedSpecialization: "Pulmonologist",
      alternativeSpecialization: "General Physician",
      symptoms: ["cough", "wheezing", "chest_tightness", "shortness_of_breath"],
      deniedSymptoms: ["fever"],
      relevantHistory: ["asthma"],
      currentMedications: ["salbutamol"],
      possibleConditions: [
        { name: "asthma", score: 0.78, recommendedSpecialization: "Pulmonologist" },
        { name: "acute bronchitis", score: 0.16, recommendedSpecialization: "Pulmonologist" },
        { name: "common cold", score: 0.06, recommendedSpecialization: "General Physician" },
      ],
      specialistReason: "Nocturnal wheezing and chest tightness with asthma history align with Pulmonologist evaluation.",
      summary: "4-day dry cough with nocturnal wheezing and chest tightness in a patient with mild asthma.",
      explanation: "Escalated to URGENT due to asthma history and progressive chest tightness.",
      createdAt: daysAgo(1, 10, 25),
      messages: [
        { sender: "ASSISTANT", text: "What is bothering you today?", stage: "INITIAL_COMPLAINT", kind: "QUESTION" },
        { sender: "PATIENT", text: "Mujhe 4 din se dry cough aur raat mein wheezing aur chest tightness hai", stage: "INITIAL_COMPLAINT", kind: "INFO" },
        { sender: "ASSISTANT", text: "Are you experiencing severe shortness of breath at rest, fainting, or pain spreading to your arm or jaw?", stage: "EMERGENCY_SCREENING", kind: "QUESTION" },
        { sender: "PATIENT", text: "Nahi, lekin raat me saans bhari lagti hai.", stage: "EMERGENCY_SCREENING", kind: "INFO" },
      ],
    },
    {
      key: "demo_migraine",
      patientUser: pDemo,
      verifier: dNeuroUser,
      doctorVerified: true,
      title: "Unilateral Headache & Photophobia",
      chiefComplaint: "Throbbing right-sided headache with light sensitivity and mild nausea",
      language: "en",
      duration: "18 hours",
      severityScore: 5,
      urgency: URGENCY_LEVELS.ROUTINE,
      recommendedSpecialization: "Neurologist",
      alternativeSpecialization: "General Physician",
      symptoms: ["headache", "photophobia", "nausea"],
      deniedSymptoms: ["fever", "weakness"],
      relevantHistory: ["mild asthma"],
      currentMedications: ["Paracetamol 500mg"],
      possibleConditions: [
        { name: "migraine", score: 0.81, recommendedSpecialization: "Neurologist" },
        { name: "tension headache", score: 0.14, recommendedSpecialization: "General Physician" },
      ],
      specialistReason: "Unilateral throbbing headache with photophobia points to migraine workup.",
      summary: "18-hour episodic right-sided headache with photophobia; stroke red flags absent.",
      explanation: "Routine Neurology follow-up recommended for preventive headache plan.",
      createdAt: daysAgo(4, 17, 40),
      messages: [
        { sender: "ASSISTANT", text: "Tell me about your primary symptom today.", stage: "INITIAL_COMPLAINT", kind: "QUESTION" },
        { sender: "PATIENT", text: "Throbbing right-sided headache with light sensitivity and mild nausea", stage: "INITIAL_COMPLAINT", kind: "INFO" },
        { sender: "ASSISTANT", text: "Any sudden weakness, slurred speech, or vision loss?", stage: "EMERGENCY_SCREENING", kind: "QUESTION" },
        { sender: "PATIENT", text: "No weakness or speech difficulty.", stage: "EMERGENCY_SCREENING", kind: "INFO" },
      ],
    },
    {
      key: "demo_viral_old",
      patientUser: pDemo,
      verifier: dGpUser,
      doctorVerified: true,
      title: "Mild Sore Throat & Fatigue",
      chiefComplaint: "Halka gala kharab aur thakan 2 din se",
      language: "hi-en",
      duration: "2 days",
      severityScore: 2,
      urgency: URGENCY_LEVELS.SELF_CARE,
      recommendedSpecialization: "General Physician",
      alternativeSpecialization: "ENT Specialist",
      symptoms: ["sore_throat", "fatigue"],
      deniedSymptoms: ["shortness_of_breath", "chest_pain"],
      relevantHistory: [],
      currentMedications: [],
      possibleConditions: [
        { name: "viral pharyngitis", score: 0.74, recommendedSpecialization: "General Physician" },
        { name: "common cold", score: 0.21, recommendedSpecialization: "General Physician" },
      ],
      specialistReason: "Low-severity upper respiratory symptoms suitable for self-care hydration and GP monitoring.",
      summary: "Mild sore throat and fatigue without fever or airway distress.",
      explanation: "Self-care measures advised; seek GP review if symptoms persist beyond 5 days.",
      createdAt: daysAgo(33, 9, 15),
    },
    {
      key: "demo_gastritis_old",
      patientUser: pDemo,
      verifier: dGpUser,
      doctorVerified: true,
      title: "Post-Meal Epigastric Acidity",
      chiefComplaint: "Burning upper stomach discomfort after spicy food for 3 days",
      language: "en",
      duration: "3 days",
      severityScore: 4,
      urgency: URGENCY_LEVELS.ROUTINE,
      recommendedSpecialization: "Gastroenterologist",
      alternativeSpecialization: "General Physician",
      symptoms: ["burning_abdominal_pain", "heartburn", "nausea"],
      deniedSymptoms: ["vomiting", "fever"],
      relevantHistory: [],
      currentMedications: ["Antacid syrup"],
      possibleConditions: [
        { name: "gastritis", score: 0.72, recommendedSpecialization: "Gastroenterologist" },
        { name: "gerd", score: 0.22, recommendedSpecialization: "Gastroenterologist" },
      ],
      specialistReason: "Post-prandial epigastric burning aligns with Gastroenterologist review.",
      summary: "Mild-to-moderate dyspepsia and reflux symptoms over 3 days.",
      explanation: "Routine evaluation recommended to rule out persistent acid-peptic disease.",
      createdAt: daysAgo(62, 14, 10),
    },
    {
      key: "priya_palpitations",
      patientUser: pPriya,
      verifier: dCardioUser,
      title: "Intermittent Palpitations & Dizziness",
      chiefComplaint: "Heart feels like racing unexpectedly with mild dizziness on standing",
      language: "en",
      duration: "5 days",
      severityScore: 7,
      urgency: URGENCY_LEVELS.URGENT,
      recommendedSpecialization: "Cardiologist",
      alternativeSpecialization: "General Physician",
      symptoms: ["palpitations", "dizziness", "fatigue"],
      deniedSymptoms: ["fainting", "radiating_pain"],
      relevantHistory: ["Hypothyroidism", "Borderline Hypertension"],
      currentMedications: ["Levothyroxine 50mcg"],
      possibleConditions: [
        { name: "arrhythmia", score: 0.67, recommendedSpecialization: "Cardiologist" },
        { name: "hyperthyroidism", score: 0.21, recommendedSpecialization: "General Physician" },
      ],
      specialistReason: "Recurrent palpitations with dizziness in a patient with thyroid/BP history warrant urgent ECG & cardiology review.",
      summary: "5-day intermittent palpitations and postural lightheadedness.",
      explanation: "Urgent cardiology assessment advised for 12-lead ECG and thyroid correlation.",
      createdAt: daysAgo(0, 9, 30),
    },
    {
      key: "vikram_emergency_chest",
      patientUser: pVikram,
      verifier: dCardioUser,
      title: "Acute Crushing Chest Pain & Sweating",
      chiefComplaint: "Sudden tight chest pressure spreading to left shoulder with cold sweat",
      language: "en",
      duration: "45 minutes",
      severityScore: 9,
      urgency: URGENCY_LEVELS.EMERGENCY,
      recommendedSpecialization: "Cardiologist",
      alternativeSpecialization: "General Physician",
      symptoms: ["sharp_chest_pain", "chest_tightness", "sweating", "shortness_of_breath"],
      deniedSymptoms: [],
      relevantHistory: ["Dyslipidemia", "Pre-diabetes"],
      currentMedications: ["Atorvastatin 10mg"],
      redFlags: [
        { code: "RF_CHEST_RADIATING", label: "Chest pressure radiating to arm/shoulder with diaphoresis" },
      ],
      possibleConditions: [
        { name: "acute coronary syndrome risk", score: 0.88, recommendedSpecialization: "Cardiologist" },
        { name: "angina", score: 0.1, recommendedSpecialization: "Cardiologist" },
      ],
      specialistReason: "Deterministic emergency red-flag rule triggered: immediate ED/Cardiac ICU triage required.",
      summary: "Acute central chest pressure with diaphoresis and left-arm radiation.",
      explanation: "EMERGENCY safety engine escalated immediately before ML completion.",
      createdAt: daysAgo(0, 8, 15),
    },
    {
      key: "kabir_gerd",
      patientUser: pKabir,
      verifier: dGpUser,
      doctorVerified: true,
      title: "Acid Reflux & Chest Burning",
      chiefComplaint: "Khana khane ke baad seene mein jalan aur khatti dakaar 1 week se",
      language: "hi-en",
      duration: "7 days",
      severityScore: 4,
      urgency: URGENCY_LEVELS.ROUTINE,
      recommendedSpecialization: "Gastroenterologist",
      alternativeSpecialization: "General Physician",
      symptoms: ["heartburn", "burning_abdominal_pain", "regurgitation"],
      deniedSymptoms: ["shortness_of_breath", "radiating_pain"],
      relevantHistory: ["GERD"],
      currentMedications: ["Pantoprazole 40mg"],
      possibleConditions: [
        { name: "gerd", score: 0.84, recommendedSpecialization: "Gastroenterologist" },
        { name: "gastritis", score: 0.13, recommendedSpecialization: "Gastroenterologist" },
      ],
      specialistReason: "Post-prandial reflux symptoms without cardiac red flags point to Gastroenterologist.",
      summary: "7-day reflux and sour eructation responding partially to PPI.",
      explanation: "Routine GI review advised for endoscopy consideration and lifestyle tuning.",
      createdAt: daysAgo(2, 15, 20),
    },
    {
      key: "anjali_vertigo",
      patientUser: pAnjali,
      verifier: dNeuroUser,
      title: "Morning Vertigo & Neck Stiffness",
      chiefComplaint: "Sar ghoomna aur subah uthte hi balance bigadna 3 din se",
      language: "hi-en",
      duration: "3 days",
      severityScore: 6,
      urgency: URGENCY_LEVELS.URGENT,
      recommendedSpecialization: "Neurologist",
      alternativeSpecialization: "ENT Specialist",
      symptoms: ["dizziness", "neck_pain", "nausea"],
      deniedSymptoms: ["fainting", "weakness"],
      relevantHistory: ["Migraine", "Iron Deficiency Anemia"],
      currentMedications: ["Iron + Folic Acid"],
      possibleConditions: [
        { name: "benign paroxysmal positional vertigo", score: 0.69, recommendedSpecialization: "Neurologist" },
        { name: "vestibular migraine", score: 0.24, recommendedSpecialization: "Neurologist" },
      ],
      specialistReason: "Positional vertigo in a patient with migraine history aligns with Neurology / ENT evaluation.",
      summary: "3-day positional dizziness and nausea without focal neurological deficits.",
      explanation: "Prompt Neurology evaluation recommended alongside hemoglobin recheck.",
      createdAt: daysAgo(3, 11, 5),
    },
    {
      key: "ramesh_foot_diabetes",
      patientUser: pRamesh,
      verifier: dGpUser,
      title: "Tingling Feet & Frequent Thirst",
      chiefComplaint: "Numbness and pins-and-needles sensation in both feet with excessive thirst",
      language: "en",
      duration: "3 weeks",
      severityScore: 5,
      urgency: URGENCY_LEVELS.ROUTINE,
      recommendedSpecialization: "General Physician",
      alternativeSpecialization: "Neurologist",
      symptoms: ["paresthesia", "fatigue", "polyuria"],
      deniedSymptoms: ["chest_pain"],
      relevantHistory: ["Type 2 Diabetes Mellitus", "Hypertension"],
      currentMedications: ["Metformin 500mg BID", "Telmisartan 40mg"],
      possibleConditions: [
        { name: "diabetic neuropathy", score: 0.76, recommendedSpecialization: "Neurologist" },
        { name: "hyperglycemia", score: 0.19, recommendedSpecialization: "General Physician" },
      ],
      specialistReason: "Bilateral foot paresthesia and thirst in known diabetes need glycemic review and neuropathy screen.",
      summary: "3-week progressive stocking-pattern tingling with suboptimal glycemic control.",
      explanation: "Correlate with recent HbA1c and Vitamin B12 laboratory report.",
      createdAt: daysAgo(5, 13, 45),
    },
    {
      key: "sneha_sinus",
      patientUser: pSneha,
      verifier: dGpUser,
      title: "Facial Sinus Pressure & Blocked Nose",
      chiefComplaint: "Forehead heaviness, blocked nose, and mild ear fullness for 6 days",
      language: "en",
      duration: "6 days",
      severityScore: 4,
      urgency: URGENCY_LEVELS.ROUTINE,
      recommendedSpecialization: "ENT Specialist",
      alternativeSpecialization: "General Physician",
      symptoms: ["nasal_congestion", "ear_pain", "headache"],
      deniedSymptoms: ["fever", "shortness_of_breath"],
      relevantHistory: ["Allergic Rhinitis"],
      currentMedications: ["Cetirizine 10mg"],
      possibleConditions: [
        { name: "acute sinusitis", score: 0.8, recommendedSpecialization: "ENT Specialist" },
        { name: "allergic rhinitis", score: 0.15, recommendedSpecialization: "ENT Specialist" },
      ],
      specialistReason: "Sinus pressure, nasal congestion, and ear fullness match ENT Specialist.",
      summary: "6-day rhinosinusitis flare in a patient with allergic rhinitis.",
      explanation: "Routine ENT examination advised to evaluate nasal mucosa and eustachian tube.",
      createdAt: daysAgo(6, 16, 0),
    },
    {
      key: "meenakshi_pelvic",
      patientUser: pMeenakshi,
      verifier: dGpUser,
      title: "Lower Abdominal Cramps & Fatigue",
      chiefComplaint: "Irregular cycle with persistent lower pelvic cramping and weakness",
      language: "en",
      duration: "2 weeks",
      severityScore: 5,
      urgency: URGENCY_LEVELS.ROUTINE,
      recommendedSpecialization: "Gynecologist",
      alternativeSpecialization: "General Physician",
      symptoms: ["pelvic_pain", "fatigue"],
      deniedSymptoms: ["fever", "vomiting"],
      relevantHistory: ["PCOS", "Vitamin D Deficiency"],
      currentMedications: ["Vitamin D3 60000 IU weekly"],
      possibleConditions: [
        { name: "polycystic ovary syndrome", score: 0.77, recommendedSpecialization: "Gynecologist" },
        { name: "dysmenorrhea", score: 0.18, recommendedSpecialization: "Gynecologist" },
      ],
      specialistReason: "Pelvic cramps and cycle irregularity in PCOS history match Gynecologist.",
      summary: "2-week lower pelvic discomfort and fatigue.",
      explanation: "Gynecology consultation with pelvic ultrasound review recommended.",
      createdAt: daysAgo(2, 10, 0),
    },
    {
      key: "kabir_skin_rash",
      patientUser: pKabir,
      verifier: dGpUser,
      title: "Itchy Red Patches on Forearms",
      chiefComplaint: "Lal daane aur bahut khujli ho rahi hai dono haatho par 5 din se",
      language: "hi-en",
      duration: "5 days",
      severityScore: 3,
      urgency: URGENCY_LEVELS.SELF_CARE,
      recommendedSpecialization: "Dermatologist",
      alternativeSpecialization: "General Physician",
      symptoms: ["skin_rash", "itching_of_skin"],
      deniedSymptoms: ["shortness_of_breath", "fever"],
      relevantHistory: [],
      currentMedications: [],
      possibleConditions: [
        { name: "contact dermatitis", score: 0.71, recommendedSpecialization: "Dermatologist" },
        { name: "eczema", score: 0.21, recommendedSpecialization: "Dermatologist" },
      ],
      specialistReason: "Localized pruritic rash without systemic symptoms aligns with Dermatologist.",
      summary: "5-day itchy erythematous patches on forearms without airway swelling.",
      explanation: "Mild dermatitis — avoid harsh soaps; book Dermatologist if spreading.",
      createdAt: daysAgo(1, 18, 30),
    },
    {
      key: "anjali_emergency_neuro",
      patientUser: pAnjali,
      verifier: dNeuroUser,
      title: "Sudden Severe Headache & Vision Blur",
      chiefComplaint: "Sudden worst headache of life with blurred vision and numbness in left hand",
      language: "en",
      duration: "1 hour",
      severityScore: 10,
      urgency: URGENCY_LEVELS.EMERGENCY,
      recommendedSpecialization: "Neurologist",
      alternativeSpecialization: "General Physician",
      symptoms: ["headache", "diminished_vision", "paresthesia"],
      deniedSymptoms: [],
      relevantHistory: ["Migraine"],
      currentMedications: [],
      redFlags: [
        { code: "RF_NEURO_THUNDERCLAP", label: "Sudden focal numbness + vision blur with severe headache" },
      ],
      possibleConditions: [
        { name: "acute cerebrovascular screening", score: 0.85, recommendedSpecialization: "Neurologist" },
      ],
      specialistReason: "Neurological emergency red flags detected — immediate ED neuroimaging required.",
      summary: "Sudden severe headache with visual blurring and left hand paresthesia.",
      explanation: "Safety engine flagged potential stroke/TIA warning signs.",
      createdAt: daysAgo(5, 19, 10),
    },
    {
      key: "ramesh_urgent_ortho",
      patientUser: pRamesh,
      verifier: dGpUser,
      title: "Lower Back Pain Radiating to Leg",
      chiefComplaint: "Severe lower back stiffness shooting down right leg after lifting weight",
      language: "en",
      duration: "2 days",
      severityScore: 7,
      urgency: URGENCY_LEVELS.URGENT,
      recommendedSpecialization: "Orthopedist",
      alternativeSpecialization: "Neurologist",
      symptoms: ["back_pain", "joint_pain", "paresthesia"],
      deniedSymptoms: ["fever"],
      relevantHistory: ["Type 2 Diabetes Mellitus"],
      currentMedications: ["Metformin 500mg BID"],
      possibleConditions: [
        { name: "sciatica", score: 0.79, recommendedSpecialization: "Orthopedist" },
        { name: "lumbar disc herniation", score: 0.16, recommendedSpecialization: "Orthopedist" },
      ],
      specialistReason: "Radicular back pain warrants urgent Orthopedist assessment.",
      summary: "2-day acute lumbar pain radiating down the right leg.",
      explanation: "Avoid heavy lifting; clinical spine examination advised promptly.",
      createdAt: daysAgo(3, 16, 45),
    },
  ];

  // If viveksingh@gmail.com is registered, also give them 3 presentation triage reports!
  if (ownerUser) {
    triageSpecs.push(
      {
        key: "owner_chest_cough",
        patientUser: ownerUser,
        verifier: dCardioUser,
        title: "Seasonal Wheezing & Shortness of Breath",
        chiefComplaint: "2 din se halka chest tightness aur sardi-khansi ke saath thakan",
        language: "hi-en",
        duration: "2 days",
        severityScore: 5,
        urgency: URGENCY_LEVELS.URGENT,
        recommendedSpecialization: "Pulmonologist",
        alternativeSpecialization: "General Physician",
        symptoms: ["cough", "chest_tightness", "shortness_of_breath", "fatigue"],
        deniedSymptoms: ["fever"],
        relevantHistory: ["Dust Allergy"],
        currentMedications: ["Montelukast + Levocetirizine"],
        possibleConditions: [
          { name: "allergic bronchitis", score: 0.76, recommendedSpecialization: "Pulmonologist" },
          { name: "asthma", score: 0.18, recommendedSpecialization: "Pulmonologist" },
        ],
        specialistReason: "Chest tightness with airway cough aligns with Pulmonologist evaluation.",
        summary: "2-day cough, mild chest tightness, and fatigue triggered by dust exposure.",
        explanation: "Recommended prompt pulmonary review and spirometry baseline.",
        createdAt: daysAgo(1, 14, 15),
      },
      {
        key: "owner_migraine",
        patientUser: ownerUser,
        verifier: dNeuroUser,
        doctorVerified: true,
        title: "Screen-Strain Headache & Eye Fatigue",
        chiefComplaint: "Continuous forehead headache and eye strain after late-night coding",
        language: "en",
        duration: "24 hours",
        severityScore: 4,
        urgency: URGENCY_LEVELS.ROUTINE,
        recommendedSpecialization: "Neurologist",
        alternativeSpecialization: "Ophthalmologist",
        symptoms: ["headache", "pain_in_eye", "fatigue"],
        deniedSymptoms: ["nausea", "vomiting"],
        relevantHistory: [],
        currentMedications: [],
        possibleConditions: [
          { name: "tension headache", score: 0.81, recommendedSpecialization: "Neurologist" },
          { name: "digital eye strain", score: 0.14, recommendedSpecialization: "Ophthalmologist" },
        ],
        specialistReason: "Bilateral frontal headache with eye fatigue fits Tension Headache / Ophthalmic check.",
        summary: "24-hour digital eye strain and tension-pattern headache.",
        explanation: "Routine clinical correlation recommended if visual blur persists.",
        createdAt: daysAgo(31, 16, 20),
      },
      {
        key: "owner_selfcare",
        patientUser: ownerUser,
        verifier: dGpUser,
        doctorVerified: true,
        title: "Mild Throat Irritation & Hydration Check",
        chiefComplaint: "Subah uthne par halka gala sukhna aur body ache",
        language: "hi-en",
        duration: "1 day",
        severityScore: 2,
        urgency: URGENCY_LEVELS.SELF_CARE,
        recommendedSpecialization: "General Physician",
        alternativeSpecialization: "ENT Specialist",
        symptoms: ["sore_throat", "fatigue"],
        deniedSymptoms: ["fever", "shortness_of_breath"],
        relevantHistory: [],
        currentMedications: [],
        possibleConditions: [
          { name: "viral pharyngitis", score: 0.75, recommendedSpecialization: "General Physician" },
        ],
        specialistReason: "Self-limiting upper airway irritation without red flags.",
        summary: "1-day mild sore throat and fatigue.",
        explanation: "Warm saline gargles and rest advised; monitor temperature.",
        createdAt: daysAgo(60, 11, 0),
      }
    );
  }

  const triageMap = new Map();
  let triageCreatedCount = 0;
  for (const item of triageSpecs) {
    if (!item.patientUser) continue;
    const res = await upsertTriageCase({
      patientUser: item.patientUser,
      doctorVerifierUser: item.verifier,
      item,
    });
    triageMap.set(item.key, res);
    if (res.created) triageCreatedCount += 1;
  }
  console.log(`[seed] Triage cases ready (${triageCreatedCount} newly created, ${triageSpecs.length} total specs).`);

  // 4. Seed Rich OCR Medical Lab Reports (CBC, Lipid, Thyroid, HbA1c, LFT, KFT, Vitamins, Iron, Cardiac, Spirometry)
  const reportSpecs = [
    {
      patientUser: pDemo,
      triageSessionId: triageMap.get("demo_asthma")?.session?._id || null,
      originalFileName: "CBC_Sample_Report.png",
      panelType: "CBC",
      reportDate: pastWeekdayIso(6),
      labInfo: { lab_name: "Dr. Lal PathLabs — Bengaluru", accreditation: "NABL Certified" },
      createdAt: daysAgo(6),
      recommendedSpecialists: ["General Physician"],
      tests: [
        { test_name: "Hemoglobin", value: 14.2, unit: "g/dL", reference_range: "13.5 - 17.5", ref_low: 13.5, ref_high: 17.5, status: "normal", ocr_confidence: 0.98 },
        { test_name: "WBC Count", value: 8400, unit: "/uL", reference_range: "4000 - 11000", ref_low: 4000, ref_high: 11000, status: "normal", ocr_confidence: 0.96 },
        { test_name: "Platelets", value: 245000, unit: "/uL", reference_range: "150000 - 450000", ref_low: 150000, ref_high: 450000, status: "normal", ocr_confidence: 0.95 },
        { test_name: "RBC Count", value: 4.9, unit: "mill/uL", reference_range: "4.5 - 5.9", ref_low: 4.5, ref_high: 5.9, status: "normal", ocr_confidence: 0.94 },
        { test_name: "Hematocrit (PCV)", value: 42.5, unit: "%", reference_range: "40.0 - 50.0", ref_low: 40.0, ref_high: 50.0, status: "normal", ocr_confidence: 0.95 },
      ],
    },
    {
      patientUser: pDemo,
      triageSessionId: triageMap.get("demo_asthma")?.session?._id || null,
      originalFileName: "Lipid_Profile_Cardiac_Panel.pdf",
      panelType: "LIPID_PROFILE",
      reportDate: pastWeekdayIso(4),
      labInfo: { lab_name: "Metropolis Healthcare", accreditation: "NABL / CAP" },
      createdAt: daysAgo(4),
      recommendedSpecialists: ["Cardiologist", "General Physician"],
      tests: [
        { test_name: "Total Cholesterol", value: 232, unit: "mg/dL", reference_range: "120 - 200", ref_low: 120, ref_high: 200, status: "high", ocr_confidence: 0.97 },
        { test_name: "LDL Cholesterol", value: 154, unit: "mg/dL", reference_range: "0 - 100", ref_low: 0, ref_high: 100, status: "high", ocr_confidence: 0.96 },
        { test_name: "HDL Cholesterol", value: 36, unit: "mg/dL", reference_range: "40 - 60", ref_low: 40, ref_high: 60, status: "low", ocr_confidence: 0.95 },
        { test_name: "Triglycerides", value: 192, unit: "mg/dL", reference_range: "30 - 150", ref_low: 30, ref_high: 150, status: "high", ocr_confidence: 0.96 },
      ],
    },
    {
      patientUser: pDemo,
      originalFileName: "Thyroid_Function_TSH_T3_T4.pdf",
      panelType: "THYROID",
      reportDate: pastWeekdayIso(10),
      labInfo: { lab_name: "Thyrocare Aarogyam Center", accreditation: "ISO 9001" },
      createdAt: daysAgo(10),
      recommendedSpecialists: ["General Physician"],
      tests: [
        { test_name: "TSH (Ultra-sensitive)", value: 6.8, unit: "uIU/mL", reference_range: "0.4 - 4.2", ref_low: 0.4, ref_high: 4.2, status: "high", ocr_confidence: 0.97 },
        { test_name: "Free T4", value: 0.78, unit: "ng/dL", reference_range: "0.8 - 1.8", ref_low: 0.8, ref_high: 1.8, status: "low", ocr_confidence: 0.94 },
        { test_name: "Free T3", value: 2.9, unit: "pg/mL", reference_range: "2.3 - 4.2", ref_low: 2.3, ref_high: 4.2, status: "normal", ocr_confidence: 0.95 },
      ],
    },
    {
      patientUser: pDemo,
      originalFileName: "HbA1c_Fasting_Blood_Sugar.pdf",
      panelType: "BLOOD_SUGAR",
      reportDate: pastWeekdayIso(14),
      labInfo: { lab_name: "Apollo Diagnostics", accreditation: "NABL" },
      createdAt: daysAgo(14),
      recommendedSpecialists: ["General Physician"],
      tests: [
        { test_name: "HbA1c", value: 6.2, unit: "%", reference_range: "4.0 - 5.6", ref_low: 4.0, ref_high: 5.6, status: "high", ocr_confidence: 0.98 },
        { test_name: "Fasting Blood Glucose", value: 112, unit: "mg/dL", reference_range: "70 - 99", ref_low: 70, ref_high: 99, status: "high", ocr_confidence: 0.97 },
        { test_name: "Post-Prandial Glucose", value: 138, unit: "mg/dL", reference_range: "70 - 140", ref_low: 70, ref_high: 140, status: "normal", ocr_confidence: 0.95 },
      ],
    },
    {
      patientUser: pDemo,
      originalFileName: "Vitamin_D_B12_Wellness_Panel.pdf",
      panelType: "VITAMINS",
      reportDate: pastWeekdayIso(18),
      labInfo: { lab_name: "SRL Diagnostics", accreditation: "NABL" },
      createdAt: daysAgo(18),
      recommendedSpecialists: ["General Physician", "Orthopedist"],
      tests: [
        { test_name: "Vitamin D (25-OH)", value: 16.4, unit: "ng/mL", reference_range: "30 - 100", ref_low: 30, ref_high: 100, status: "low", ocr_confidence: 0.96 },
        { test_name: "Vitamin B12", value: 190, unit: "pg/mL", reference_range: "211 - 911", ref_low: 211, ref_high: 911, status: "low", ocr_confidence: 0.94 },
        { test_name: "Serum Calcium", value: 9.2, unit: "mg/dL", reference_range: "8.6 - 10.2", ref_low: 8.6, ref_high: 10.2, status: "normal", ocr_confidence: 0.97 },
      ],
    },
    {
      patientUser: pDemo,
      triageSessionId: triageMap.get("demo_asthma")?.session?._id || null,
      originalFileName: "Spirometry_Pulmonary_Summary.png",
      panelType: "OTHER",
      reportDate: pastWeekdayIso(2),
      labInfo: { lab_name: "BreatheWell Diagnostics", accreditation: "Pulmonary Lab" },
      createdAt: daysAgo(2),
      pendingVerification: true,
      recommendedSpecialists: ["Pulmonologist"],
      tests: [
        { test_name: "FEV1 (% Predicted)", value: 82, unit: "%", reference_range: "80 - 120", ref_low: 80, ref_high: 120, status: "normal", ocr_confidence: 0.91 },
        { test_name: "FVC (% Predicted)", value: 91, unit: "%", reference_range: "80 - 120", ref_low: 80, ref_high: 120, status: "normal", ocr_confidence: 0.9 },
        { test_name: "FEV1 / FVC Ratio", value: 0.72, unit: "ratio", reference_range: "0.75 - 0.85", ref_low: 0.75, ref_high: 0.85, status: "low", ocr_confidence: 0.88 },
      ],
    },
    {
      patientUser: pPriya,
      triageSessionId: triageMap.get("priya_palpitations")?.session?._id || null,
      originalFileName: "Priya_Thyroid_Cardiac_Markers.pdf",
      panelType: "THYROID",
      reportDate: pastWeekdayIso(2),
      labInfo: { lab_name: "Aster Labs Kochi", accreditation: "NABL" },
      createdAt: daysAgo(2),
      recommendedSpecialists: ["Cardiologist", "General Physician"],
      tests: [
        { test_name: "TSH", value: 0.21, unit: "uIU/mL", reference_range: "0.4 - 4.2", ref_low: 0.4, ref_high: 4.2, status: "low", ocr_confidence: 0.97 },
        { test_name: "Free T4", value: 2.1, unit: "ng/dL", reference_range: "0.8 - 1.8", ref_low: 0.8, ref_high: 1.8, status: "high", ocr_confidence: 0.95 },
        { test_name: "Potassium (K+)", value: 4.1, unit: "mEq/L", reference_range: "3.5 - 5.1", ref_low: 3.5, ref_high: 5.1, status: "normal", ocr_confidence: 0.98 },
      ],
    },
    {
      patientUser: pVikram,
      triageSessionId: triageMap.get("vikram_emergency_chest")?.session?._id || null,
      originalFileName: "Vikram_Lipid_Troponin_Screen.pdf",
      panelType: "LIPID_PROFILE",
      reportDate: pastWeekdayIso(1),
      labInfo: { lab_name: "Kokilaben Heart Diagnostics", accreditation: "CAP / NABL" },
      createdAt: daysAgo(1),
      recommendedSpecialists: ["Cardiologist"],
      tests: [
        { test_name: "LDL Cholesterol", value: 178, unit: "mg/dL", reference_range: "0 - 100", ref_low: 0, ref_high: 100, status: "high", ocr_confidence: 0.97 },
        { test_name: "Total Cholesterol", value: 256, unit: "mg/dL", reference_range: "120 - 200", ref_low: 120, ref_high: 200, status: "high", ocr_confidence: 0.96 },
        { test_name: "Triglycerides", value: 240, unit: "mg/dL", reference_range: "30 - 150", ref_low: 30, ref_high: 150, status: "high", ocr_confidence: 0.95 },
        { test_name: "hs-CRP", value: 4.8, unit: "mg/L", reference_range: "0 - 3.0", ref_low: 0, ref_high: 3.0, status: "high", ocr_confidence: 0.94 },
      ],
    },
    {
      patientUser: pRamesh,
      triageSessionId: triageMap.get("ramesh_foot_diabetes")?.session?._id || null,
      originalFileName: "Ramesh_Diabetes_KFT_Panel.pdf",
      panelType: "KFT",
      reportDate: pastWeekdayIso(3),
      labInfo: { lab_name: "Sterling Accuris Ahmedabad", accreditation: "NABL" },
      createdAt: daysAgo(3),
      recommendedSpecialists: ["General Physician", "Neurologist"],
      tests: [
        { test_name: "HbA1c", value: 7.8, unit: "%", reference_range: "4.0 - 5.6", ref_low: 4.0, ref_high: 5.6, status: "high", ocr_confidence: 0.98 },
        { test_name: "Fasting Glucose", value: 162, unit: "mg/dL", reference_range: "70 - 99", ref_low: 70, ref_high: 99, status: "high", ocr_confidence: 0.97 },
        { test_name: "Serum Creatinine", value: 1.15, unit: "mg/dL", reference_range: "0.7 - 1.3", ref_low: 0.7, ref_high: 1.3, status: "normal", ocr_confidence: 0.96 },
        { test_name: "eGFR", value: 74, unit: "mL/min", reference_range: "60 - 120", ref_low: 60, ref_high: 120, status: "normal", ocr_confidence: 0.94 },
      ],
    },
    {
      patientUser: pKabir,
      triageSessionId: triageMap.get("kabir_gerd")?.session?._id || null,
      originalFileName: "Kabir_LFT_Liver_Panel.pdf",
      panelType: "LFT",
      reportDate: pastWeekdayIso(5),
      labInfo: { lab_name: "Max Lab New Delhi", accreditation: "NABL" },
      createdAt: daysAgo(5),
      recommendedSpecialists: ["Gastroenterologist"],
      tests: [
        { test_name: "ALT (SGPT)", value: 58, unit: "U/L", reference_range: "7 - 45", ref_low: 7, ref_high: 45, status: "high", ocr_confidence: 0.97 },
        { test_name: "AST (SGOT)", value: 44, unit: "U/L", reference_range: "8 - 40", ref_low: 8, ref_high: 40, status: "high", ocr_confidence: 0.96 },
        { test_name: "Total Bilirubin", value: 0.9, unit: "mg/dL", reference_range: "0.2 - 1.2", ref_low: 0.2, ref_high: 1.2, status: "normal", ocr_confidence: 0.97 },
      ],
    },
    {
      patientUser: pAnjali,
      triageSessionId: triageMap.get("anjali_vertigo")?.session?._id || null,
      originalFileName: "Anjali_Anemia_Iron_CBC.pdf",
      panelType: "CBC",
      reportDate: pastWeekdayIso(4),
      labInfo: { lab_name: "Medanta Diagnostics Lucknow", accreditation: "NABL" },
      createdAt: daysAgo(4),
      recommendedSpecialists: ["General Physician", "Neurologist"],
      tests: [
        { test_name: "Hemoglobin", value: 9.8, unit: "g/dL", reference_range: "12.0 - 15.5", ref_low: 12.0, ref_high: 15.5, status: "low", ocr_confidence: 0.98 },
        { test_name: "Serum Ferritin", value: 11, unit: "ng/mL", reference_range: "15 - 150", ref_low: 15, ref_high: 150, status: "low", ocr_confidence: 0.95 },
        { test_name: "MCV", value: 74, unit: "fL", reference_range: "80 - 100", ref_low: 80, ref_high: 100, status: "low", ocr_confidence: 0.94 },
      ],
    },
    {
      patientUser: pMeenakshi,
      triageSessionId: triageMap.get("meenakshi_pelvic")?.session?._id || null,
      originalFileName: "Meenakshi_Hormone_VitaminD.pdf",
      panelType: "VITAMINS",
      reportDate: pastWeekdayIso(2),
      labInfo: { lab_name: "Neuberg Ehrlich Labs", accreditation: "NABL" },
      createdAt: daysAgo(2),
      recommendedSpecialists: ["Gynecologist"],
      tests: [
        { test_name: "Vitamin D (25-OH)", value: 14.2, unit: "ng/mL", reference_range: "30 - 100", ref_low: 30, ref_high: 100, status: "low", ocr_confidence: 0.96 },
        { test_name: "TSH", value: 3.1, unit: "uIU/mL", reference_range: "0.4 - 4.2", ref_low: 0.4, ref_high: 4.2, status: "normal", ocr_confidence: 0.97 },
      ],
    },
  ];

  if (ownerUser) {
    reportSpecs.push(
      {
        patientUser: ownerUser,
        triageSessionId: triageMap.get("owner_chest_cough")?.session?._id || null,
        originalFileName: "Vivek_CBC_Wellness_Report.pdf",
        panelType: "CBC",
        reportDate: pastWeekdayIso(3),
        labInfo: { lab_name: "Dr. Lal PathLabs — New Delhi", accreditation: "NABL Certified" },
        createdAt: daysAgo(3),
        recommendedSpecialists: ["General Physician"],
        tests: [
          { test_name: "Hemoglobin", value: 14.8, unit: "g/dL", reference_range: "13.5 - 17.5", ref_low: 13.5, ref_high: 17.5, status: "normal", ocr_confidence: 0.98 },
          { test_name: "WBC Count", value: 7600, unit: "/uL", reference_range: "4000 - 11000", ref_low: 4000, ref_high: 11000, status: "normal", ocr_confidence: 0.97 },
          { test_name: "Platelets", value: 262000, unit: "/uL", reference_range: "150000 - 450000", ref_low: 150000, ref_high: 450000, status: "normal", ocr_confidence: 0.96 },
        ],
      },
      {
        patientUser: ownerUser,
        originalFileName: "Vivek_Lipid_Metabolic_Panel.pdf",
        panelType: "LIPID_PROFILE",
        reportDate: pastWeekdayIso(8),
        labInfo: { lab_name: "Apollo Diagnostics", accreditation: "NABL" },
        createdAt: daysAgo(8),
        recommendedSpecialists: ["Cardiologist", "General Physician"],
        tests: [
          { test_name: "Total Cholesterol", value: 184, unit: "mg/dL", reference_range: "120 - 200", ref_low: 120, ref_high: 200, status: "normal", ocr_confidence: 0.97 },
          { test_name: "LDL Cholesterol", value: 112, unit: "mg/dL", reference_range: "0 - 100", ref_low: 0, ref_high: 100, status: "high", ocr_confidence: 0.95 },
          { test_name: "HDL Cholesterol", value: 48, unit: "mg/dL", reference_range: "40 - 60", ref_low: 40, ref_high: 60, status: "normal", ocr_confidence: 0.96 },
          { test_name: "Triglycerides", value: 124, unit: "mg/dL", reference_range: "30 - 150", ref_low: 30, ref_high: 150, status: "normal", ocr_confidence: 0.95 },
        ],
      },
      {
        patientUser: ownerUser,
        originalFileName: "Vivek_Vitamin_D_B12_Panel.pdf",
        panelType: "VITAMINS",
        reportDate: pastWeekdayIso(12),
        labInfo: { lab_name: "SRL Diagnostics", accreditation: "NABL" },
        createdAt: daysAgo(12),
        recommendedSpecialists: ["General Physician"],
        tests: [
          { test_name: "Vitamin D (25-OH)", value: 21.5, unit: "ng/mL", reference_range: "30 - 100", ref_low: 30, ref_high: 100, status: "low", ocr_confidence: 0.96 },
          { test_name: "Vitamin B12", value: 340, unit: "pg/mL", reference_range: "211 - 911", ref_low: 211, ref_high: 911, status: "normal", ocr_confidence: 0.95 },
        ],
      },
      {
        patientUser: ownerUser,
        originalFileName: "Vivek_Thyroid_Screen_Pending.png",
        panelType: "THYROID",
        reportDate: pastWeekdayIso(1),
        labInfo: { lab_name: "Thyrocare Center", accreditation: "ISO 9001" },
        createdAt: daysAgo(1),
        pendingVerification: true,
        recommendedSpecialists: ["General Physician"],
        tests: [
          { test_name: "TSH", value: 2.8, unit: "uIU/mL", reference_range: "0.4 - 4.2", ref_low: 0.4, ref_high: 4.2, status: "normal", ocr_confidence: 0.92 },
          { test_name: "Free T4", value: 1.25, unit: "ng/dL", reference_range: "0.8 - 1.8", ref_low: 0.8, ref_high: 1.8, status: "normal", ocr_confidence: 0.9 },
        ],
      }
    );
  }

  let reportsCreatedCount = 0;
  for (const r of reportSpecs) {
    if (!r.patientUser) continue;
    const res = await upsertMedicalReport(r);
    if (res.created) reportsCreatedCount += 1;
  }
  console.log(`[seed] Medical reports ready (${reportsCreatedCount} newly created, ${reportSpecs.length} total specs).`);

  // 5. Seed Rich Appointments & Consultation Notes (Doctor Priority Queue + Multi-Specialist Visits)
  const f1 = upcomingWeekdayIso(1);
  const f2 = upcomingWeekdayIso(2);
  const f3 = upcomingWeekdayIso(3);
  const f4 = upcomingWeekdayIso(4);
  const p3 = pastWeekdayIso(3);
  const p5 = pastWeekdayIso(5);
  const p8 = pastWeekdayIso(8);
  const p12 = pastWeekdayIso(12);

  const aptSpecs = [
    // --- Dr. Meera Iyer (doctor.demo@gmail.com) rich priority queue ---
    {
      patientUser: pDemo,
      doctorProfile: dCardioDemo,
      date: f2,
      slot: "10:00 AM",
      status: APPOINTMENT_STATUS.CONFIRMED,
      triageKey: "demo_asthma",
      urgency: URGENCY_LEVELS.URGENT,
      chiefComplaint: "Mujhe 4 din se dry cough aur raat mein wheezing aur chest tightness hai",
      note: {
        aiSummaryVerified: false,
        diagnosisNotes: "Pre-consultation review queued for upcoming visit.",
        followUpPlan: "Review spirometry report and auscultation during appointment.",
      },
    },
    {
      patientUser: pVikram,
      doctorProfile: dCardioDemo,
      date: f1,
      slot: "09:00 AM",
      status: APPOINTMENT_STATUS.CONFIRMED,
      triageKey: "vikram_emergency_chest",
      urgency: URGENCY_LEVELS.EMERGENCY,
      chiefComplaint: "Post-ED cardiac follow-up: acute chest pressure & elevated LDL/hs-CRP",
      note: {
        aiSummaryVerified: false,
        diagnosisNotes: "Priority post-emergency cardiac triage review pending ECG/Echo comparison.",
        followUpPlan: "Evaluate statin titration, serial troponin clearance, and stress echo.",
      },
    },
    {
      patientUser: pPriya,
      doctorProfile: dCardioDemo,
      date: f1,
      slot: "10:30 AM",
      status: APPOINTMENT_STATUS.BOOKED,
      triageKey: "priya_palpitations",
      urgency: URGENCY_LEVELS.URGENT,
      chiefComplaint: "Intermittent palpitations with dizziness and suppressed TSH",
    },
    {
      patientUser: pRamesh,
      doctorProfile: dCardioDemo,
      date: f3,
      slot: "11:30 AM",
      status: APPOINTMENT_STATUS.CONFIRMED,
      triageKey: "ramesh_foot_diabetes",
      urgency: URGENCY_LEVELS.ROUTINE,
      chiefComplaint: "Hypertension + Type 2 Diabetes cardiovascular risk review",
    },
    {
      patientUser: pAnjali,
      doctorProfile: dCardioDemo,
      date: f3,
      slot: "03:00 PM",
      status: APPOINTMENT_STATUS.BOOKED,
      triageKey: "anjali_vertigo",
      urgency: URGENCY_LEVELS.ROUTINE,
      chiefComplaint: "Postural dizziness and anemia cardiac screening",
    },
    {
      patientUser: pKabir,
      doctorProfile: dCardioDemo,
      date: p8,
      slot: "04:00 PM",
      status: APPOINTMENT_STATUS.COMPLETED,
      triageKey: "kabir_gerd",
      urgency: URGENCY_LEVELS.ROUTINE,
      chiefComplaint: "Epigastric burning vs atypical angina rule-out",
      note: {
        aiSummaryVerified: true,
        diagnosisNotes: "12-lead ECG normal sinus rhythm; pain reproducible with reflux. Referred to GI.",
        followUpPlan: "Continue PPI for 4 weeks; avoid late meals.",
      },
    },
    {
      patientUser: pPriya,
      doctorProfile: dCardioDemo,
      date: p12,
      slot: "09:30 AM",
      status: APPOINTMENT_STATUS.COMPLETED,
      triageKey: "priya_palpitations",
      urgency: URGENCY_LEVELS.ROUTINE,
      chiefComplaint: "Baseline BP and lipid wellness review",
      note: {
        aiSummaryVerified: true,
        diagnosisNotes: "BP 134/84 mmHg; mild tachycardia noted. Advised thyroid panel correlation.",
        followUpPlan: "Review Free T4 / TSH results at follow-up.",
      },
    },

    // --- Additional Patient Demo (Aarav Sharma) multi-specialist visits ---
    {
      patientUser: pDemo,
      doctorProfile: dPulmo,
      date: f1,
      slot: "11:00 AM",
      status: APPOINTMENT_STATUS.CONFIRMED,
      triageKey: "demo_asthma",
      urgency: URGENCY_LEVELS.URGENT,
      chiefComplaint: "Nocturnal wheezing and Spirometry FEV1/FVC review",
    },
    {
      patientUser: pDemo,
      doctorProfile: dNeuro,
      date: p5,
      slot: "02:30 PM",
      status: APPOINTMENT_STATUS.COMPLETED,
      triageKey: "demo_migraine",
      urgency: URGENCY_LEVELS.ROUTINE,
      chiefComplaint: "Throbbing right-sided headache with light sensitivity and mild nausea",
      note: {
        aiSummaryVerified: true,
        diagnosisNotes: "Episodic migraine without aura; cranial nerve exam intact.",
        followUpPlan: "Maintain trigger & sleep diary; rescue sumatriptan PRN; review in 6 weeks.",
      },
    },
    {
      patientUser: pDemo,
      doctorProfile: dGastro,
      date: p12,
      slot: "12:00 PM",
      status: APPOINTMENT_STATUS.COMPLETED,
      triageKey: "demo_gastritis_old",
      urgency: URGENCY_LEVELS.ROUTINE,
      chiefComplaint: "Burning upper stomach discomfort after spicy food for 3 days",
      note: {
        aiSummaryVerified: true,
        diagnosisNotes: "Acute dietary gastritis without alarm features.",
        followUpPlan: "2-week morning PPI course + bland diet; return if dysphagia develops.",
      },
    },
    {
      patientUser: pDemo,
      doctorProfile: dGp,
      date: p8,
      slot: "05:00 PM",
      status: APPOINTMENT_STATUS.CANCELLED,
      triageKey: "demo_viral_old",
      urgency: URGENCY_LEVELS.SELF_CARE,
      chiefComplaint: "Mild sore throat and fatigue (resolved prior to visit)",
    },

    // --- Visits across remaining specializations ---
    {
      patientUser: pKabir,
      doctorProfile: dGastro,
      date: f2,
      slot: "04:00 PM",
      status: APPOINTMENT_STATUS.CONFIRMED,
      triageKey: "kabir_gerd",
      urgency: URGENCY_LEVELS.ROUTINE,
      chiefComplaint: "Refractory GERD + mild SGPT elevation follow-up",
    },
    {
      patientUser: pKabir,
      doctorProfile: dDerm,
      date: f4,
      slot: "11:30 AM",
      status: APPOINTMENT_STATUS.BOOKED,
      triageKey: "kabir_skin_rash",
      urgency: URGENCY_LEVELS.SELF_CARE,
      chiefComplaint: "Pruritic erythematous forearm rash evaluation",
    },
    {
      patientUser: pAnjali,
      doctorProfile: dNeuro,
      date: f1,
      slot: "03:30 PM",
      status: APPOINTMENT_STATUS.CONFIRMED,
      triageKey: "anjali_vertigo",
      urgency: URGENCY_LEVELS.URGENT,
      chiefComplaint: "Positional vertigo, neck stiffness, and anemia correlation",
    },
    {
      patientUser: pRamesh,
      doctorProfile: dOrtho,
      date: f2,
      slot: "10:30 AM",
      status: APPOINTMENT_STATUS.CONFIRMED,
      triageKey: "ramesh_urgent_ortho",
      urgency: URGENCY_LEVELS.URGENT,
      chiefComplaint: "Acute lumbar radiculopathy / sciatica assessment",
    },
    {
      patientUser: pSneha,
      doctorProfile: dEnt,
      date: f3,
      slot: "12:00 PM",
      status: APPOINTMENT_STATUS.BOOKED,
      triageKey: "sneha_sinus",
      urgency: URGENCY_LEVELS.ROUTINE,
      chiefComplaint: "Acute frontal sinusitis with ear fullness",
    },
    {
      patientUser: pMeenakshi,
      doctorProfile: dGyn,
      date: f4,
      slot: "02:00 PM",
      status: APPOINTMENT_STATUS.CONFIRMED,
      triageKey: "meenakshi_pelvic",
      urgency: URGENCY_LEVELS.ROUTINE,
      chiefComplaint: "PCOS cycle irregularity and Vitamin D deficiency management",
    },
    {
      patientUser: pSneha,
      doctorProfile: dPsych,
      date: p3,
      slot: "04:30 PM",
      status: APPOINTMENT_STATUS.COMPLETED,
      triageKey: "sneha_sinus",
      urgency: URGENCY_LEVELS.ROUTINE,
      chiefComplaint: "Sleep hygiene and mild exam-stress counseling",
      note: {
        aiSummaryVerified: true,
        diagnosisNotes: "Adjustment-related insomnia; no major depressive episode.",
        followUpPlan: "CBT-I sleep schedule and mindfulness protocol; review in 3 weeks.",
      },
    },
  ];

  if (ownerUser) {
    aptSpecs.push(
      {
        patientUser: ownerUser,
        doctorProfile: dCardioDemo,
        date: f2,
        slot: "12:00 PM",
        status: APPOINTMENT_STATUS.CONFIRMED,
        triageKey: "owner_chest_cough",
        urgency: URGENCY_LEVELS.URGENT,
        chiefComplaint: "Cardiopulmonary wellness & borderline LDL cholesterol review",
      },
      {
        patientUser: ownerUser,
        doctorProfile: dPulmo,
        date: f3,
        slot: "10:00 AM",
        status: APPOINTMENT_STATUS.BOOKED,
        triageKey: "owner_chest_cough",
        urgency: URGENCY_LEVELS.URGENT,
        chiefComplaint: "Dust-triggered cough and chest tightness evaluation",
      },
      {
        patientUser: ownerUser,
        doctorProfile: dNeuro,
        date: p5,
        slot: "03:30 PM",
        status: APPOINTMENT_STATUS.COMPLETED,
        triageKey: "owner_migraine",
        urgency: URGENCY_LEVELS.ROUTINE,
        chiefComplaint: "Continuous forehead headache and eye strain after late-night coding",
        note: {
          aiSummaryVerified: true,
          diagnosisNotes: "Digital eye strain & tension-type headache; normal fundus exam.",
          followUpPlan: "20-20-20 screen rule, blue-filter breaks, Vitamin D supplementation.",
        },
      }
    );
  }

  let aptCreatedCount = 0;
  for (const spec of aptSpecs) {
    if (!spec.patientUser || !spec.doctorProfile) continue;
    const linked = spec.triageKey ? triageMap.get(spec.triageKey) : null;
    const res = await upsertAppointment({
      patientUser: spec.patientUser,
      doctorProfile: spec.doctorProfile,
      date: spec.date,
      slot: spec.slot,
      status: spec.status,
      triageSessionId: linked?.session?._id || null,
      triageResultId: linked?.result?._id || null,
      urgency: spec.urgency,
      chiefComplaint: spec.chiefComplaint,
      note: spec.note || null,
    });
    if (res.created) aptCreatedCount += 1;
  }

  const [
    totalUsers,
    totalVerifiedDocs,
    totalPendingDocs,
    totalSessions,
    totalResults,
    totalReports,
    totalAppointments,
    totalNotes,
  ] = await Promise.all([
    User.countDocuments(),
    DoctorProfile.countDocuments({ verificationStatus: DOCTOR_VERIFICATION_STATUS.VERIFIED }),
    DoctorProfile.countDocuments({ verificationStatus: DOCTOR_VERIFICATION_STATUS.PENDING }),
    TriageSession.countDocuments(),
    TriageResult.countDocuments(),
    MedicalDocument.countDocuments(),
    Appointment.countDocuments(),
    ConsultationNote.countDocuments(),
  ]);

  console.log(`[seed] Appointments ready (${aptCreatedCount} newly created).`);
  console.log(
    `[seed] DB Summary -> Users: ${totalUsers}, Verified Doctors: ${totalVerifiedDocs}, Pending Doctors: ${totalPendingDocs}, Triage Sessions: ${totalSessions}, Triage Results: ${totalResults}, Lab Reports: ${totalReports}, Appointments: ${totalAppointments}, Notes: ${totalNotes}`
  );

  await disconnectDatabase();
}

runSeed().catch((err) => {
  console.error("[seed] Failed:", err);
  process.exit(1);
});
