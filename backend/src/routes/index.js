import { Router } from "express";
import { createAdminRouter } from "./admin.routes.js";
import { createAppointmentsRouter } from "./appointments.routes.js";
import { createAuthRouter } from "./auth.routes.js";
import { createDoctorsRouter } from "./doctors.routes.js";
import { createHealthRouter } from "./health.routes.js";
import { createOcrRouter } from "./ocr.routes.js";
import { createReportsRouter } from "./reports.routes.js";
import { createTriageRouter } from "./triage.routes.js";
import { createUsersRouter } from "./users.routes.js";

export function createApiRouter({
  checkMlHealthFn,
  sendEmailFn,
  sendSmsFn,
  predictSymptomsFn,
  extractEntitiesFn,
  generateLlmAssessmentFn,
  chatWithGeminiFn,
  explainMlWithGeminiFn,
  getMlModelInfoFn,
  getMlMetricsFn,
  extractOcrFn,
  analyzeOcrFn,
  confirmOcrFn,
  disableRateLimit = false,
} = {}) {
  const router = Router();

  router.use("/health", createHealthRouter({ checkMlHealthFn }));
  router.use("/auth", createAuthRouter({ sendEmailFn, sendSmsFn, disableRateLimit }));
  router.use("/users", createUsersRouter());
  router.use(
    "/triage",
    createTriageRouter({
      predictSymptomsFn,
      extractEntitiesFn,
      generateLlmAssessmentFn,
      chatWithGeminiFn,
      explainMlWithGeminiFn,
      getMlModelInfoFn,
      getMlMetricsFn,
      disableRateLimit,
    })
  );
  router.use("/doctors", createDoctorsRouter());
  router.use("/appointments", createAppointmentsRouter());
  router.use("/ocr", createOcrRouter({ extractOcrFn, analyzeOcrFn, confirmOcrFn }));
  router.use("/reports", createReportsRouter({ extractOcrFn, analyzeOcrFn, confirmOcrFn }));
  router.use("/admin", createAdminRouter());

  return router;
}
