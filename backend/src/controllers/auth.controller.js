import bcrypt from "bcryptjs";
import { env } from "../config/env.js";
import { DOCTOR_VERIFICATION_STATUS, DoctorProfile } from "../models/DoctorProfile.model.js";
import { OTP_PURPOSES } from "../models/OtpVerification.model.js";
import { PatientProfile } from "../models/PatientProfile.model.js";
import { Specialization } from "../models/Specialization.model.js";
import { ACCOUNT_STATUS, USER_ROLES, User } from "../models/User.model.js";
import { consumeResetToken, createOtpRecord, verifyOtpRecord } from "../services/auth/otp.service.js";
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
import { sendOtpEmail } from "../services/notifications/email.service.js";
import { sendOtpSms } from "../services/notifications/sms.service.js";
import {
  isValidEmail,
  isValidOtp,
  maskEmail,
  maskPhone,
  normalizeEmail,
  normalizePhone,
  validatePasswordStrength,
} from "../utils/validators.js";

const MAX_FAILED_LOGINS = 5;
const LOCK_DURATION_MS = 15 * 60 * 1000;
// Precomputed dummy bcrypt hash to equalize timing when login email does not exist
const DUMMY_HASH = "$2a$04$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy";

export function createAuthController({
  sendEmailFn = sendOtpEmail,
  sendSmsFn = sendOtpSms,
} = {}) {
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
        const normalizedPhone = normalizePhone(phone);
        if (!normalizedPhone) {
          errors.push("Please provide a valid mobile number including country code (e.g. +919876543210).");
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
            existingByEmail.accountStatus === ACCOUNT_STATUS.PENDING_VERIFICATION
              ? "This email is already registered and pending verification. Please complete OTP verification."
              : "An account with this email address already exists.",
            409,
            "DUPLICATE_EMAIL",
            { email: existingByEmail.email }
          );
        }

        const existingVerifiedPhone = await User.findOne({
          normalizedPhone,
          phoneVerified: true,
        });
        if (existingVerifiedPhone) {
          throw new AuthError(
            "This mobile number is already verified on another account.",
            409,
            "DUPLICATE_VERIFIED_PHONE"
          );
        }

        const passwordHash = await bcrypt.hash(password, env.bcryptSaltRounds);
        const user = await User.create({
          name: name.trim(),
          email: email.trim(),
          normalizedEmail,
          phone: phone.trim(),
          normalizedPhone,
          passwordHash,
          role: requestedRole,
          emailVerified: false,
          phoneVerified: false,
          accountStatus: ACCOUNT_STATUS.PENDING_VERIFICATION,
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

        const { otp, expiresInSeconds, resendCooldownSeconds } = await createOtpRecord({
          userId: user._id,
          purpose: OTP_PURPOSES.EMAIL_VERIFICATION,
          target: normalizedEmail,
          enforceCooldown: false,
        });

        const delivery = await sendEmailFn({
          to: normalizedEmail,
          recipientName: user.name,
          otp,
          purpose: OTP_PURPOSES.EMAIL_VERIFICATION,
        });

        return res.status(201).json({
          message: "Registration successful. Please verify your email address with the 6-digit OTP.",
          user: user.toJSON(),
          nextStep: "VERIFY_EMAIL",
          expiresInSeconds,
          resendCooldownSeconds,
          delivery,
        });
      } catch (err) {
        return next(err);
      }
    },

    async sendEmailOtp(req, res, next) {
      try {
        const { email } = req.body || {};
        if (!isValidEmail(email)) {
          throw new AuthError("Please provide a valid email address.", 400, "INVALID_EMAIL");
        }

        const normalizedEmail = normalizeEmail(email);
        const user = await User.findOne({ normalizedEmail });
        if (!user) {
          throw new AuthError("No registration record found for this email.", 404, "USER_NOT_FOUND");
        }
        if (user.emailVerified) {
          throw new AuthError("Email address is already verified.", 400, "EMAIL_ALREADY_VERIFIED");
        }

        const { otp, expiresInSeconds, resendCooldownSeconds } = await createOtpRecord({
          userId: user._id,
          purpose: OTP_PURPOSES.EMAIL_VERIFICATION,
          target: normalizedEmail,
          enforceCooldown: true,
        });

        const delivery = await sendEmailFn({
          to: normalizedEmail,
          recipientName: user.name,
          otp,
          purpose: OTP_PURPOSES.EMAIL_VERIFICATION,
        });

        return res.json({
          message: "Verification OTP sent to your email address.",
          emailMasked: maskEmail(normalizedEmail),
          expiresInSeconds,
          resendCooldownSeconds,
          delivery,
        });
      } catch (err) {
        return next(err);
      }
    },

    async verifyEmailOtp(req, res, next) {
      try {
        const { email, otp } = req.body || {};
        if (!isValidEmail(email) || !isValidOtp(otp)) {
          throw new AuthError(
            "Valid email address and 6-digit OTP are required.",
            400,
            "VALIDATION_ERROR"
          );
        }

        const normalizedEmail = normalizeEmail(email);
        const user = await User.findOne({ normalizedEmail });
        if (!user) {
          throw new AuthError("Account not found for this email.", 404, "USER_NOT_FOUND");
        }
        if (user.emailVerified) {
          throw new AuthError("Email address is already verified.", 400, "EMAIL_ALREADY_VERIFIED");
        }

        await verifyOtpRecord({
          userId: user._id,
          purpose: OTP_PURPOSES.EMAIL_VERIFICATION,
          otp,
        });

        user.emailVerified = true;
        if (user.phoneVerified) {
          user.accountStatus = ACCOUNT_STATUS.ACTIVE;
        }
        await user.save();

        return res.json({
          message: user.phoneVerified
            ? "Email verified and account activated."
            : "Email verified successfully! Next, verify your mobile number to activate your account.",
          verified: true,
          emailVerified: true,
          phoneVerified: user.phoneVerified,
          accountStatus: user.accountStatus,
          nextStep: user.phoneVerified ? "LOGIN" : "VERIFY_PHONE",
          email: user.email,
          phoneMasked: maskPhone(user.normalizedPhone),
        });
      } catch (err) {
        return next(err);
      }
    },

    async sendPhoneOtp(req, res, next) {
      try {
        const { email } = req.body || {};
        if (!isValidEmail(email)) {
          throw new AuthError("Please provide your registered email address.", 400, "INVALID_EMAIL");
        }

        const normalizedEmail = normalizeEmail(email);
        const user = await User.findOne({ normalizedEmail });
        if (!user) {
          throw new AuthError("Account not found for this email.", 404, "USER_NOT_FOUND");
        }
        if (!user.emailVerified) {
          throw new AuthError(
            "Please verify your email address before verifying your mobile number.",
            403,
            "EMAIL_NOT_VERIFIED"
          );
        }
        if (user.phoneVerified) {
          throw new AuthError("Mobile number is already verified.", 400, "PHONE_ALREADY_VERIFIED");
        }

        const duplicatePhone = await User.findOne({
          normalizedPhone: user.normalizedPhone,
          phoneVerified: true,
          _id: { $ne: user._id },
        });
        if (duplicatePhone) {
          throw new AuthError(
            "This mobile number is already verified on another account.",
            409,
            "DUPLICATE_VERIFIED_PHONE"
          );
        }

        const { otp, expiresInSeconds, resendCooldownSeconds } = await createOtpRecord({
          userId: user._id,
          purpose: OTP_PURPOSES.PHONE_VERIFICATION,
          target: user.normalizedPhone,
          enforceCooldown: true,
        });

        const delivery = await sendSmsFn({
          to: user.normalizedPhone,
          otp,
        });

        return res.json({
          message: "Mobile verification OTP generated.",
          phoneMasked: maskPhone(user.normalizedPhone),
          expiresInSeconds,
          resendCooldownSeconds,
          delivery,
        });
      } catch (err) {
        return next(err);
      }
    },

    async verifyPhoneOtp(req, res, next) {
      try {
        const { email, otp } = req.body || {};
        if (!isValidEmail(email) || !isValidOtp(otp)) {
          throw new AuthError(
            "Valid email address and 6-digit OTP are required.",
            400,
            "VALIDATION_ERROR"
          );
        }

        const normalizedEmail = normalizeEmail(email);
        const user = await User.findOne({ normalizedEmail });
        if (!user) {
          throw new AuthError("Account not found for this email.", 404, "USER_NOT_FOUND");
        }
        if (!user.emailVerified) {
          throw new AuthError(
            "Please verify your email address first.",
            403,
            "EMAIL_NOT_VERIFIED"
          );
        }
        if (user.phoneVerified) {
          throw new AuthError("Mobile number is already verified.", 400, "PHONE_ALREADY_VERIFIED");
        }

        const duplicatePhone = await User.findOne({
          normalizedPhone: user.normalizedPhone,
          phoneVerified: true,
          _id: { $ne: user._id },
        });
        if (duplicatePhone) {
          throw new AuthError(
            "This mobile number is already verified on another account.",
            409,
            "DUPLICATE_VERIFIED_PHONE"
          );
        }

        await verifyOtpRecord({
          userId: user._id,
          purpose: OTP_PURPOSES.PHONE_VERIFICATION,
          otp,
        });

        user.phoneVerified = true;
        user.accountStatus = ACCOUNT_STATUS.ACTIVE;
        await user.save();

        return res.json({
          message: "Mobile number verified successfully! Your account is now active.",
          verified: true,
          emailVerified: true,
          phoneVerified: true,
          accountStatus: user.accountStatus,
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

        if (!user.emailVerified) {
          throw new AuthError(
            "Please verify your email address before signing in.",
            403,
            "EMAIL_NOT_VERIFIED",
            { email: user.email }
          );
        }

        if (!user.phoneVerified) {
          throw new AuthError(
            "Please verify your mobile number before signing in.",
            403,
            "PHONE_NOT_VERIFIED",
            { email: user.email, phoneMasked: maskPhone(user.normalizedPhone) }
          );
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

    async forgotPassword(req, res, next) {
      try {
        const { email } = req.body || {};
        if (!isValidEmail(email)) {
          throw new AuthError("Please enter a valid email address.", 400, "INVALID_EMAIL");
        }

        const genericResponse = {
          message:
            "If an account with that email exists, a 6-digit password reset verification code has been sent.",
          expiresInSeconds: env.otpExpiryMinutes * 60,
          resendCooldownSeconds: env.otpResendCooldownSeconds,
        };

        const normalizedEmail = normalizeEmail(email);
        const user = await User.findOne({ normalizedEmail });

        if (!user || user.accountStatus === ACCOUNT_STATUS.SUSPENDED) {
          return res.json(genericResponse);
        }

        const { otp } = await createOtpRecord({
          userId: user._id,
          purpose: OTP_PURPOSES.PASSWORD_RESET,
          target: normalizedEmail,
          enforceCooldown: true,
        });

        const delivery = await sendEmailFn({
          to: normalizedEmail,
          recipientName: user.name,
          otp,
          purpose: OTP_PURPOSES.PASSWORD_RESET,
        });

        // In production/test NEVER leak account existence via delivery metadata.
        // In local development only, show dev-mode notice if SMTP is unconfigured.
        if (env.nodeEnv === "development" && delivery?.mode === "development") {
          return res.json({ ...genericResponse, delivery });
        }

        return res.json(genericResponse);
      } catch (err) {
        return next(err);
      }
    },

    async verifyResetOtp(req, res, next) {
      try {
        const { email, otp } = req.body || {};
        if (!isValidEmail(email) || !isValidOtp(otp)) {
          throw new AuthError(
            "Valid email address and 6-digit OTP are required.",
            400,
            "VALIDATION_ERROR"
          );
        }

        const normalizedEmail = normalizeEmail(email);
        const user = await User.findOne({ normalizedEmail });
        if (!user) {
          throw new AuthError("Invalid or expired verification code.", 400, "OTP_INVALID");
        }

        const { resetToken } = await verifyOtpRecord({
          userId: user._id,
          purpose: OTP_PURPOSES.PASSWORD_RESET,
          otp,
          issueResetToken: true,
        });

        return res.json({
          verified: true,
          resetToken,
          message: "Verification code confirmed. You may now set a new password.",
        });
      } catch (err) {
        return next(err);
      }
    },

    async resetPassword(req, res, next) {
      try {
        const { email, resetToken, newPassword, confirmNewPassword } = req.body || {};
        const errors = [];

        if (!isValidEmail(email)) {
          errors.push("Valid email address is required.");
        }
        if (!resetToken || typeof resetToken !== "string") {
          errors.push("Verified reset token is required.");
        }
        errors.push(...validatePasswordStrength(newPassword));
        if (newPassword !== confirmNewPassword) {
          errors.push("Confirm new password must match new password.");
        }

        if (errors.length > 0) {
          throw new AuthError("Validation failed.", 400, "VALIDATION_ERROR", { details: errors });
        }

        const normalizedEmail = normalizeEmail(email);
        const user = await User.findOne({ normalizedEmail }).select("+passwordHash");
        if (!user) {
          throw new AuthError("Invalid or expired password reset request.", 400, "RESET_TOKEN_INVALID");
        }

        await consumeResetToken({ userId: user._id, resetToken });

        user.passwordHash = await bcrypt.hash(newPassword, env.bcryptSaltRounds);
        user.tokenVersion = (user.tokenVersion || 0) + 1;
        user.failedLoginAttempts = 0;
        user.lockUntil = null;
        await user.save();

        await revokeAllUserRefreshTokens(user._id);
        res.clearCookie(REFRESH_COOKIE_NAME, getClearRefreshCookieOptions());

        return res.json({
          message: "Password reset successful. All existing sessions have been signed out.",
        });
      } catch (err) {
        return next(err);
      }
    },

    me(req, res) {
      return res.json({ user: req.user.toJSON() });
    },
  };
}
