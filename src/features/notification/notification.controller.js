import asyncHandler from "@utils/asyncHandler.js";
import apiResponse from "@utils/apiResponse.js";
import logger from "@utils/logger.js";
import { emitToUser, SOCKET_EVENTS } from "../../realtime/websocket.events.js";
import {
  getUserNotificationsService,
  getUnreadCountService,
  markNotificationAsReadService,
  markAllNotificationsAsReadService,
  deleteNotificationService,
  getNotificationPreferencesService,
  updateNotificationPreferencesService,
} from "./notification.service.js";

const safeEmitToUser = (userId, event, data) => {
  try {
    emitToUser(userId, event, data);
  } catch (error) {
    logger.warn(`Failed to emit ${event} to user ${userId}: ${error.message}`);
  }
};

export const getUserNotificationsController = asyncHandler(async (req, res) => {
  const userId = req.user.userId;
  const { unread, workspaceId, type, limit } = req.query;
  const cursor = req.query.cursor ? JSON.parse(req.query.cursor) : null;

  const result = await getUserNotificationsService(userId, {
    unread,
    workspaceId,
    type,
    limit,
    cursor,
  });

  res
    .status(200)
    .json(
      new apiResponse(200, result, "Notifications retrieved successfully"),
    );
});

export const getUnreadCountController = asyncHandler(async (req, res) => {
  const userId = req.user.userId;
  const { workspaceId } = req.query;

  const unreadCount = await getUnreadCountService(userId, { workspaceId });

  res
    .status(200)
    .json(
      new apiResponse(
        200,
        { unreadCount },
        "Unread notification count retrieved successfully",
      ),
    );
});

export const markNotificationAsReadController = asyncHandler(
  async (req, res) => {
    const userId = req.user.userId;
    const { notificationId } = req.params;
    const { isRead } = req.body;

    const { notification, unreadCount } = await markNotificationAsReadService(
      userId,
      notificationId,
      isRead,
    );

    safeEmitToUser(userId, SOCKET_EVENTS.NOTIFICATION_READ, {
      notificationId: notification.id,
      isRead: notification.isRead,
      readAt: notification.readAt,
      unreadCount,
    });

    res
      .status(200)
      .json(
        new apiResponse(
          200,
          { notification, unreadCount },
          "Notification updated successfully",
        ),
      );
  },
);

export const markAllNotificationsAsReadController = asyncHandler(
  async (req, res) => {
    const userId = req.user.userId;
    const { workspaceId } = req.body;

    const result = await markAllNotificationsAsReadService(userId, {
      workspaceId,
    });

    safeEmitToUser(userId, SOCKET_EVENTS.NOTIFICATION_ALL_READ, {
      workspaceId: workspaceId ?? null,
      ...result,
    });

    res
      .status(200)
      .json(
        new apiResponse(
          200,
          result,
          "All notifications marked as read successfully",
        ),
      );
  },
);

export const deleteNotificationController = asyncHandler(async (req, res) => {
  const userId = req.user.userId;
  const { notificationId } = req.params;

  const result = await deleteNotificationService(userId, notificationId);

  safeEmitToUser(userId, SOCKET_EVENTS.NOTIFICATION_DELETED, result);

  res
    .status(200)
    .json(new apiResponse(200, result, "Notification deleted successfully"));
});

export const getNotificationPreferencesController = asyncHandler(
  async (req, res) => {
    const userId = req.user.userId;

    const preferences = await getNotificationPreferencesService(userId);

    res
      .status(200)
      .json(
        new apiResponse(
          200,
          preferences,
          "Notification preferences retrieved successfully",
        ),
      );
  },
);

export const updateNotificationPreferencesController = asyncHandler(
  async (req, res) => {
    const userId = req.user.userId;

    const preferences = await updateNotificationPreferencesService(
      userId,
      req.body,
    );

    res
      .status(200)
      .json(
        new apiResponse(
          200,
          preferences,
          "Notification preferences updated successfully",
        ),
      );
  },
);
