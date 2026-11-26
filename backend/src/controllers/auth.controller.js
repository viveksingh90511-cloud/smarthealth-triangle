import bcrypt from "bcryptjs";
import { env } from "../config/env.js";
import { DOCTOR_VERIFICATION_STATUS, DoctorProfile } from "../models/DoctorProfile.model.js";
import { PatientProfile } from "../models/PatientProfile.model.js";
import { Specialization } from "../models/Specialization.model.js";
import { ACCOUNT_STATUS, USER_ROLES, User } from "../models/User.model.js";
import {
  AuthError,
  REFRESH_COOKIE_NAME,
  getClearRefreshCookieOptions,
  getRefreshCookieOptions,
  issueRefreshSession,
  revokeAllUserRefreshTokens,
  revokeRefreshToken,
  rotateRefreshSession,
  signAccessToken,
} from "../services/auth/token.service.js";
import {
  isValidEmail,
  normalizeEmail,
  normalizePhone,
  validatePasswordStrength,
} from "../utils/validators.js";

const MAX_FAILED_LOGINS = 5;
const LOCK_DURATION_MS = 15 * 60 * 1000;
// Precomputed dummy bcrypt hash to equalize timing when login email does not exist
const DUMMY_HASH = "$2a$04$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy";

export function createAuthController() {
  return {
    async register(req, res, next) {
      try {
        const {
          name,
          email,
          phone,
          password,
          confirmPassword,
          acceptTerms,
          role = USER_ROLES.PATIENT,
        } = req.body || {};

        const errors = [];
        if (typeof name !== "string" || name.trim().length < 2 || name.trim().length > 100) {
          errors.push("Full name is required (2–100 characters).");
        }
        if (!isValidEmail(email)) {
          errors.push("Please provide a valid Gmail / email address.");
        }
        let normalizedPhone = "";
        let cleanedPhone = "";
        if (typeof phone === "string" && phone.trim().length > 0) {
          normalizedPhone = normalizePhone(phone) || "";
          if (!normalizedPhone) {
            errors.push("Please provide a valid mobile number including country code (e.g. +919876543210).");
          } else {
            cleanedPhone = phone.trim();
          }
        }
        const passwordErrors = validatePasswordStrength(password);
        errors.push(...passwordErrors);

        if (password !== confirmPassword) {
          errors.push("Confirm password must match password.");
        }
        if (acceptTerms !== true) {
          errors.push("You must accept the Terms and Conditions.");
        }

        const requestedRole = String(role || USER_ROLES.PATIENT).toUpperCase();
        if (requestedRole === USER_ROLES.ADMIN) {
          throw new AuthError(
            "Public registration cannot create an administrator account.",
            403,
            "ADMIN_REGISTRATION_FORBIDDEN"
          );
        }
        if (![USER_ROLES.PATIENT, USER_ROLES.DOCTOR].includes(requestedRole)) {
          errors.push("Role must be PATIENT or DOCTOR.");
        }

        if (errors.length > 0) {
          throw new AuthError("Validation failed.", 400, "VALIDATION_ERROR", { details: errors });
        }

        const normalizedEmail = normalizeEmail(email);

        const existingByEmail = await User.findOne({ normalizedEmail });
        if (existingByEmail) {
          throw new AuthError(
            "An account with this email address already exists. Please sign in.",
            409,
            "DUPLICATE_EMAIL",
            { email: existingByEmail.email }
          );
        }

        const passwordHash = await bcrypt.hash(password, env.bcryptSaltRounds);
        const user = await User.create({
          name: name.trim(),
          email: email.trim(),
          normalizedEmail,
          phone: cleanedPhone,
          normalizedPhone,
          passwordHash,
          role: requestedRole,
          emailVerified: true,
          accountStatus: ACCOUNT_STATUS.ACTIVE,
          termsAcceptedAt: new Date(),
        });

        if (requestedRole === USER_ROLES.PATIENT) {
          await PatientProfile.create({ userId: user._id });
        } else if (requestedRole === USER_ROLES.DOCTOR) {
          let defaultSpec = await Specialization.findOne({ slug: "general-physician" });
          if (!defaultSpec) {
            defaultSpec = await Specialization.findOneAndUpdate(
              { slug: "general-physician" },
              { $setOnInsert: { name: "General Physician", slug: "general-physician", active: true } },
              { upsert: true, new: true }
            );
          }
          await DoctorProfile.create({
            userId: user._id,
            specializationId: defaultSpec._id,
            specializationName: defaultSpec.name,
            registrationNumber: `PENDING-${String(user._id).slice(-6).toUpperCase()}`,
            verificationStatus: DOCTOR_VERIFICATION_STATUS.PENDING,
          });
        }

        return res.status(201).json({
          message: "Registration successful! You can now sign in.",
          user: user.toJSON(),
          nextStep: "LOGIN",
        });
      } catch (err) {
        return next(err);
      }
    },

    async login(req, res, next) {
      try {
        const { email, password, rememberMe = false } = req.body || {};
        if (!isValidEmail(email) || typeof password !== "string" || !password) {
          throw new AuthError("Email and password are required.", 400, "VALIDATION_ERROR");
        }

        const normalizedEmail = normalizeEmail(email);
        const user = await User.findOne({ normalizedEmail }).select("+passwordHash");

        if (!user) {
          await bcrypt.compare(password, DUMMY_HASH);
          throw new AuthError("Invalid email or password.", 401, "INVALID_CREDENTIALS");
        }

        if (user.lockUntil && user.lockUntil > new Date()) {
          const retryAfterSeconds = Math.ceil((user.lockUntil.getTime() - Date.now()) / 1000);
          throw new AuthError(
            "Account temporarily locked due to repeated failed login attempts. Please try again later.",
            429,
            "ACCOUNT_LOCKED",
            { retryAfterSeconds }
          );
        }

        const passwordMatch = await bcrypt.compare(password, user.passwordHash);
        if (!passwordMatch) {
          user.failedLoginAttempts = (user.failedLoginAttempts || 0) + 1;
          if (user.failedLoginAttempts >= MAX_FAILED_LOGINS) {
            user.lockUntil = new Date(Date.now() + LOCK_DURATION_MS);
          }
          await user.save();
          throw new AuthError("Invalid email or password.", 401, "INVALID_CREDENTIALS");
        }

        if (user.accountStatus !== ACCOUNT_STATUS.ACTIVE) {
          throw new AuthError(
            "Your account is not active. Please contact support.",
            403,
            "ACCOUNT_INACTIVE"
          );
        }

        user.failedLoginAttempts = 0;
        user.lockUntil = null;
        await user.save();

        const accessToken = signAccessToken(user);
        const refreshSession = await issueRefreshSession(user, {
          rememberMe: Boolean(rememberMe),
          userAgent: req.headers["user-agent"] || "",
          ipAddress: req.ip || "",
        });

        res.cookie(
          REFRESH_COOKIE_NAME,
          refreshSession.refreshToken,
          getRefreshCookieOptions(refreshSession.maxAgeMs)
        );

        return res.json({
          message: "Login successful.",
          accessToken,
          expiresIn: env.jwtAccessExpiresIn,
          user: user.toJSON(),
        });
      } catch (err) {
        return next(err);
      }
    },

    async refresh(req, res, next) {
      try {
        const rawRefreshToken = req.cookies?.[REFRESH_COOKIE_NAME];
        const rotated = await rotateRefreshSession(rawRefreshToken, {
          userAgent: req.headers["user-agent"] || "",
          ipAddress: req.ip || "",
        });

        res.cookie(
          REFRESH_COOKIE_NAME,
          rotated.refreshToken,
          getRefreshCookieOptions(rotated.maxAgeMs)
        );

        return res.json({
          accessToken: rotated.accessToken,
          expiresIn: env.jwtAccessExpiresIn,
          user: rotated.user.toJSON(),
        });
      } catch (err) {
        res.clearCookie(REFRESH_COOKIE_NAME, getClearRefreshCookieOptions());
        return next(err);
      }
    },

    async logout(req, res, next) {
      try {
        const rawRefreshToken = req.cookies?.[REFRESH_COOKIE_NAME];
        await revokeRefreshToken(rawRefreshToken);
        res.clearCookie(REFRESH_COOKIE_NAME, getClearRefreshCookieOptions());
        return res.json({ message: "Logged out successfully." });
      } catch (err) {
        return next(err);
      }
    },

    me(req, res) {
      return res.json({ user: req.user.toJSON() });
    },
  };
}
