import { Router } from "express";
import { createAdminController } from "../controllers/admin.controller.js";
import { requireAuth, requireRoles } from "../middleware/auth.middleware.js";
import { USER_ROLES } from "../models/User.model.js";

export function createAdminRouter() {
  const router = Router();
  const controller = createAdminController();

  router.use(requireAuth, requireRoles(USER_ROLES.ADMIN));

  router.get("/stats", controller.getStats);
  router.get("/users", controller.listUsers);
  router.patch("/users/:id/status", controller.updateUserStatus);
  router.get("/doctors", controller.listDoctors);
  router.patch("/doctors/:id/verify", controller.verifyDoctor);
  router.get("/appointments", controller.listAllAppointments);
  router.get("/specializations", controller.listSpecializations);
  router.post("/specializations", controller.createSpecialization);
  router.delete("/specializations/:id", controller.deleteSpecialization);

  return router;
}
