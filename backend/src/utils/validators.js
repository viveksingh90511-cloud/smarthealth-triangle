/**
 * Backend input normalization and validation helpers.
 * All validation is strictly enforced server-side regardless of frontend checks.
 */

const EMAIL_REGEX = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
const E164_PHONE_REGEX = /^\+[1-9]\d{7,14}$/;
const OTP_REGEX = /^\d{6}$/;

export function normalizeEmail(email) {
  if (typeof email !== "string") return "";
  return email.trim().toLowerCase();
}

export function isValidEmail(email) {
  const normalized = normalizeEmail(email);
  return normalized.length >= 5 && normalized.length <= 254 && EMAIL_REGEX.test(normalized);
}

/**
 * Normalize an international mobile number to E.164 format (e.g. "+919876543210").
 * Requires an explicit country code prefixed with "+". Returns null if invalid.
 */
export function normalizePhone(phone) {
  if (typeof phone !== "string") return null;
  const cleaned = phone.trim().replace(/[\s\-().]/g, "");
  if (!E164_PHONE_REGEX.test(cleaned)) {
    return null;
  }
  return cleaned;
}

export function validatePasswordStrength(password) {
  const errors = [];
  if (typeof password !== "string" || password.length < 8) {
    errors.push("Password must be at least 8 characters long.");
  }
  if (typeof password === "string" && password.length > 128) {
    errors.push("Password must not exceed 128 characters.");
  }
  if (typeof password === "string" && !/[A-Z]/.test(password)) {
    errors.push("Password must contain at least one uppercase letter.");
  }
  if (typeof password === "string" && !/[a-z]/.test(password)) {
    errors.push("Password must contain at least one lowercase letter.");
  }
  if (typeof password === "string" && !/[0-9]/.test(password)) {
    errors.push("Password must contain at least one number.");
  }
  if (typeof password === "string" && !/[^A-Za-z0-9]/.test(password)) {
    errors.push("Password must contain at least one special character.");
  }
  return errors;
}

export function isValidOtp(otp) {
  return typeof otp === "string" && OTP_REGEX.test(otp.trim());
}

export function maskEmail(email) {
  const normalized = normalizeEmail(email);
  const [local, domain] = normalized.split("@");
  if (!local || !domain) return "***";
  if (local.length <= 2) return `${local[0] || "*"}*@${domain}`;
  return `${local[0]}${"*".repeat(Math.min(local.length - 2, 5))}${local[local.length - 1]}@${domain}`;
}

export function maskPhone(phone) {
  if (!phone || phone.length < 6) return "***";
  return `${phone.slice(0, 3)}${"*".repeat(Math.max(phone.length - 7, 4))}${phone.slice(-4)}`;
}
