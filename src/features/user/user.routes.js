import express from "express";
import multer from "multer";
import validate from "@middleware/validate.middleware.js";
import { getUserRateLimiter } from "@middleware/rateLimitter.middleware.js";
import { MAX_AVATAR_SIZE_BYTES } from "./user.security.js";
import {
  changePasswordController,
  getMyProfileController,
  getPublicUserProfileController,
  getUserPreferencesController,
  removeAvatarController,
  updateMyProfileController,
  updateUserPreferencesController,
  uploadAvatarController,
} from "./user.controller.js";
import {
  changePasswordSchema,
  updateProfileSchema,
  updateUserPreferencesSchema,
  userIdParamsSchema,
} from "./user.validation.js";

const router = express.Router();

const uploadAvatar = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_AVATAR_SIZE_BYTES,
    files: 1,
    fields: 5,
    parts: 6,
  },
});

const userRateLimiterMiddleware = (req, res, next) =>
  getUserRateLimiter()(req, res, next);

router.use(userRateLimiterMiddleware);

router.get("/me", getMyProfileController);

router.patch(
  "/me",
  validate({ body: updateProfileSchema }),
  updateMyProfileController,
);

router.patch(
  "/me/password",
  validate({ body: changePasswordSchema }),
  changePasswordController,
);

router.post(
  "/me/avatar",
  uploadAvatar.single("file"),
  uploadAvatarController,
);

router.delete("/me/avatar", removeAvatarController);

router.get("/me/preferences", getUserPreferencesController);

router.patch(
  "/me/preferences",
  validate({ body: updateUserPreferencesSchema }),
  updateUserPreferencesController,
);

router.get(
  "/:userId",
  validate({ params: userIdParamsSchema }),
  getPublicUserProfileController,
);

export default router;
