import { Router } from "express";
import { requireAuth, requireRoles } from "../middleware/auth.middleware.js";
import { USER_ROLES } from "../models/User.model.js";
import { createAuthRouter } from "./auth.routes.js";
import { createHealthRouter } from "./health.routes.js";

function createPhaseStubRouter(moduleName, targetPhase) {
  const router = Router();
  router.all("*", (req, res) => {
    res.status(501).json({
      error: `${moduleName} API is scheduled for Phase ${targetPhase}`,
      code: "NOT_IMPLEMENTED",
      target_phase: targetPhase,
      requested: `${req.method} ${req.originalUrl}`,
    });
  });
  return router;
}

export function createApiRouter({
  checkMlHealthFn,
  sendEmailFn,
  sendSmsFn,
  disableRateLimit = false,
} = {}) {
  const router = Router();

  router.use("/health", createHealthRouter({ checkMlHealthFn }));
  router.use("/auth", createAuthRouter({ sendEmailFn, sendSmsFn, disableRateLimit }));

  // Protected future phase endpoints enforce real auth/RBAC before 501 stub
  router.use("/users", requireAuth, createPhaseStubRouter("User & Patient Profiles", 2));
  router.use("/triage", createPhaseStubRouter("Multi-Turn Triage & Safety Engine", 3));
  router.use("/doctors", createPhaseStubRouter("Doctors & Availability", 7));
  router.use("/appointments", requireAuth, createPhaseStubRouter("Appointments & Consultation Notes", 7));
  router.use("/reports", requireAuth, createPhaseStubRouter("Medical Reports & OCR", 9));
  router.use(
    "/admin",
    requireAuth,
    requireRoles(USER_ROLES.ADMIN),
    createPhaseStubRouter("Admin Management", 2)
  );

  return router;
}
