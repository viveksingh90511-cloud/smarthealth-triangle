import { Router } from "express";
import { createReportsController } from "../controllers/reports.controller.js";
import { requireAuth, requireRoles } from "../middleware/auth.middleware.js";
import { validateMedicalFileUpload } from "../middleware/uploadValidation.middleware.js";
import { USER_ROLES } from "../models/User.model.js";

  export function createReportsRouter({ extractOcrFn, analyzeOcrFn, confirmOcrFn } = {}) {
    const router = Router();
    const controller = createReportsController({ extractOcrFn, analyzeOcrFn, confirmOcrFn });

    router.use(requireAuth);

    router.get("/", controller.listReports);
    router.post(
      "/upload",
      requireRoles(USER_ROLES.PATIENT),
      validateMedicalFileUpload,
      controller.uploadReport
    );
    router.patch("/:id/verify", requireRoles(USER_ROLES.PATIENT), controller.verifyReport);
    router.delete("/:id", requireRoles(USER_ROLES.PATIENT), controller.deleteReport);

    return router;
  }
