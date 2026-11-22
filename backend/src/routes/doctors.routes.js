import { Router } from "express";
import { createDoctorsController } from "../controllers/doctors.controller.js";
import { requireAuth, requireRoles } from "../middleware/auth.middleware.js";
import { USER_ROLES } from "../models/User.model.js";

export function createDoctorsRouter() {
  const router = Router();
  const controller = createDoctorsController();

  router.get("/specializations", controller.listSpecializations);
  router.get("/me/profile", requireAuth, requireRoles(USER_ROLES.DOCTOR), controller.getMyProfile);
  router.put("/me/profile", requireAuth, requireRoles(USER_ROLES.DOCTOR), controller.updateMyProfile);
  router.get("/me/availability", requireAuth, requireRoles(USER_ROLES.DOCTOR), controller.getMyAvailability);
  router.put("/me/availability", requireAuth, requireRoles(USER_ROLES.DOCTOR), controller.updateMyAvailability);

  router.get("/", controller.searchDoctors);
  router.get("/:id/slots", requireAuth, controller.getAvailableSlots);
  router.get("/:id", controller.getDoctorById);

  return router;
}
