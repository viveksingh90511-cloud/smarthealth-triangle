import { ACCOUNT_STATUS, User } from "../models/User.model.js";
import { verifyAccessToken } from "../services/auth/token.service.js";

/**
 * Verify Bearer JWT access token, tokenVersion, verification flags, and ACTIVE status.
 */
export async function requireAuth(req, res, next) {
  try {
    const authHeader = req.headers.authorization || "";
    if (!authHeader.startsWith("Bearer ")) {
      return res.status(401).json({
        error: "Authentication required. Missing Bearer token.",
        code: "UNAUTHORIZED",
      });
    }

    const token = authHeader.slice(7).trim();
    const payload = verifyAccessToken(token);

    const user = await User.findById(payload.sub);
    if (!user) {
      return res.status(401).json({
        error: "User account no longer exists.",
        code: "UNAUTHORIZED",
      });
    }

    if (user.tokenVersion !== payload.tv) {
      return res.status(401).json({
        error: "Session has been invalidated. Please sign in again.",
        code: "SESSION_INVALIDATED",
      });
    }

    if (!user.emailVerified || !user.phoneVerified || user.accountStatus !== ACCOUNT_STATUS.ACTIVE) {
      return res.status(403).json({
        error: "Account verification is incomplete or account is inactive.",
        code: "ACCOUNT_NOT_ACTIVE",
      });
    }

    req.user = user;
    return next();
  } catch (err) {
    return next(err);
  }
}

/**
 * Enforce backend Role-Based Access Control (PATIENT, DOCTOR, ADMIN).
 */
export function requireRoles(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        error: "Authentication required.",
        code: "UNAUTHORIZED",
      });
    }

    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        error: `Access denied. Required role: ${allowedRoles.join(" or ")}.`,
        code: "FORBIDDEN",
      });
    }

    return next();
  };
}
