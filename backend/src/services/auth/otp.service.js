import crypto from "node:crypto";
import { env } from "../../config/env.js";
import { OTP_PURPOSES, OtpVerification } from "../../models/OtpVerification.model.js";
import { AuthError, hashToken } from "./token.service.js";

function computeOtpHash(otp, salt) {
  return crypto
    .createHmac("sha256", env.jwtAccessSecret)
    .update(`${salt}:${otp}`)
    .digest("hex");
}

function timingSafeHexEqual(a, b) {
  const bufA = Buffer.from(String(a), "hex");
  const bufB = Buffer.from(String(b), "hex");
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

/**
 * Generate a cryptographically secure 6-digit OTP and persist ONLY its salted HMAC hash.
 */
export async function createOtpRecord({
  userId,
  purpose,
  target,
  enforceCooldown = true,
  expiryMinutes = env.otpExpiryMinutes,
  maxAttempts = env.otpMaxAttempts,
}) {
  const now = new Date();

  if (enforceCooldown && env.otpResendCooldownSeconds > 0) {
    const latest = await OtpVerification.findOne({ userId, purpose }).sort({ createdAt: -1 });
    if (latest && latest.lastSentAt) {
      const elapsedSec = Math.floor((now.getTime() - latest.lastSentAt.getTime()) / 1000);
      const remainingSec = env.otpResendCooldownSeconds - elapsedSec;
      if (remainingSec > 0) {
        throw new AuthError(
          `Please wait ${remainingSec} seconds before requesting another OTP.`,
          429,
          "OTP_COOLDOWN",
          { retryAfterSeconds: remainingSec }
        );
      }
    }
  }

  // Invalidate any previously active OTPs for this user and purpose
  await OtpVerification.updateMany(
    { userId, purpose, usedAt: null, invalidatedAt: null },
    { $set: { invalidatedAt: now } }
  );

  const otp = crypto.randomInt(100000, 1000000).toString();
  const otpSalt = crypto.randomBytes(16).toString("hex");
  const otpHash = computeOtpHash(otp, otpSalt);
  const expiresAt = new Date(now.getTime() + expiryMinutes * 60 * 1000);

  const record = await OtpVerification.create({
    userId,
    purpose,
    target,
    otpHash,
    otpSalt,
    expiresAt,
    maxAttempts,
    lastSentAt: now,
  });

  return {
    otp,
    record,
    expiresInSeconds: expiryMinutes * 60,
    resendCooldownSeconds: env.otpResendCooldownSeconds,
  };
}

/**
 * Verify a submitted 6-digit OTP against the latest non-invalidated hash record.
 * Enforces single-use, expiration, and maximum attempt limits.
 */
export async function verifyOtpRecord({
  userId,
  purpose,
  otp,
  issueResetToken = false,
}) {
  const record = await OtpVerification.findOne({
    userId,
    purpose,
    invalidatedAt: null,
  }).sort({ createdAt: -1 });

  if (!record) {
    throw new AuthError(
      "No active verification code found. Please request a new OTP.",
      400,
      "OTP_NOT_FOUND"
    );
  }

  if (record.usedAt) {
    throw new AuthError(
      "This verification code has already been used. Please request a new OTP.",
      400,
      "OTP_ALREADY_USED"
    );
  }

  const now = new Date();
  if (record.expiresAt <= now) {
    throw new AuthError(
      "This verification code has expired. Please request a new OTP.",
      400,
      "OTP_EXPIRED"
    );
  }

  if (record.attempts >= record.maxAttempts) {
    throw new AuthError(
      "Maximum OTP verification attempts exceeded. Please request a new code.",
      429,
      "OTP_MAX_ATTEMPTS"
    );
  }

  const candidateHash = computeOtpHash(String(otp).trim(), record.otpSalt);
  const isMatch = timingSafeHexEqual(candidateHash, record.otpHash);

  if (!isMatch) {
    record.attempts += 1;
    await record.save();
    const remaining = Math.max(record.maxAttempts - record.attempts, 0);
    if (remaining === 0) {
      throw new AuthError(
        "Maximum OTP verification attempts exceeded. Please request a new code.",
        429,
        "OTP_MAX_ATTEMPTS",
        { remainingAttempts: 0 }
      );
    }
    throw new AuthError(
      `Invalid OTP. You have ${remaining} attempt(s) remaining.`,
      400,
      "OTP_INVALID",
      { remainingAttempts: remaining }
    );
  }

  record.usedAt = now;

  let resetToken = null;
  if (issueResetToken && purpose === OTP_PURPOSES.PASSWORD_RESET) {
    resetToken = crypto.randomBytes(32).toString("hex");
    record.resetTokenHash = hashToken(resetToken);
    record.resetTokenExpiresAt = new Date(now.getTime() + 10 * 60 * 1000);
  }

  await record.save();
  return { verified: true, record, resetToken };
}

/**
 * Consume a verified single-use password-reset token and invalidate all outstanding reset OTPs.
 */
export async function consumeResetToken({ userId, resetToken }) {
  if (!resetToken || typeof resetToken !== "string") {
    throw new AuthError("Password reset token is required.", 400, "RESET_TOKEN_REQUIRED");
  }

  const tokenHash = hashToken(resetToken);
  const now = new Date();

  const record = await OtpVerification.findOne({
    userId,
    purpose: OTP_PURPOSES.PASSWORD_RESET,
    resetTokenHash: tokenHash,
    usedAt: { $ne: null },
    resetTokenUsedAt: null,
  });

  if (!record || !record.resetTokenExpiresAt || record.resetTokenExpiresAt <= now) {
    throw new AuthError(
      "Password reset session is invalid or expired. Please request a new reset OTP.",
      400,
      "RESET_TOKEN_INVALID"
    );
  }

  record.resetTokenUsedAt = now;
  await record.save();

  // Invalidate any other outstanding password-reset OTPs for this user
  await OtpVerification.updateMany(
    {
      userId,
      purpose: OTP_PURPOSES.PASSWORD_RESET,
      _id: { $ne: record._id },
      invalidatedAt: null,
    },
    { $set: { invalidatedAt: now } }
  );

  return record;
}
