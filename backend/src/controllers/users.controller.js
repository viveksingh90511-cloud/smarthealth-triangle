import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { env } from "../config/env.js";
import { PatientProfile } from "../models/PatientProfile.model.js";
import { USER_ROLES, User } from "../models/User.model.js";

function getAvatarsRoot() {
  return path.resolve(process.cwd(), env.uploadDir, "avatars");
}

function resolveSafeAvatarPath(fileName) {
  if (!fileName || typeof fileName !== "string") return null;
  const safeBase = path.basename(fileName);
  if (!safeBase || safeBase === "." || safeBase === "..") return null;
  const avatarsRoot = getAvatarsRoot();
  const resolved = path.resolve(avatarsRoot, safeBase);
  if (!resolved.startsWith(avatarsRoot + path.sep)) return null;
  return resolved;
}

async function removeAvatarFileSafe(fileName) {
  const filePath = resolveSafeAvatarPath(fileName);
  if (!filePath) return;
  try {
    await fs.unlink(filePath);
  } catch (err) {
    if (err?.code !== "ENOENT") throw err;
  }
}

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

        if (req.user.role === USER_ROLES.ADMIN) {
          return res.json({
            message: "Profile updated successfully.",
            user: req.user.toJSON(),
            profile: null,
          });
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

    async uploadMyAvatar(req, res, next) {
      try {
        if (!req.file || !req.validatedAvatar) {
          return res.status(400).json({
            error: "Please attach a valid JPG, PNG, or WEBP profile photo.",
            code: "FILE_REQUIRED",
          });
        }

        const user = await User.findById(req.user._id).select("+profilePhotoFile");
        if (!user) {
          return res.status(404).json({ error: "User account not found.", code: "NOT_FOUND" });
        }

        const avatarsRoot = getAvatarsRoot();
        await fs.mkdir(avatarsRoot, { recursive: true });

        const storedFileName = `${crypto.randomUUID()}${req.validatedAvatar.safeExt}`;
        const destPath = resolveSafeAvatarPath(storedFileName);
        if (!destPath) {
          return res.status(400).json({ error: "Invalid avatar storage path.", code: "INVALID_PATH" });
        }

        await fs.writeFile(destPath, req.file.buffer);
        const previousFile = user.profilePhotoFile;

        user.profilePhotoFile = storedFileName;
        user.profilePhotoMimeType = req.validatedAvatar.normalizedMime;
        user.profilePhotoUpdatedAt = new Date();
        user.profilePhotoUrl = `/api/users/me/avatar?v=${Date.now()}`;
        await user.save();

        if (previousFile && previousFile !== storedFileName) {
          await removeAvatarFileSafe(previousFile).catch(() => {});
        }

        return res.json({
          message: "Profile photo updated successfully.",
          profilePhotoUrl: user.profilePhotoUrl,
          user: user.toJSON(),
        });
      } catch (err) {
        return next(err);
      }
    },

    async getMyAvatar(req, res, next) {
      try {
        const user = await User.findById(req.user._id).select("+profilePhotoFile");
        if (!user?.profilePhotoFile) {
          return res.status(404).json({
            error: "No profile photo uploaded.",
            code: "AVATAR_NOT_FOUND",
          });
        }

        const filePath = resolveSafeAvatarPath(user.profilePhotoFile);
        if (!filePath) {
          return res.status(403).json({ error: "Invalid avatar storage path.", code: "FORBIDDEN" });
        }

        const exists = await fs.access(filePath).then(() => true).catch(() => false);
        if (!exists) {
          return res.status(404).json({
            error: "Stored profile photo file not found.",
            code: "FILE_MISSING",
          });
        }

        res.setHeader("Content-Type", user.profilePhotoMimeType || "image/jpeg");
        res.setHeader("Cross-Origin-Resource-Policy", "cross-origin");
        res.setHeader("Cache-Control", "private, max-age=3600");
        res.setHeader("X-Content-Type-Options", "nosniff");
        res.setHeader("Content-Disposition", "inline");
        return res.sendFile(filePath);
      } catch (err) {
        return next(err);
      }
    },

    async deleteMyAvatar(req, res, next) {
      try {
        const user = await User.findById(req.user._id).select("+profilePhotoFile");
        if (!user) {
          return res.status(404).json({ error: "User account not found.", code: "NOT_FOUND" });
        }

        const previousFile = user.profilePhotoFile;
        user.profilePhotoFile = "";
        user.profilePhotoMimeType = "";
        user.profilePhotoUrl = "";
        user.profilePhotoUpdatedAt = null;
        await user.save();

        if (previousFile) {
          await removeAvatarFileSafe(previousFile).catch(() => {});
        }

        return res.json({
          message: "Profile photo removed.",
          user: user.toJSON(),
        });
      } catch (err) {
        return next(err);
      }
    },

    forbidOtherUserAvatar(req, res, next) {
      if (String(req.params.userId) !== String(req.user._id)) {
        return res.status(403).json({
          error: "Access denied. You can only access or modify your own profile photo.",
          code: "FORBIDDEN",
        });
      }
      return next();
    },

    async getUserAvatar(req, res, next) {
      if (String(req.params.userId) !== String(req.user._id)) {
        return res.status(403).json({
          error: "Access denied. You can only access or modify your own profile photo.",
          code: "FORBIDDEN",
        });
      }
      return this.getMyAvatar(req, res, next);
    },
  };
}
