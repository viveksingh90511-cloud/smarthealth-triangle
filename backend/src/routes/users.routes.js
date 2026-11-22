import { Router } from "express";
import { createUsersController } from "../controllers/users.controller.js";
import { requireAuth } from "../middleware/auth.middleware.js";

export function createUsersRouter() {
  const router = Router();
  const controller = createUsersController();

  router.use(requireAuth);
  router.get("/me/profile", controller.getMyProfile);
  router.put("/me/profile", controller.updateMyProfile);
  router.put("/me/settings", controller.updateMySettings);

  return router;
}
