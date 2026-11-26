import { Router } from "express";
import { createUsersController } from "../controllers/users.controller.js";
import { requireAuth } from "../middleware/auth.middleware.js";
import { validateAvatarUpload } from "../middleware/uploadValidation.middleware.js";

export function createUsersRouter() {
  const router = Router();
  const controller = createUsersController();

  router.use(requireAuth);
  router.get("/me/profile", controller.getMyProfile);
  router.put("/me/profile", controller.updateMyProfile);
  router.put("/me/settings", controller.updateMySettings);

  router.post("/me/avatar", validateAvatarUpload, controller.uploadMyAvatar);
  router.get("/me/avatar", controller.getMyAvatar);
  router.delete("/me/avatar", controller.deleteMyAvatar);

  router.get("/:userId/avatar", controller.getUserAvatar.bind(controller));
  router.post("/:userId/avatar", controller.forbidOtherUserAvatar, validateAvatarUpload, controller.uploadMyAvatar);
  router.delete("/:userId/avatar", controller.forbidOtherUserAvatar, controller.deleteMyAvatar);

  return router;
}
