import mongoose from "mongoose";
import { Appointment } from "../models/Appointment.model.js";
import { DOCTOR_VERIFICATION_STATUS, DoctorProfile } from "../models/DoctorProfile.model.js";
import { Specialization } from "../models/Specialization.model.js";
import { TriageResult } from "../models/TriageResult.model.js";
import { TriageSession } from "../models/TriageSession.model.js";
import { ACCOUNT_STATUS, User } from "../models/User.model.js";

export function createAdminController() {
  return {
    async getStats(_req, res, next) {
      try {
        const [
          usersCount,
          pendingDoctorsCount,
          verifiedDoctorsCount,
          specializationsCount,
          totalSessions,
          emergencyEscalations,
          urgencyAgg,
          recentSessions,
          appointmentsCount,
        ] = await Promise.all([
          User.countDocuments(),
          DoctorProfile.countDocuments({ verificationStatus: DOCTOR_VERIFICATION_STATUS.PENDING }),
          DoctorProfile.countDocuments({ verificationStatus: DOCTOR_VERIFICATION_STATUS.VERIFIED }),
          Specialization.countDocuments({ active: true }),
          TriageSession.countDocuments(),
          TriageResult.countDocuments({ finalUrgency: "EMERGENCY" }),
          TriageResult.aggregate([{ $group: { _id: "$finalUrgency", count: { $sum: 1 } } }]),
          TriageResult.find().select("finalUrgency createdAt").sort({ createdAt: -1 }).limit(200).lean(),
          Appointment.countDocuments(),
        ]);

        const urgencyMap = new Map(urgencyAgg.map((u) => [u._id, u.count]));
        const urgencyDistribution = [
          { name: "SELF_CARE", count: urgencyMap.get("SELF_CARE") || 0, fill: "#10b981" },
          { name: "ROUTINE", count: urgencyMap.get("ROUTINE") || 0, fill: "#0284c7" },
          { name: "URGENT", count: urgencyMap.get("URGENT") || 0, fill: "#f59e0b" },
          { name: "EMERGENCY", count: urgencyMap.get("EMERGENCY") || 0, fill: "#dc2626" },
        ];

        // 7-day volume series
        const dayLabels = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
        const weekBuckets = [];
        const bucketMap = new Map();
        const now = new Date();
        for (let i = 6; i >= 0; i -= 1) {
          const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
          const key = d.toISOString().slice(0, 10);
          const item = { day: dayLabels[d.getDay()], sessions: 0, urgent: 0, emergency: 0 };
          weekBuckets.push(item);
          bucketMap.set(key, item);
        }
        for (const r of recentSessions) {
          const key = new Date(r.createdAt).toISOString().slice(0, 10);
          const b = bucketMap.get(key);
          if (b) {
            b.sessions += 1;
            if (r.finalUrgency === "URGENT") b.urgent += 1;
            if (r.finalUrgency === "EMERGENCY") b.emergency += 1;
          }
        }

        return res.json({
          stats: {
            usersCount,
            pendingDoctorsCount,
            verifiedDoctorsCount,
            specializationsCount,
            totalSessions,
            emergencyEscalations,
            appointmentsCount,
          },
          urgencyDistribution,
          weeklyTriageChart: weekBuckets,
        });
      } catch (err) {
        return next(err);
      }
    },

    async listUsers(req, res, next) {
      try {
        const { search = "", role = "ALL" } = req.query || {};
        const filter = {};
        if (role && role !== "ALL") filter.role = String(role).toUpperCase();
        if (search) {
          const escaped = String(search).trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
          filter.$or = [
            { name: { $regex: escaped, $options: "i" } },
            { email: { $regex: escaped, $options: "i" } },
          ];
        }
        const users = await User.find(filter).sort({ createdAt: -1 }).lean();
        return res.json({
          users: users.map((u) => ({
            id: String(u._id),
            name: u.name,
            email: u.email,
            phone: u.phone,
            role: u.role,
            status: u.accountStatus,
            emailVerified: u.emailVerified,
            phoneVerified: u.phoneVerified,
            createdAt: u.createdAt,
          })),
        });
      } catch (err) {
        return next(err);
      }
    },

    async updateUserStatus(req, res, next) {
      try {
        const { id } = req.params;
        const { accountStatus } = req.body || {};
        if (!mongoose.Types.ObjectId.isValid(id)) {
          return res.status(400).json({ error: "Invalid user ID.", code: "INVALID_ID" });
        }
        if (!Object.values(ACCOUNT_STATUS).includes(accountStatus)) {
          return res.status(400).json({ error: "Invalid accountStatus.", code: "VALIDATION_ERROR" });
        }
        if (String(id) === String(req.user._id)) {
          return res.status(400).json({ error: "Admin cannot suspend own account.", code: "SELF_ACTION_BLOCKED" });
        }
        const user = await User.findByIdAndUpdate(id, { $set: { accountStatus } }, { new: true });
        if (!user) {
          return res.status(404).json({ error: "User not found.", code: "NOT_FOUND" });
        }
        return res.json({ message: `User status updated to ${accountStatus}.`, user: user.toJSON() });
      } catch (err) {
        return next(err);
      }
    },

    async listDoctors(_req, res, next) {
      try {
        const doctors = await DoctorProfile.find()
          .populate("userId", "name email accountStatus")
          .sort({ verificationStatus: 1, createdAt: -1 })
          .lean();

        return res.json({
          doctors: doctors.map((d) => ({
            id: String(d._id),
            userId: String(d.userId?._id || d.userId),
            name: d.userId?.name || "Doctor",
            email: d.userId?.email || "",
            specialization: d.specializationName,
            qualification: d.qualification,
            registrationNumber: d.registrationNumber,
            hospital: d.hospital,
            city: d.city,
            consultationFee: d.consultationFee,
            verificationStatus: d.verificationStatus,
          })),
        });
      } catch (err) {
        return next(err);
      }
    },

    async verifyDoctor(req, res, next) {
      try {
        const { id } = req.params;
        const { verificationStatus } = req.body || {};
        if (!mongoose.Types.ObjectId.isValid(id)) {
          return res.status(400).json({ error: "Invalid doctor profile ID.", code: "INVALID_ID" });
        }
        if (!Object.values(DOCTOR_VERIFICATION_STATUS).includes(verificationStatus)) {
          return res.status(400).json({ error: "Invalid verificationStatus.", code: "VALIDATION_ERROR" });
        }

        const doctor = await DoctorProfile.findByIdAndUpdate(
          id,
          {
            $set: {
              verificationStatus,
              verifiedAt: verificationStatus === DOCTOR_VERIFICATION_STATUS.VERIFIED ? new Date() : null,
              verifiedBy: req.user._id,
            },
          },
          { new: true }
        ).populate("userId", "name email");

        if (!doctor) {
          return res.status(404).json({ error: "Doctor profile not found.", code: "NOT_FOUND" });
        }
        return res.json({
          message: `Doctor verification updated to ${verificationStatus}.`,
          doctor,
        });
      } catch (err) {
        return next(err);
      }
    },

    async listAllAppointments(req, res, next) {
      try {
        const filter = {};
        if (req.query?.status && req.query.status !== "ALL") {
          filter.status = String(req.query.status).toUpperCase();
        }
        const rows = await Appointment.find(filter)
          .populate("patientId", "name")
          .populate({ path: "doctorId", populate: { path: "userId", select: "name" } })
          .sort({ slotStart: -1 })
          .lean();

        return res.json({
          appointments: rows.map((a) => ({
            id: String(a._id),
            patientName: a.patientId?.name || "Patient",
            doctorName: a.doctorId?.userId?.name || "Doctor",
            specialization: a.specializationName,
            date: a.date,
            slot: a.slot,
            urgency: a.urgency,
            status: a.status,
          })),
        });
      } catch (err) {
        return next(err);
      }
    },

    async listSpecializations(_req, res, next) {
      try {
        const specs = await Specialization.find().sort({ name: 1 }).lean();
        const counts = await DoctorProfile.aggregate([
          { $group: { _id: "$specializationId", count: { $sum: 1 } } },
        ]);
        const countMap = new Map(counts.map((c) => [String(c._id), c.count]));
        return res.json({
          specializations: specs.map((s) => ({
            ...s,
            id: String(s._id),
            doctorsCount: countMap.get(String(s._id)) || 0,
          })),
        });
      } catch (err) {
        return next(err);
      }
    },

    async createSpecialization(req, res, next) {
      try {
        const { name, symptomHint = "", description = "" } = req.body || {};
        if (typeof name !== "string" || name.trim().length < 2) {
          return res.status(400).json({ error: "Specialization name is required.", code: "VALIDATION_ERROR" });
        }
        const slug = name.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
        const spec = await Specialization.create({
          name: name.trim(),
          slug,
          symptomHint: symptomHint.trim(),
          description: description.trim(),
          active: true,
        });
        return res.status(201).json({
          message: "Specialization created.",
          specialization: { ...spec.toObject(), id: String(spec._id), doctorsCount: 0 },
        });
      } catch (err) {
        return next(err);
      }
    },

    async deleteSpecialization(req, res, next) {
      try {
        const { id } = req.params;
        if (!mongoose.Types.ObjectId.isValid(id)) {
          return res.status(400).json({ error: "Invalid specialization ID.", code: "INVALID_ID" });
        }
        const inUse = await DoctorProfile.countDocuments({ specializationId: id });
        if (inUse > 0) {
          return res.status(409).json({
            error: "Cannot delete specialization assigned to existing doctors.",
            code: "SPECIALIZATION_IN_USE",
          });
        }
        await Specialization.findByIdAndDelete(id);
        return res.json({ message: "Specialization removed." });
      } catch (err) {
        return next(err);
      }
    },
  };
}
