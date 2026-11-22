import mongoose from "mongoose";
import { APPOINTMENT_STATUS, Appointment } from "../models/Appointment.model.js";
import { ConsultationNote } from "../models/ConsultationNote.model.js";
import { DoctorAvailability } from "../models/DoctorAvailability.model.js";
import { DOCTOR_VERIFICATION_STATUS, DoctorProfile } from "../models/DoctorProfile.model.js";
import { MedicalDocument } from "../models/MedicalDocument.model.js";
import { TriageResult } from "../models/TriageResult.model.js";
import { TriageSession } from "../models/TriageSession.model.js";
import { USER_ROLES } from "../models/User.model.js";
import { buildDefaultWeeklySchedule, generateTimeSlotsForDay } from "./doctors.controller.js";

function parse12hSlotToDate(dateStr, slotLabel) {
  const m = String(slotLabel || "").trim().match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (!m) return null;
  let hours = Number(m[1]);
  const mins = Number(m[2]);
  const period = m[3].toUpperCase();
  if (period === "PM" && hours !== 12) hours += 12;
  if (period === "AM" && hours === 12) hours = 0;

  const dt = new Date(`${dateStr}T${String(hours).padStart(2, "0")}:${String(mins).padStart(2, "0")}:00`);
  return Number.isNaN(dt.getTime()) ? null : dt;
}

async function validateBookableSlot({ doctor, date, slot, patientId, excludeAppointmentId = null }) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(date))) {
    return { error: "Date must be in YYYY-MM-DD format.", code: "VALIDATION_ERROR", status: 400 };
  }
  const slotStart = parse12hSlotToDate(date, slot);
  if (!slotStart) {
    return { error: "Invalid slot format (expected e.g. '09:30 AM').", code: "VALIDATION_ERROR", status: 400 };
  }
  if (slotStart <= new Date()) {
    return { error: "Cannot book or reschedule to a past date or time slot.", code: "PAST_DATE_FORBIDDEN", status: 400 };
  }

  const avail = await DoctorAvailability.findOne({ doctorId: doctor._id }).lean();
  if (avail?.blockedDates?.includes(date)) {
    return { error: "Doctor is unavailable on this blocked date.", code: "SLOT_UNAVAILABLE", status: 400 };
  }
  const schedule = avail?.weeklySchedule?.length ? avail.weeklySchedule : buildDefaultWeeklySchedule();
  const dayEntry = schedule.find((e) => e.dayOfWeek === slotStart.getDay());
  const validSlots = generateTimeSlotsForDay(dayEntry);
  const matchingSlot = validSlots.find((s) => s.label === slot);
  if (!matchingSlot) {
    return { error: "Selected slot is outside the doctor's configured availability.", code: "SLOT_UNAVAILABLE", status: 400 };
  }

  const slotMinutes = dayEntry?.slotMinutes || 30;
  const slotEnd = new Date(slotStart.getTime() + slotMinutes * 60_000);

  const doctorOverlapQuery = {
    doctorId: doctor._id,
    slotStart,
    status: { $in: [APPOINTMENT_STATUS.BOOKED, APPOINTMENT_STATUS.CONFIRMED] },
  };
  if (excludeAppointmentId) doctorOverlapQuery._id = { $ne: excludeAppointmentId };
  const existingDocApt = await Appointment.findOne(doctorOverlapQuery);
  if (existingDocApt) {
    return { error: "This slot is already booked by another patient.", code: "SLOT_CONFLICT", status: 409 };
  }

  const patientOverlapQuery = {
    patientId,
    slotStart,
    status: { $in: [APPOINTMENT_STATUS.BOOKED, APPOINTMENT_STATUS.CONFIRMED] },
  };
  if (excludeAppointmentId) patientOverlapQuery._id = { $ne: excludeAppointmentId };
  const existingPatientApt = await Appointment.findOne(patientOverlapQuery);
  if (existingPatientApt) {
    return { error: "You already have another active appointment at this exact time.", code: "PATIENT_OVERLAP", status: 409 };
  }

  return { slotStart, slotEnd };
}

export function createAppointmentsController() {
  return {
    async bookAppointment(req, res, next) {
      try {
        const { doctorId, date, slot, triageSessionId, chiefComplaint } = req.body || {};
        if (!mongoose.Types.ObjectId.isValid(doctorId)) {
          return res.status(400).json({ error: "Valid doctorId is required.", code: "VALIDATION_ERROR" });
        }

        const doctor = await DoctorProfile.findById(doctorId).populate("userId", "name");
        if (!doctor || doctor.verificationStatus !== DOCTOR_VERIFICATION_STATUS.VERIFIED) {
          return res.status(404).json({ error: "Verified doctor not found.", code: "DOCTOR_NOT_VERIFIED" });
        }

        const slotCheck = await validateBookableSlot({
          doctor,
          date,
          slot,
          patientId: req.user._id,
        });
        if (slotCheck.error) {
          return res.status(slotCheck.status).json({ error: slotCheck.error, code: slotCheck.code });
        }

        let linkedSession = null;
        let linkedResult = null;
        let urgency = "ROUTINE";
        let complaintText = typeof chiefComplaint === "string" && chiefComplaint.trim() ? chiefComplaint.trim() : "General consultation";

        if (triageSessionId && mongoose.Types.ObjectId.isValid(triageSessionId)) {
          linkedSession = await TriageSession.findOne({ _id: triageSessionId, patientId: req.user._id });
          if (linkedSession) {
            complaintText = linkedSession.chiefComplaint || complaintText;
            if (linkedSession.resultId) {
              linkedResult = await TriageResult.findById(linkedSession.resultId);
              if (linkedResult) urgency = linkedResult.finalUrgency;
            }
          }
        }

        try {
          const appointment = await Appointment.create({
            patientId: req.user._id,
            doctorId: doctor._id,
            doctorUserId: doctor.userId._id,
            specializationName: doctor.specializationName,
            date,
            slot,
            slotStart: slotCheck.slotStart,
            slotEnd: slotCheck.slotEnd,
            status: APPOINTMENT_STATUS.BOOKED,
            triageSessionId: linkedSession?._id || null,
            triageResultId: linkedResult?._id || null,
            urgency,
            chiefComplaint: complaintText,
            consultationFee: doctor.consultationFee,
          });

          return res.status(201).json({
            message: "Appointment booked successfully.",
            appointment,
          });
        } catch (dupErr) {
          if (dupErr?.code === 11000) {
            return res.status(409).json({
              error: "This slot was just booked. Please select another slot.",
              code: "SLOT_CONFLICT",
            });
          }
          throw dupErr;
        }
      } catch (err) {
        return next(err);
      }
    },

    async listAppointments(req, res, next) {
      try {
        const filter = {};
        if (req.user.role === USER_ROLES.PATIENT) filter.patientId = req.user._id;
        else if (req.user.role === USER_ROLES.DOCTOR) filter.doctorUserId = req.user._id;

        if (req.query?.status && req.query.status !== "ALL") {
          filter.status = String(req.query.status).toUpperCase();
        }

        const rows = await Appointment.find(filter)
          .populate("patientId", "name email")
          .populate({
            path: "doctorId",
            populate: { path: "userId", select: "name" },
          })
          .sort({ slotStart: 1 })
          .lean();

        const formatted = rows.map((a) => ({
          id: String(a._id),
          patientId: String(a.patientId?._id || a.patientId),
          patientName: a.patientId?.name || "Patient",
          doctorId: String(a.doctorId?._id || a.doctorId),
          doctorName: a.doctorId?.userId?.name || "Doctor",
          specialization: a.specializationName,
          date: a.date,
          slot: a.slot,
          slotStart: a.slotStart,
          status: a.status,
          urgency: a.urgency,
          triageSessionId: a.triageSessionId ? String(a.triageSessionId) : null,
          triageResultId: a.triageResultId ? String(a.triageResultId) : null,
          chiefComplaint: a.chiefComplaint,
          consultationFee: a.consultationFee,
        }));

        return res.json({ appointments: formatted });
      } catch (err) {
        return next(err);
      }
    },

    async getDashboardSummary(req, res, next) {
      try {
        if (req.user.role === USER_ROLES.PATIENT) {
          const [sessions, appointments, reports] = await Promise.all([
            TriageSession.find({ patientId: req.user._id }).populate("resultId").sort({ createdAt: -1 }).lean(),
            Appointment.find({ patientId: req.user._id })
              .populate({ path: "doctorId", populate: { path: "userId", select: "name" } })
              .sort({ slotStart: 1 })
              .lean(),
            MedicalDocument.find({ patientId: req.user._id }).lean(),
          ]);

          const upcoming = appointments.filter(
            (a) => a.status === APPOINTMENT_STATUS.BOOKED || a.status === APPOINTMENT_STATUS.CONFIRMED
          );
          const pendingOcr = reports.filter((r) => r.verificationStatus === "PENDING_VERIFICATION").length;
          const latestResult = sessions.find((s) => s.resultId)?.resultId || null;

          // Build real monthly activity counts (last 5 months)
          const monthMap = new Map();
          const now = new Date();
          for (let i = 4; i >= 0; i -= 1) {
            const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
            const label = d.toLocaleString("en-US", { month: "short" });
            monthMap.set(`${d.getFullYear()}-${d.getMonth()}`, { month: label, sessions: 0, appointments: 0 });
          }
          for (const s of sessions) {
            const dt = new Date(s.createdAt);
            const key = `${dt.getFullYear()}-${dt.getMonth()}`;
            if (monthMap.has(key)) monthMap.get(key).sessions += 1;
          }
          for (const a of appointments) {
            const dt = new Date(a.createdAt || a.slotStart);
            const key = `${dt.getFullYear()}-${dt.getMonth()}`;
            if (monthMap.has(key)) monthMap.get(key).appointments += 1;
          }

          return res.json({
            role: "PATIENT",
            stats: {
              triageCount: sessions.length,
              upcomingAppointmentsCount: upcoming.length,
              reportsCount: reports.length,
              pendingOcrCount: pendingOcr,
              latestUrgency: latestResult?.finalUrgency || "NONE",
              latestSpecialization: latestResult?.recommendedSpecialization || "None yet",
            },
            activityChart: Array.from(monthMap.values()),
            upcomingAppointments: upcoming.slice(0, 5).map((a) => ({
              id: String(a._id),
              doctorName: a.doctorId?.userId?.name || "Doctor",
              specialization: a.specializationName,
              date: a.date,
              slot: a.slot,
              status: a.status,
            })),
            recentSessions: sessions.slice(0, 5).map((s) => ({
              id: String(s._id),
              resultId: s.resultId ? String(s.resultId._id) : null,
              chiefComplaint: s.chiefComplaint || "Untitled Triage",
              language: s.language,
              createdAt: s.createdAt,
              urgency: s.resultId?.finalUrgency || (s.status === "EMERGENCY_ESCALATED" ? "EMERGENCY" : "ROUTINE"),
              recommendedSpecialization: s.resultId?.recommendedSpecialization || "General Physician",
            })),
          });
        }

        if (req.user.role === USER_ROLES.DOCTOR) {
          const appointments = await Appointment.find({ doctorUserId: req.user._id })
            .populate("patientId", "name")
            .populate("triageResultId")
            .sort({ slotStart: 1 })
            .lean();

          const active = appointments.filter(
            (a) => a.status === APPOINTMENT_STATUS.BOOKED || a.status === APPOINTMENT_STATUS.CONFIRMED
          );
          const completedCount = appointments.filter((a) => a.status === APPOINTMENT_STATUS.COMPLETED).length;
          const pendingSummaries = appointments.filter(
            (a) => a.triageResultId && !a.triageResultId.aiSummary?.doctorVerified
          ).length;

          const urgencyCounts = { SELF_CARE: 0, ROUTINE: 0, URGENT: 0, EMERGENCY: 0 };
          for (const a of appointments) {
            if (urgencyCounts[a.urgency] !== undefined) urgencyCounts[a.urgency] += 1;
          }

          return res.json({
            role: "DOCTOR",
            stats: {
              scheduledCount: active.length,
              pendingSummariesCount: pendingSummaries,
              completedCount,
              nextSlot: active[0] ? `${active[0].date} ${active[0].slot}` : "None",
              nextPatient: active[0]?.patientId?.name || "No upcoming visits",
            },
            urgencyDistribution: [
              { name: "SELF_CARE", count: urgencyCounts.SELF_CARE, fill: "#10b981" },
              { name: "ROUTINE", count: urgencyCounts.ROUTINE, fill: "#0284c7" },
              { name: "URGENT", count: urgencyCounts.URGENT, fill: "#f59e0b" },
              { name: "EMERGENCY", count: urgencyCounts.EMERGENCY, fill: "#dc2626" },
            ],
            queue: appointments.slice(0, 8).map((a) => ({
              id: String(a._id),
              patientName: a.patientId?.name || "Patient",
              chiefComplaint: a.chiefComplaint,
              date: a.date,
              slot: a.slot,
              urgency: a.urgency,
              status: a.status,
              triageSessionId: a.triageSessionId ? String(a.triageSessionId) : null,
            })),
          });
        }

        return res.json({ role: req.user.role });
      } catch (err) {
        return next(err);
      }
    },

    async rescheduleAppointment(req, res, next) {
      try {
        const { id } = req.params;
        const { date, slot } = req.body || {};
        if (!mongoose.Types.ObjectId.isValid(id)) {
          return res.status(400).json({ error: "Invalid appointment ID.", code: "INVALID_ID" });
        }

        const apt = await Appointment.findById(id);
        if (!apt) {
          return res.status(404).json({ error: "Appointment not found.", code: "NOT_FOUND" });
        }
        if (String(apt.patientId) !== String(req.user._id)) {
          return res.status(403).json({ error: "Only the booking patient can reschedule.", code: "FORBIDDEN" });
        }
        if (![APPOINTMENT_STATUS.BOOKED, APPOINTMENT_STATUS.CONFIRMED].includes(apt.status)) {
          return res.status(400).json({ error: "Only active appointments can be rescheduled.", code: "INVALID_STATUS" });
        }

        const doctor = await DoctorProfile.findById(apt.doctorId);
        const slotCheck = await validateBookableSlot({
          doctor,
          date,
          slot,
          patientId: req.user._id,
          excludeAppointmentId: apt._id,
        });
        if (slotCheck.error) {
          return res.status(slotCheck.status).json({ error: slotCheck.error, code: slotCheck.code });
        }

        apt.date = date;
        apt.slot = slot;
        apt.slotStart = slotCheck.slotStart;
        apt.slotEnd = slotCheck.slotEnd;
        apt.status = APPOINTMENT_STATUS.BOOKED;
        await apt.save();

        return res.json({ message: "Appointment rescheduled successfully.", appointment: apt });
      } catch (err) {
        if (err?.code === 11000) {
          return res.status(409).json({ error: "Selected slot is already booked.", code: "SLOT_CONFLICT" });
        }
        return next(err);
      }
    },

    async cancelAppointment(req, res, next) {
      try {
        const { id } = req.params;
        const { reason = "" } = req.body || {};
        if (!mongoose.Types.ObjectId.isValid(id)) {
          return res.status(400).json({ error: "Invalid appointment ID.", code: "INVALID_ID" });
        }

        const apt = await Appointment.findById(id);
        if (!apt) {
          return res.status(404).json({ error: "Appointment not found.", code: "NOT_FOUND" });
        }

        const isOwner = String(apt.patientId) === String(req.user._id);
        const isDoc = String(apt.doctorUserId) === String(req.user._id);
        const isAdmin = req.user.role === USER_ROLES.ADMIN;
        if (!isOwner && !isDoc && !isAdmin) {
          return res.status(403).json({ error: "Access denied.", code: "FORBIDDEN" });
        }

        apt.status = APPOINTMENT_STATUS.CANCELLED;
        apt.cancellationReason = String(reason || "").trim();
        await apt.save();

        return res.json({ message: "Appointment cancelled.", appointment: apt });
      } catch (err) {
        return next(err);
      }
    },

    async updateStatus(req, res, next) {
      try {
        const { id } = req.params;
        const { status } = req.body || {};
        const allowed = [APPOINTMENT_STATUS.CONFIRMED, APPOINTMENT_STATUS.COMPLETED, APPOINTMENT_STATUS.NO_SHOW, APPOINTMENT_STATUS.CANCELLED];
        const nextStatus = String(status || "").toUpperCase();
        if (!allowed.includes(nextStatus)) {
          return res.status(400).json({ error: "Invalid status value.", code: "VALIDATION_ERROR" });
        }

        const apt = await Appointment.findById(id);
        if (!apt) {
          return res.status(404).json({ error: "Appointment not found.", code: "NOT_FOUND" });
        }
        if (String(apt.doctorUserId) !== String(req.user._id) && req.user.role !== USER_ROLES.ADMIN) {
          return res.status(403).json({ error: "Only the assigned doctor can update status.", code: "FORBIDDEN" });
        }

        apt.status = nextStatus;
        await apt.save();
        return res.json({ message: `Appointment status updated to ${nextStatus}.`, appointment: apt });
      } catch (err) {
        return next(err);
      }
    },

    async listConsultationNotes(req, res, next) {
      try {
        const filter = req.user.role === USER_ROLES.DOCTOR ? { doctorId: req.user._id } : { patientId: req.user._id };
        const notes = await ConsultationNote.find(filter)
          .populate("patientId", "name")
          .populate("doctorId", "name")
          .populate("appointmentId", "date slot specializationName")
          .sort({ createdAt: -1 })
          .lean();

        return res.json({
          notes: notes.map((n) => ({
            id: String(n._id),
            appointmentId: String(n.appointmentId?._id || n.appointmentId),
            appointmentDate: n.appointmentId?.date || "",
            patientName: n.patientId?.name || "Patient",
            doctorName: n.doctorId?.name || "Doctor",
            aiSummaryVerified: n.aiSummaryVerified,
            diagnosisNotes: n.diagnosisNotes,
            followUpPlan: n.followUpPlan,
            createdAt: n.createdAt,
          })),
        });
      } catch (err) {
        return next(err);
      }
    },

    async createConsultationNote(req, res, next) {
      try {
        const { id } = req.params;
        const { diagnosisNotes, followUpPlan, aiSummaryVerified = true, editedAiSummary = "" } = req.body || {};

        if (!mongoose.Types.ObjectId.isValid(id)) {
          return res.status(400).json({ error: "Invalid appointment ID.", code: "INVALID_ID" });
        }
        if (typeof diagnosisNotes !== "string" || !diagnosisNotes.trim() || typeof followUpPlan !== "string" || !followUpPlan.trim()) {
          return res.status(400).json({ error: "Diagnosis notes and follow-up plan are required.", code: "VALIDATION_ERROR" });
        }

        const apt = await Appointment.findById(id);
        if (!apt) {
          return res.status(404).json({ error: "Appointment not found.", code: "NOT_FOUND" });
        }
        if (String(apt.doctorUserId) !== String(req.user._id)) {
          return res.status(403).json({ error: "Only the assigned doctor can record consultation notes.", code: "FORBIDDEN" });
        }

        const note = await ConsultationNote.create({
          appointmentId: apt._id,
          doctorId: req.user._id,
          patientId: apt.patientId,
          triageResultId: apt.triageResultId || null,
          aiSummaryVerified: Boolean(aiSummaryVerified),
          diagnosisNotes: diagnosisNotes.trim(),
          followUpPlan: followUpPlan.trim(),
          editedAiSummary: String(editedAiSummary || "").trim(),
        });

        if (apt.triageResultId && aiSummaryVerified) {
          await TriageResult.findByIdAndUpdate(apt.triageResultId, {
            $set: {
              "aiSummary.doctorVerified": true,
              "aiSummary.verifiedByDoctorId": req.user._id,
              "aiSummary.verifiedAt": new Date(),
              ...(editedAiSummary ? { "aiSummary.clinicianEditedSummary": String(editedAiSummary).trim() } : {}),
            },
          });
        }

        return res.status(201).json({ message: "Consultation note saved.", note });
      } catch (err) {
        return next(err);
      }
    },
  };
}
