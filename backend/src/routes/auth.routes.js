import { Router } from "express";
import { createAuthController } from "../controllers/auth.controller.js";
import { requireAuth, requireRoles } from "../middleware/auth.middleware.js";
import { createAuthRateLimiters } from "../middleware/rateLimit.middleware.js";
import { USER_ROLES } from "../models/User.model.js";

export function createAuthRouter({
  sendEmailFn,
  sendSmsFn,
  disableRateLimit = false,
} = {}) {
  const router = Router();
  const controller = createAuthController({ sendEmailFn, sendSmsFn });
  const limiters = createAuthRateLimiters({ disable: disableRateLimit });

  router.post("/register", limiters.registerLimiter, controller.register);
  router.post("/send-email-otp", limiters.otpSendLimiter, controller.sendEmailOtp);
  router.post("/verify-email-otp", limiters.otpVerifyLimiter, controller.verifyEmailOtp);
  router.post("/send-phone-otp", limiters.otpSendLimiter, controller.sendPhoneOtp);
  router.post("/verify-phone-otp", limiters.otpVerifyLimiter, controller.verifyPhoneOtp);

  router.post("/login", limiters.loginLimiter, controller.login);
  router.post("/refresh", controller.refresh);
  router.post("/logout", controller.logout);

  router.post("/forgot-password", limiters.forgotPasswordLimiter, controller.forgotPassword);
  router.post("/verify-reset-otp", limiters.otpVerifyLimiter, controller.verifyResetOtp);
  router.post("/reset-password", limiters.otpVerifyLimiter, controller.resetPassword);

  router.get("/me", requireAuth, controller.me);

  // Role-gated verification endpoints for RBAC verification
  router.get("/roles/patient", requireAuth, requireRoles(USER_ROLES.PATIENT), (req, res) => {
    res.json({ authorized: true, portal: "PATIENT", userId: String(req.user._id) });
  });
  router.get("/roles/doctor", requireAuth, requireRoles(USER_ROLES.DOCTOR), (req, res) => {
    res.json({ authorized: true, portal: "DOCTOR", userId: String(req.user._id) });
  });
  router.get("/roles/admin", requireAuth, requireRoles(USER_ROLES.ADMIN), (req, res) => {
    res.json({ authorized: true, portal: "ADMIN", userId: String(req.user._id) });
  });

  return router;
}
