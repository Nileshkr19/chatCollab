import express from "express";
import validate from "@middleware/validate.middleware.js";
import { getNotificationRateLimiter } from "@middleware/rateLimitter.middleware.js";
import {
  getUserNotificationsController,
  getUnreadCountController,
  markNotificationAsReadController,
  markAllNotificationsAsReadController,
  deleteNotificationController,
  getNotificationPreferencesController,
  updateNotificationPreferencesController,
} from "./notification.controller.js";
import {
  notificationIdParamsSchema,
  getNotificationsQuerySchema,
  unreadCountQuerySchema,
  markAllReadBodySchema,
  markNotificationReadSchema,
  updateNotificationPreferencesSchema,
} from "./notification.validation.js";

const router = express.Router();

const notificationRateLimiterMiddleware = (req, res, next) =>
  getNotificationRateLimiter()(req, res, next);

router.use(notificationRateLimiterMiddleware);

router.get(
  "/",
  validate({ query: getNotificationsQuerySchema }),
  getUserNotificationsController,
);

router.get(
  "/unread-count",
  validate({ query: unreadCountQuerySchema }),
  getUnreadCountController,
);

router.get("/preferences", getNotificationPreferencesController);

router.patch(
  "/preferences",
  validate({ body: updateNotificationPreferencesSchema }),
  updateNotificationPreferencesController,
);

router.post(
  "/mark-all-read",
  validate({ body: markAllReadBodySchema }),
  markAllNotificationsAsReadController,
);

router.patch(
  "/:notificationId",
  validate({
    params: notificationIdParamsSchema,
    body: markNotificationReadSchema,
  }),
  markNotificationAsReadController,
);

router.delete(
  "/:notificationId",
  validate({ params: notificationIdParamsSchema }),
  deleteNotificationController,
);

export default router;
