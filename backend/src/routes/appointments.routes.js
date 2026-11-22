import { Router } from "express";
import { createAppointmentsController } from "../controllers/appointments.controller.js";
import { requireAuth, requireRoles } from "../middleware/auth.middleware.js";
import { USER_ROLES } from "../models/User.model.js";

export function createAppointmentsRouter() {
  const router = Router();
  const controller = createAppointmentsController();

  router.use(requireAuth);

  router.get("/dashboard-summary", controller.getDashboardSummary);
  router.get("/notes", controller.listConsultationNotes);
  router.post("/", requireRoles(USER_ROLES.PATIENT), controller.bookAppointment);
  router.get("/", controller.listAppointments);
  router.patch("/:id/reschedule", requireRoles(USER_ROLES.PATIENT), controller.rescheduleAppointment);
  router.patch("/:id/cancel", controller.cancelAppointment);
  router.patch("/:id/status", requireRoles(USER_ROLES.DOCTOR, USER_ROLES.ADMIN), controller.updateStatus);
  router.post("/:id/notes", requireRoles(USER_ROLES.DOCTOR), controller.createConsultationNote);

  return router;
}
