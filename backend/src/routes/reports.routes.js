import { Router } from "express";
import multer from "multer";
import { env } from "../config/env.js";
import { createReportsController } from "../controllers/reports.controller.js";
import { requireAuth, requireRoles } from "../middleware/auth.middleware.js";
import { USER_ROLES } from "../models/User.model.js";

const ALLOWED_MIMES = new Set(["application/pdf", "image/png", "image/jpeg"]);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: env.maxUploadBytes },
  fileFilter(_req, file, cb) {
    if (!ALLOWED_MIMES.has(file.mimetype)) {
      const err = new Error("Unsupported file type. Upload PDF, PNG, or JPG files only.");
      err.statusCode = 400;
      err.code = "INVALID_FILE_TYPE";
      return cb(err);
    }
    return cb(null, true);
  },
});

export function createReportsRouter({ extractOcrFn } = {}) {
  const router = Router();
  const controller = createReportsController({ extractOcrFn });

  router.use(requireAuth);

  router.get("/", controller.listReports);
  router.post(
    "/upload",
    requireRoles(USER_ROLES.PATIENT),
    (req, res, next) => {
      upload.single("file")(req, res, (err) => {
        if (err) {
          if (err.code === "LIMIT_FILE_SIZE") {
            return res.status(413).json({
              error: "File exceeds the 5 MB upload limit.",
              code: "FILE_TOO_LARGE",
            });
          }
          return next(err);
        }
        return next();
      });
    },
    controller.uploadReport
  );
  router.patch("/:id/verify", requireRoles(USER_ROLES.PATIENT), controller.verifyReport);
  router.delete("/:id", requireRoles(USER_ROLES.PATIENT), controller.deleteReport);

  return router;
}
