import { Router } from "express";
import { createOcrController } from "../controllers/ocr.controller.js";
import { requireAuth, requireRoles } from "../middleware/auth.middleware.js";
import { validateMedicalFileUpload } from "../middleware/uploadValidation.middleware.js";
import { USER_ROLES } from "../models/User.model.js";

export function createOcrRouter({ extractOcrFn, analyzeOcrFn, confirmOcrFn } = {}) {
  const router = Router();
  const controller = createOcrController({ extractOcrFn, analyzeOcrFn, confirmOcrFn });

  router.use(requireAuth);

  router.post(
    "/upload",
    requireRoles(USER_ROLES.PATIENT),
    validateMedicalFileUpload,
    controller.uploadReport
  );
  router.post("/analyze", requireRoles(USER_ROLES.PATIENT, USER_ROLES.DOCTOR), controller.analyzeReport);
  router.post("/confirm", requireRoles(USER_ROLES.PATIENT), controller.confirmReport);
  router.get("/history", requireRoles(USER_ROLES.PATIENT, USER_ROLES.DOCTOR), controller.getHistory);
  router.get("/report/:reportId", requireRoles(USER_ROLES.PATIENT, USER_ROLES.DOCTOR), controller.getReportById);
  router.get("/report/:reportId/file", requireRoles(USER_ROLES.PATIENT, USER_ROLES.DOCTOR), controller.getReportFile);
  router.delete("/report/:reportId", requireRoles(USER_ROLES.PATIENT), controller.deleteReport);

  return router;
}
