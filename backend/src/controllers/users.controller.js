import { PatientProfile } from "../models/PatientProfile.model.js";
import { User } from "../models/User.model.js";

export function createUsersController() {
  return {
    async getMyProfile(req, res, next) {
      try {
        let profile = await PatientProfile.findOne({ userId: req.user._id });
        if (!profile && req.user.role === "PATIENT") {
          profile = await PatientProfile.create({ userId: req.user._id });
        }
        return res.json({
          user: req.user.toJSON(),
          profile: profile || null,
        });
      } catch (err) {
        return next(err);
      }
    },

    async updateMyProfile(req, res, next) {
      try {
        const {
          name,
          age,
          gender,
          bloodGroup,
          city,
          preferredLanguage,
          allergies,
          chronicConditions,
          emergencyContact,
        } = req.body || {};

        if (typeof name === "string" && name.trim().length >= 2 && name.trim().length <= 100) {
          req.user.name = name.trim();
          await req.user.save();
        }

        const toList = (val) => {
          if (Array.isArray(val)) return val.map((x) => String(x).trim()).filter(Boolean);
          if (typeof val === "string") return val.split(",").map((x) => x.trim()).filter(Boolean);
          return undefined;
        };

        const updates = {};
        if (age !== undefined && age !== null && age !== "") {
          const nAge = Number(age);
          if (Number.isNaN(nAge) || nAge < 0 || nAge > 120) {
            return res.status(400).json({ error: "Age must be between 0 and 120.", code: "VALIDATION_ERROR" });
          }
          updates.age = nAge;
        }
        if (gender) updates.gender = gender;
        if (typeof bloodGroup === "string") updates.bloodGroup = bloodGroup.trim();
        if (typeof city === "string") updates.city = city.trim();
        if (preferredLanguage && ["en", "hi-en"].includes(preferredLanguage)) {
          updates.preferredLanguage = preferredLanguage;
        }
        const parsedAllergies = toList(allergies);
        if (parsedAllergies !== undefined) updates.allergies = parsedAllergies;
        const parsedConditions = toList(chronicConditions);
        if (parsedConditions !== undefined) updates.chronicConditions = parsedConditions;
        if (emergencyContact && typeof emergencyContact === "object") {
          updates.emergencyContact = {
            name: String(emergencyContact.name || "").trim(),
            relation: String(emergencyContact.relation || "").trim(),
            phone: String(emergencyContact.phone || "").trim(),
          };
        }

        const profile = await PatientProfile.findOneAndUpdate(
          { userId: req.user._id },
          { $set: updates, $setOnInsert: { userId: req.user._id } },
          { new: true, upsert: true, runValidators: true }
        );

        return res.json({
          message: "Profile updated successfully.",
          user: req.user.toJSON(),
          profile,
        });
      } catch (err) {
        return next(err);
      }
    },

    async updateMySettings(req, res, next) {
      try {
        const { preferredLanguage, emailAlerts, shareSummaryWithDoctors } = req.body || {};
        const updates = {};
        if (preferredLanguage && ["en", "hi-en"].includes(preferredLanguage)) {
          updates.preferredLanguage = preferredLanguage;
        }
        if (typeof emailAlerts === "boolean") {
          updates["preferences.emailAlerts"] = emailAlerts;
        }
        if (typeof shareSummaryWithDoctors === "boolean") {
          updates["preferences.shareSummaryWithDoctors"] = shareSummaryWithDoctors;
        }

        const profile = await PatientProfile.findOneAndUpdate(
          { userId: req.user._id },
          { $set: updates, $setOnInsert: { userId: req.user._id } },
          { new: true, upsert: true }
        );

        return res.json({
          message: "Preferences saved.",
          profile,
        });
      } catch (err) {
        return next(err);
      }
    },
  };
}
