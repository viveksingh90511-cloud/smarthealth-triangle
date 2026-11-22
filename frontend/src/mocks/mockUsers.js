/**
 * PHASE 1 FRONTEND MOCK DATA — Users & Role Profiles
 * Clearly labelled demo fixtures for UI development only.
 * Replaced by MongoDB User / PatientProfile / DoctorProfile APIs in Phase 2.
 */
export const IS_MOCK_DATA = true;

export const DEMO_USERS_BY_ROLE = {
  PATIENT: {
    id: "pat-demo-001",
    name: "Aarav Sharma",
    email: "aarav.sharma@demo.local",
    role: "PATIENT",
    age: 29,
    gender: "Male",
    bloodGroup: "O+",
    preferredLanguage: "en-hi",
    phone: "+91 98765 43210",
    city: "Bengaluru",
    allergies: ["Penicillin"],
    chronicConditions: ["Mild Asthma"],
    emergencyContact: { name: "Neha Sharma", relation: "Sister", phone: "+91 98765 00011" },
  },
  DOCTOR: {
    id: "doc-demo-001",
    name: "Dr. Meera Iyer",
    email: "meera.iyer@demo.local",
    role: "DOCTOR",
    specialization: "Cardiologist",
    registrationNumber: "MCI-48291-KA",
    experienceYears: 11,
    qualification: "MBBS, MD (Internal Medicine), DM (Cardiology)",
    hospital: "Apex Heart & Multispecialty Clinic",
    consultationFee: 900,
    languages: ["English", "Hindi", "Kannada"],
    verificationStatus: "VERIFIED",
    bio: "Preventive and interventional cardiologist focusing on chest-pain triage, arrhythmia evaluation, and hypertension care.",
  },
  ADMIN: {
    id: "adm-demo-001",
    name: "Rohan Verma",
    email: "admin@demo.local",
    role: "ADMIN",
    department: "Clinical Operations & Governance",
  },
};

export const MOCK_ALL_USERS = [
  { id: "usr-01", name: "Aarav Sharma", email: "aarav.sharma@demo.local", role: "PATIENT", status: "ACTIVE", createdAt: "2026-10-12" },
  { id: "usr-02", name: "Priya Nair", email: "priya.nair@demo.local", role: "PATIENT", status: "ACTIVE", createdAt: "2026-10-18" },
  { id: "usr-03", name: "Kabir Singh", email: "kabir.singh@demo.local", role: "PATIENT", status: "ACTIVE", createdAt: "2026-11-01" },
  { id: "usr-04", name: "Dr. Meera Iyer", email: "meera.iyer@demo.local", role: "DOCTOR", status: "VERIFIED", createdAt: "2026-09-20" },
  { id: "usr-05", name: "Dr. Arjun Kulkarni", email: "arjun.kulkarni@demo.local", role: "DOCTOR", status: "VERIFIED", createdAt: "2026-09-28" },
  { id: "usr-06", name: "Dr. Sana Khan", email: "sana.khan@demo.local", role: "DOCTOR", status: "PENDING", createdAt: "2026-11-15" },
  { id: "usr-07", name: "Rohan Verma", email: "admin@demo.local", role: "ADMIN", status: "ACTIVE", createdAt: "2026-09-01" },
];
