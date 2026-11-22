/**
 * PHASE 1 FRONTEND MOCK DATA — Appointments, Notes & Dashboard Analytics Charts
 * Replaced by MongoDB Appointment, ConsultationNote & Aggregation APIs in Phases 7–8.
 */
export const IS_MOCK_DATA = true;

export const MOCK_APPOINTMENTS = [
  {
    id: "apt-201",
    patientName: "Aarav Sharma",
    patientAge: 29,
    doctorId: "doc-02",
    doctorName: "Dr. Arjun Kulkarni",
    specialization: "Pulmonologist",
    date: "2026-11-23",
    slot: "10:00 AM",
    status: "CONFIRMED",
    urgency: "URGENT",
    triageSessionId: "tri-101",
    chiefComplaint: "Persistent dry cough & nocturnal chest tightness",
  },
  {
    id: "apt-202",
    patientName: "Priya Nair",
    patientAge: 46,
    doctorId: "doc-01",
    doctorName: "Dr. Meera Iyer",
    specialization: "Cardiologist",
    date: "2026-11-22",
    slot: "09:30 AM",
    status: "BOOKED",
    urgency: "URGENT",
    triageSessionId: "tri-101",
    chiefComplaint: "Intermittent palpitations with dizziness",
  },
  {
    id: "apt-203",
    patientName: "Aarav Sharma",
    patientAge: 29,
    doctorId: "doc-04",
    doctorName: "Dr. Vikramaditya Rao",
    specialization: "Neurologist",
    date: "2026-11-14",
    slot: "02:30 PM",
    status: "COMPLETED",
    urgency: "ROUTINE",
    triageSessionId: "tri-102",
    chiefComplaint: "Right-sided throbbing headache with photophobia",
  },
  {
    id: "apt-204",
    patientName: "Kabir Singh",
    patientAge: 34,
    doctorId: "doc-03",
    doctorName: "Dr. Ananya Deshmukh",
    specialization: "General Physician",
    date: "2026-11-10",
    slot: "11:30 AM",
    status: "CANCELLED",
    urgency: "SELF_CARE",
    triageSessionId: "tri-103",
    chiefComplaint: "Mild sore throat and fatigue",
  },
];

export const MOCK_CONSULTATION_NOTES = [
  {
    id: "note-01",
    appointmentId: "apt-203",
    patientName: "Aarav Sharma",
    doctorName: "Dr. Vikramaditya Rao",
    date: "2026-11-14",
    aiSummaryVerified: true,
    diagnosisNotes: "Episodic migraine without aura; neurological exam normal.",
    followUpPlan: "Hydration log, trigger diary, prescribed rescue triptan; follow up in 6 weeks.",
  },
];

export const MOCK_WEEKLY_TRIAGE_CHART = [
  { day: "Mon", sessions: 18, urgent: 5, emergency: 1 },
  { day: "Tue", sessions: 24, urgent: 7, emergency: 2 },
  { day: "Wed", sessions: 21, urgent: 4, emergency: 1 },
  { day: "Thu", sessions: 29, urgent: 9, emergency: 3 },
  { day: "Fri", sessions: 26, urgent: 6, emergency: 1 },
  { day: "Sat", sessions: 19, urgent: 5, emergency: 2 },
  { day: "Sun", sessions: 14, urgent: 3, emergency: 1 },
];

export const MOCK_URGENCY_DISTRIBUTION = [
  { name: "SELF_CARE", count: 44, fill: "#10b981" },
  { name: "ROUTINE", count: 62, fill: "#0284c7" },
  { name: "URGENT", count: 34, fill: "#f59e0b" },
  { name: "EMERGENCY", count: 11, fill: "#dc2626" },
];

export const MOCK_PATIENT_ACTIVITY_CHART = [
  { month: "Jul", sessions: 1, appointments: 1 },
  { month: "Aug", sessions: 0, appointments: 0 },
  { month: "Sep", sessions: 1, appointments: 1 },
  { month: "Oct", sessions: 2, appointments: 1 },
  { month: "Nov", sessions: 2, appointments: 2 },
];
