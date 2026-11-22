import mongoose from "mongoose";
import { APPOINTMENT_STATUS, Appointment } from "../models/Appointment.model.js";
import { DoctorAvailability } from "../models/DoctorAvailability.model.js";
import { DOCTOR_VERIFICATION_STATUS, DoctorProfile } from "../models/DoctorProfile.model.js";
import { Specialization } from "../models/Specialization.model.js";

const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export function buildDefaultWeeklySchedule() {
  return [1, 2, 3, 4, 5, 6, 0].map((dayOfWeek) => ({
    dayOfWeek,
    dayName: DAY_NAMES[dayOfWeek],
    enabled: dayOfWeek !== 0,
    startTime: dayOfWeek === 6 ? "10:00" : "09:00",
    endTime: dayOfWeek === 6 ? "13:00" : "17:00",
    slotMinutes: 30,
  }));
}

function formatMinutesTo12h(totalMins) {
  const hrs24 = Math.floor(totalMins / 60);
  const mins = totalMins % 60;
  const period = hrs24 >= 12 ? "PM" : "AM";
  const hrs12 = hrs24 % 12 === 0 ? 12 : hrs24 % 12;
  return `${String(hrs12).padStart(2, "0")}:${String(mins).padStart(2, "0")} ${period}`;
}

function parseTimeToMinutes(hhmm) {
  const m = String(hhmm || "").match(/^(\d{1,2}):(\d{2})$/);
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h < 0 || h > 23 || min < 0 || min > 59) return null;
  return h * 60 + min;
}

export function generateTimeSlotsForDay(entry) {
  if (!entry || !entry.enabled) return [];
  const startM = parseTimeToMinutes(entry.startTime);
  const endM = parseTimeToMinutes(entry.endTime);
  const step = Number(entry.slotMinutes || 30);
  if (startM === null || endM === null || endM <= startM || step < 10) return [];

  const slots = [];
  for (let cur = startM; cur + step <= endM; cur += step) {
    slots.push({
      label: formatMinutesTo12h(cur),
      startMinutes: cur,
      endMinutes: cur + step,
    });
  }
  return slots;
}

export function createDoctorsController() {
  return {
    async listSpecializations(_req, res, next) {
      try {
        const specs = await Specialization.find({ active: true }).sort({ name: 1 }).lean();
        const counts = await DoctorProfile.aggregate([
          { $match: { verificationStatus: DOCTOR_VERIFICATION_STATUS.VERIFIED } },
          { $group: { _id: "$specializationId", count: { $sum: 1 } } },
        ]);
        const countMap = new Map(counts.map((c) => [String(c._id), c.count]));
        const enriched = specs.map((s) => ({
          ...s,
          id: String(s._id),
          doctorsCount: countMap.get(String(s._id)) || 0,
        }));
        return res.json({ specializations: enriched });
      } catch (err) {
        return next(err);
      }
    },

    async searchDoctors(req, res, next) {
      try {
        const { specialization, search, language, city } = req.query || {};
        const filter = { verificationStatus: DOCTOR_VERIFICATION_STATUS.VERIFIED };

        if (specialization && specialization !== "All") {
          filter.specializationName = { $regex: new RegExp(`^${String(specialization).trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, "i") };
        }
        if (language) {
          filter.languages = { $regex: new RegExp(String(language).trim(), "i") };
        }
        if (city) {
          filter.city = { $regex: new RegExp(String(city).trim(), "i") };
        }

        const profiles = await DoctorProfile.find(filter)
          .populate("userId", "name email accountStatus")
          .sort({ rating: -1, experienceYears: -1 })
          .lean();

        const q = String(search || "").trim().toLowerCase();
        const formatted = profiles
          .filter((d) => d.userId && d.userId.accountStatus !== "SUSPENDED")
          .map((d) => ({
            id: String(d._id),
            userId: String(d.userId._id),
            name: d.userId.name,
            specialization: d.specializationName,
            qualification: d.qualification,
            registrationNumber: d.registrationNumber,
            experienceYears: d.experienceYears,
            hospital: d.hospital,
            city: d.city,
            fee: d.consultationFee,
            languages: d.languages,
            rating: d.rating,
            bio: d.bio,
            verificationStatus: d.verificationStatus,
          }))
          .filter((d) => {
            if (!q) return true;
            return (
              d.name.toLowerCase().includes(q) ||
              d.specialization.toLowerCase().includes(q) ||
              d.hospital.toLowerCase().includes(q) ||
              d.city.toLowerCase().includes(q)
            );
          });

        return res.json({ doctors: formatted });
      } catch (err) {
        return next(err);
      }
    },

    async getDoctorById(req, res, next) {
      try {
        const { id } = req.params;
        if (!mongoose.Types.ObjectId.isValid(id)) {
          return res.status(400).json({ error: "Invalid doctor ID.", code: "INVALID_ID" });
        }
        const d = await DoctorProfile.findById(id).populate("userId", "name email").lean();
        if (!d) {
          return res.status(404).json({ error: "Doctor profile not found.", code: "NOT_FOUND" });
        }

        const avail = await DoctorAvailability.findOne({ doctorId: d._id }).lean();
        return res.json({
          doctor: {
            id: String(d._id),
            userId: String(d.userId?._id || d.userId),
            name: d.userId?.name || "Doctor",
            specialization: d.specializationName,
            qualification: d.qualification,
            registrationNumber: d.registrationNumber,
            experienceYears: d.experienceYears,
            hospital: d.hospital,
            city: d.city,
            fee: d.consultationFee,
            languages: d.languages,
            rating: d.rating,
            bio: d.bio,
            verificationStatus: d.verificationStatus,
          },
          availability: avail || { weeklySchedule: buildDefaultWeeklySchedule(), blockedDates: [] },
        });
      } catch (err) {
        return next(err);
      }
    },

    async getAvailableSlots(req, res, next) {
      try {
        const { id } = req.params;
        const { date } = req.query || {};
        if (!mongoose.Types.ObjectId.isValid(id)) {
          return res.status(400).json({ error: "Invalid doctor ID.", code: "INVALID_ID" });
        }
        if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(String(date))) {
          return res.status(400).json({ error: "Valid date (YYYY-MM-DD) is required.", code: "VALIDATION_ERROR" });
        }

        const doctor = await DoctorProfile.findById(id).lean();
        if (!doctor || doctor.verificationStatus !== DOCTOR_VERIFICATION_STATUS.VERIFIED) {
          return res.status(404).json({ error: "Verified doctor not found.", code: "NOT_FOUND" });
        }

        const targetDate = new Date(`${date}T00:00:00`);
        if (Number.isNaN(targetDate.getTime())) {
          return res.status(400).json({ error: "Invalid date.", code: "VALIDATION_ERROR" });
        }

        const avail = await DoctorAvailability.findOne({ doctorId: doctor._id }).lean();
        if (avail?.blockedDates?.includes(date)) {
          return res.json({ date, blocked: true, slots: [] });
        }

        const schedule = avail?.weeklySchedule?.length ? avail.weeklySchedule : buildDefaultWeeklySchedule();
        const dayEntry = schedule.find((e) => e.dayOfWeek === targetDate.getDay());
        const generated = generateTimeSlotsForDay(dayEntry);

        const bookedApts = await Appointment.find({
          doctorId: doctor._id,
          date,
          status: { $in: [APPOINTMENT_STATUS.BOOKED, APPOINTMENT_STATUS.CONFIRMED] },
        }).lean();
        const bookedSet = new Set(bookedApts.map((a) => a.slot));

        const now = new Date();
        const todayIso = now.toISOString().slice(0, 10);

        const slots = generated.map((s) => {
          const slotDateTime = new Date(`${date}T${String(Math.floor(s.startMinutes / 60)).padStart(2, "0")}:${String(s.startMinutes % 60).padStart(2, "0")}:00`);
          const isPast = date < todayIso || (date === todayIso && slotDateTime <= now);
          const isBooked = bookedSet.has(s.label);
          return {
            slot: s.label,
            available: !isPast && !isBooked,
            reason: isBooked ? "BOOKED" : isPast ? "PAST" : null,
          };
        });

        return res.json({ date, blocked: false, slots });
      } catch (err) {
        return next(err);
      }
    },

    async getMyProfile(req, res, next) {
      try {
        const profile = await DoctorProfile.findOne({ userId: req.user._id }).lean();
        return res.json({ user: req.user.toJSON(), profile });
      } catch (err) {
        return next(err);
      }
    },

    async updateMyProfile(req, res, next) {
      try {
        const { name, specialization, qualification, registrationNumber, hospital, city, consultationFee, experienceYears, bio, languages } =
          req.body || {};

        if (typeof name === "string" && name.trim().length >= 2) {
          req.user.name = name.trim();
          await req.user.save();
        }

        const updates = {};
        if (typeof specialization === "string" && specialization.trim()) {
          const specDoc = await Specialization.findOne({
            name: { $regex: new RegExp(`^${specialization.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, "i") },
          });
          if (specDoc) {
            updates.specializationId = specDoc._id;
            updates.specializationName = specDoc.name;
          }
        }
        if (typeof qualification === "string") updates.qualification = qualification.trim();
        if (typeof registrationNumber === "string" && registrationNumber.trim()) {
          updates.registrationNumber = registrationNumber.trim();
        }
        if (typeof hospital === "string") updates.hospital = hospital.trim();
        if (typeof city === "string") updates.city = city.trim();
        if (consultationFee !== undefined) updates.consultationFee = Math.max(0, Number(consultationFee) || 0);
        if (experienceYears !== undefined) updates.experienceYears = Math.max(0, Number(experienceYears) || 0);
        if (typeof bio === "string") updates.bio = bio.trim();
        if (Array.isArray(languages)) updates.languages = languages.map(String);

        const profile = await DoctorProfile.findOneAndUpdate(
          { userId: req.user._id },
          { $set: updates },
          { new: true }
        );
        if (!profile) {
          return res.status(404).json({ error: "Doctor profile record not found.", code: "NOT_FOUND" });
        }

        return res.json({ message: "Doctor profile updated.", user: req.user.toJSON(), profile });
      } catch (err) {
        return next(err);
      }
    },

    async getMyAvailability(req, res, next) {
      try {
        const doctor = await DoctorProfile.findOne({ userId: req.user._id });
        if (!doctor) {
          return res.status(404).json({ error: "Doctor profile not found.", code: "NOT_FOUND" });
        }
        let avail = await DoctorAvailability.findOne({ doctorId: doctor._id });
        if (!avail) {
          avail = await DoctorAvailability.create({
            doctorId: doctor._id,
            weeklySchedule: buildDefaultWeeklySchedule(),
            blockedDates: [],
          });
        }
        return res.json({ availability: avail });
      } catch (err) {
        return next(err);
      }
    },

    async updateMyAvailability(req, res, next) {
      try {
        const doctor = await DoctorProfile.findOne({ userId: req.user._id });
        if (!doctor) {
          return res.status(404).json({ error: "Doctor profile not found.", code: "NOT_FOUND" });
        }
        const { weeklySchedule, blockedDates } = req.body || {};
        const updates = {};
        if (Array.isArray(weeklySchedule)) updates.weeklySchedule = weeklySchedule;
        if (Array.isArray(blockedDates)) {
          updates.blockedDates = blockedDates.filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(String(d)));
        }

        const avail = await DoctorAvailability.findOneAndUpdate(
          { doctorId: doctor._id },
          { $set: updates, $setOnInsert: { doctorId: doctor._id } },
          { new: true, upsert: true, runValidators: true }
        );
        return res.json({ message: "Availability schedule saved.", availability: avail });
      } catch (err) {
        return next(err);
      }
    },
  };
}
