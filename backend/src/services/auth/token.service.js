import crypto from "node:crypto";
import jwt from "jsonwebtoken";
import { env } from "../../config/env.js";
import { RefreshToken } from "../../models/RefreshToken.model.js";
import { ACCOUNT_STATUS, User } from "../../models/User.model.js";

export const REFRESH_COOKIE_NAME = "sht_refresh_token";

export class AuthError extends Error {
  constructor(message, statusCode = 401, code = "AUTH_ERROR", extra = {}) {
    super(message);
    this.name = "AuthError";
    this.statusCode = statusCode;
    this.code = code;
    Object.assign(this, extra);
  }
}

export function hashToken(rawToken) {
  return crypto.createHash("sha256").update(String(rawToken)).digest("hex");
}

function durationToMs(expr, fallbackMs) {
  if (typeof expr === "number") return expr * 1000;
  const match = String(expr || "").trim().match(/^(\d+)([smhd])$/i);
  if (!match) return fallbackMs;
  const amount = Number(match[1]);
  const unit = match[2].toLowerCase();
  const multipliers = { s: 1000, m: 60_000, h: 3_600_000, d: 86_400_000 };
  return amount * (multipliers[unit] || 1000);
}

export function signAccessToken(user) {
  return jwt.sign(
    {
      sub: String(user._id),
      role: user.role,
      tv: user.tokenVersion,
    },
    env.jwtAccessSecret,
    { expiresIn: env.jwtAccessExpiresIn }
  );
}

export function verifyAccessToken(token) {
  try {
    return jwt.verify(token, env.jwtAccessSecret);
  } catch {
    throw new AuthError("Invalid or expired access token.", 401, "INVALID_ACCESS_TOKEN");
  }
}

function resolveCookieSameSite() {
  const raw = String(env.cookieSameSite || "").toLowerCase();
  if (["strict", "lax", "none"].includes(raw)) {
    return raw;
  }
  return env.isProduction ? "strict" : "lax";
}

export function getRefreshCookieOptions(maxAgeMs) {
  const sameSite = resolveCookieSameSite();
  return {
    httpOnly: true,
    secure: env.isProduction || sameSite === "none",
    sameSite,
    path: "/api/auth",
    maxAge: maxAgeMs,
  };
}

export function getClearRefreshCookieOptions() {
  const sameSite = resolveCookieSameSite();
  return {
    httpOnly: true,
    secure: env.isProduction || sameSite === "none",
    sameSite,
    path: "/api/auth",
  };
}

export async function issueRefreshSession(
  user,
  { rememberMe = false, familyId = crypto.randomUUID(), userAgent = "", ipAddress = "" } = {}
) {
  const expiresIn = rememberMe ? env.jwtRememberRefreshExpiresIn : env.jwtRefreshExpiresIn;
  const maxAgeMs = durationToMs(expiresIn, rememberMe ? 30 * 86_400_000 : 7 * 86_400_000);
  const jti = crypto.randomUUID();

  const refreshToken = jwt.sign(
    {
      sub: String(user._id),
      jti,
      fam: familyId,
      tv: user.tokenVersion,
      rm: Boolean(rememberMe),
    },
    env.jwtRefreshSecret,
    { expiresIn }
  );

  const tokenHash = hashToken(refreshToken);
  const expiresAt = new Date(Date.now() + maxAgeMs);

  await RefreshToken.create({
    userId: user._id,
    tokenHash,
    familyId,
    rememberMe: Boolean(rememberMe),
    expiresAt,
    userAgent: String(userAgent || "").slice(0, 250),
    ipAddress: String(ipAddress || "").slice(0, 64),
  });

  return { refreshToken, tokenHash, familyId, expiresAt, maxAgeMs };
}

/**
 * Verify and rotate a refresh token.
 * If an already-revoked refresh token is replayed, revokes the entire token family.
 */
export async function rotateRefreshSession(rawRefreshToken, { userAgent = "", ipAddress = "" } = {}) {
  if (!rawRefreshToken) {
    throw new AuthError("Refresh token is missing.", 401, "MISSING_REFRESH_TOKEN");
  }

  let payload;
  try {
    payload = jwt.verify(rawRefreshToken, env.jwtRefreshSecret);
  } catch {
    throw new AuthError("Invalid or expired refresh token.", 401, "INVALID_REFRESH_TOKEN");
  }

  const tokenHash = hashToken(rawRefreshToken);
  const existing = await RefreshToken.findOne({ tokenHash });

  if (!existing) {
    throw new AuthError("Refresh session not recognized.", 401, "REFRESH_NOT_FOUND");
  }

  // Refresh-token reuse detection: revoke the entire family immediately
  if (existing.revokedAt) {
    await RefreshToken.updateMany(
      { familyId: existing.familyId, revokedAt: null },
      { $set: { revokedAt: new Date() } }
    );
    throw new AuthError(
      "Refresh token reuse detected. All sessions in this family have been revoked.",
      401,
      "REFRESH_TOKEN_REUSED"
    );
  }

  if (existing.expiresAt <= new Date()) {
    throw new AuthError("Refresh token has expired.", 401, "REFRESH_TOKEN_EXPIRED");
  }

  const user = await User.findById(payload.sub);
  if (
    !user ||
    !user.emailVerified ||
    user.accountStatus !== ACCOUNT_STATUS.ACTIVE ||
    user.tokenVersion !== payload.tv
  ) {
    existing.revokedAt = new Date();
    await existing.save();
    throw new AuthError("Session is no longer valid. Please sign in again.", 401, "SESSION_INVALIDATED");
  }

  const nextSession = await issueRefreshSession(user, {
    rememberMe: existing.rememberMe,
    familyId: existing.familyId,
    userAgent,
    ipAddress,
  });

  existing.revokedAt = new Date();
  existing.replacedByTokenHash = nextSession.tokenHash;
  await existing.save();

  const accessToken = signAccessToken(user);

  return {
    user,
    accessToken,
    refreshToken: nextSession.refreshToken,
    maxAgeMs: nextSession.maxAgeMs,
  };
}

export async function revokeRefreshToken(rawRefreshToken) {
  if (!rawRefreshToken) return;
  const tokenHash = hashToken(rawRefreshToken);
  await RefreshToken.updateOne(
    { tokenHash, revokedAt: null },
    { $set: { revokedAt: new Date() } }
  );
}

export async function revokeAllUserRefreshTokens(userId) {
  await RefreshToken.updateMany(
    { userId, revokedAt: null },
    { $set: { revokedAt: new Date() } }
  );
}
