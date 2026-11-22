import { Router } from "express";
import { createTriageController } from "../controllers/triage.controller.js";
import { requireAuth, requireRoles } from "../middleware/auth.middleware.js";
import { USER_ROLES } from "../models/User.model.js";

export function createTriageRouter({
  predictSymptomsFn,
  extractEntitiesFn,
  generateLlmAssessmentFn,
  getMlModelInfoFn,
  getMlMetricsFn,
} = {}) {
  const router = Router();
  const controller = createTriageController({
    predictSymptomsFn,
    extractEntitiesFn,
    generateLlmAssessmentFn,
    getMlModelInfoFn,
    getMlMetricsFn,
  });

  router.use(requireAuth);

  router.get("/ml/info", controller.getMlInfo);
  router.get("/ml/metrics", controller.getMlMetrics);

  router.post("/sessions", requireRoles(USER_ROLES.PATIENT), controller.createSession);
  router.post("/sessions/:id/messages", requireRoles(USER_ROLES.PATIENT), controller.sendMessage);
  router.post("/sessions/:id/complete", requireRoles(USER_ROLES.PATIENT), controller.completeSession);
  router.get("/sessions", requireRoles(USER_ROLES.PATIENT), controller.listMySessions);
  router.get("/sessions/:id", controller.getSessionById);

  router.get("/results/:id", controller.getResultById);
  router.patch("/results/:id/verify-summary", requireRoles(USER_ROLES.DOCTOR), controller.verifySummaryByDoctor);

  return router;
}
