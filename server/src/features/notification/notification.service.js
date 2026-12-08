import { randomUUID } from "crypto";
import { prisma } from "@config/connectPostgres.js";
import apiError from "@utils/apiError.js";
import logger from "@utils/logger.js";
import { sendNotificationEmail } from "@utils/sendEmail.js";
import { emitToUser, SOCKET_EVENTS } from "../../realtime/websocket.events.js";
import {
  DEFAULT_NOTIFICATION_PREFERENCES,
  PREFERENCE_KEY_BY_TYPE,
  getCurrentHourInTimezone,
  getQuietHoursDelayMs,
  isQuietHours,
} from "./notification.constants.js";
import {
  enqueueNotificationDispatch,
  enqueueNotificationEmail,
  isNotificationQueueReady,
} from "./notification.queue.js";

const ACTOR_SELECT = {
  id: true,
  firstName: true,
  lastName: true,
  username: true,
  avatar_url: true,
};

const safeEmitToUser = (userId, event, data) => {
  try {
    emitToUser(userId, event, data);
  } catch (error) {
    logger.warn(`Failed to emit ${event} to user ${userId}: ${error.message}`);
  }
};

const attachActorsToNotifications = async (notifications) => {
  if (!notifications.length) {
    return [];
  }

  const actorIds = [
    ...new Set(notifications.map((item) => item.actorId).filter(Boolean)),
  ];

  const actors = actorIds.length
    ? await prisma.user.findMany({
        where: { id: { in: actorIds } },
        select: ACTOR_SELECT,
      })
    : [];

  const actorsById = new Map(actors.map((actor) => [actor.id, actor]));

  return notifications.map((notification) => ({
    ...notification,
    actor: notification.actorId
      ? (actorsById.get(notification.actorId) ?? null)
      : null,
  }));
};

const isInQuietHours = (preferences) => {
  if (!preferences?.quietHoursEnabled) {
    return false;
  }

  const currentHour = getCurrentHourInTimezone(preferences.timezone);
  return isQuietHours(
    currentHour,
    preferences.quietHoursStart,
    preferences.quietHoursEnd,
  );
};

const resolveNotificationPreferences = async (userId) => {
  const existing = await prisma.notificationPreference.findUnique({
    where: { userId },
  });

  return existing ?? { userId, ...DEFAULT_NOTIFICATION_PREFERENCES };
};

export const getNotificationPreferencesService = async (userId) => {
  return prisma.notificationPreference.upsert({
    where: { userId },
    create: { userId },
    update: {},
  });
};

export const updateNotificationPreferencesService = async (
  userId,
  updates,
) => {
  const existing = await getNotificationPreferencesService(userId);

  const nextQuietHoursEnabled =
    updates.quietHoursEnabled ?? existing.quietHoursEnabled;
  const nextQuietHoursStart =
    updates.quietHoursStart !== undefined
      ? updates.quietHoursStart
      : existing.quietHoursStart;
  const nextQuietHoursEnd =
    updates.quietHoursEnd !== undefined
      ? updates.quietHoursEnd
      : existing.quietHoursEnd;

  if (
    nextQuietHoursEnabled &&
    (typeof nextQuietHoursStart !== "number" ||
      typeof nextQuietHoursEnd !== "number")
  ) {
    throw new apiError(
      400,
      "quietHoursStart and quietHoursEnd are required when quiet hours are enabled",
    );
  }

  return prisma.notificationPreference.update({
    where: { userId },
    data: updates,
  });
};

const createNotificationIdempotent = async (data) => {
  if (!data.id) {
    const created = await prisma.notification.create({ data });
    return { record: created, alreadyExisted: false };
  }

  try {
    const created = await prisma.notification.create({ data });
    return { record: created, alreadyExisted: false };
  } catch (error) {
    if (error?.code === "P2002") {
      const existing = await prisma.notification.findUnique({
        where: { id: data.id },
      });

      if (existing) {
        return { record: existing, alreadyExisted: true };
      }
    }

    throw error;
  }
};

export const processNotificationDispatch = async ({
  notificationId,
  userId,
  workspaceId = null,
  actorId = null,
  type,
  title,
  content = null,
  entityType = null,
  entityId = null,
  metadata = null,
  sendEmail = false,
}) => {
  if (!userId || (actorId && actorId === userId)) {
    return null;
  }

  const preferences = await resolveNotificationPreferences(userId);

  if (!preferences.inAppEnabled) {
    return null;
  }

  const quiet = isInQuietHours(preferences);
  const prefKeys = PREFERENCE_KEY_BY_TYPE[type];
  const pushEnabled = prefKeys?.push ? preferences[prefKeys.push] : true;

  const { record, alreadyExisted } = await createNotificationIdempotent({
    ...(notificationId ? { id: notificationId } : {}),
    userId,
    workspaceId,
    actorId,
    type,
    title,
    content,
    entityType,
    entityId,
    metadata,
  });

  const [notification] = await attachActorsToNotifications([record]);

  if (pushEnabled && !alreadyExisted) {
    const unreadCount = await getUnreadCountService(userId);

    safeEmitToUser(userId, SOCKET_EVENTS.NOTIFICATION_CREATED, {
      notification,
      unreadCount,
      silent: quiet,
    });
  }

  const emailAllowed =
    sendEmail && (!prefKeys?.email || preferences[prefKeys.email] === true);

  if (emailAllowed) {
    if (isNotificationQueueReady()) {
      const delayMs = quiet
        ? getQuietHoursDelayMs(preferences.timezone, preferences.quietHoursEnd)
        : 0;

      await enqueueNotificationEmail(
        { notificationId: notification.id, userId },
        { delayMs },
      );
    } else if (!quiet) {
      await processNotificationEmail({
        notificationId: notification.id,
        userId,
      }).catch((error) => {
        logger.warn(
          `Failed to send notification email to user ${userId}: ${error.message}`,
        );
      });
    }
  }

  return notification;
};

export const processNotificationEmail = async ({ notificationId, userId }) => {
  const notification = await prisma.notification.findUnique({
    where: { id: notificationId },
  });

  if (
    !notification ||
    notification.userId !== userId ||
    notification.isRead ||
    notification.expireAt <= new Date()
  ) {
    return null;
  }

  const recipient = await prisma.user.findUnique({
    where: { id: userId },
    select: { email: true, firstName: true, status: true, deleted_at: true },
  });

  if (
    !recipient?.email ||
    recipient.deleted_at ||
    recipient.status !== "ACTIVE"
  ) {
    return null;
  }

  await sendNotificationEmail({
    to: recipient.email,
    recipientName: recipient.firstName,
    title: notification.title,
    content: notification.content,
  });

  return true;
};

export const notifyUser = async (payload) => {
  const { userId, actorId = null } = payload;

  if (!userId || (actorId && actorId === userId)) {
    return null;
  }

  const jobPayload = {
    ...payload,
    notificationId: payload.notificationId || randomUUID(),
  };

  if (isNotificationQueueReady()) {
    return enqueueNotificationDispatch(jobPayload);
  }

  return processNotificationDispatch(jobPayload);
};

export const notifyUsers = async (userIds, payloadOrBuilder) => {
  const uniqueUserIds = [...new Set(userIds.filter(Boolean))];
  if (!uniqueUserIds.length) {
    return [];
  }

  const results = await Promise.allSettled(
    uniqueUserIds.map((userId) => {
      const payload =
        typeof payloadOrBuilder === "function"
          ? payloadOrBuilder(userId)
          : payloadOrBuilder;
      return notifyUser({ ...payload, userId });
    }),
  );

  for (const result of results) {
    if (result.status === "rejected") {
      logger.warn(
        `Failed to dispatch notification in batch: ${result.reason?.message || result.reason}`,
      );
    }
  }

  return results
    .filter((result) => result.status === "fulfilled" && result.value)
    .map((result) => result.value);
};

export const getUserNotificationsService = async (
  userId,
  { unread, workspaceId, type, limit = 20, cursor } = {},
) => {
  const now = new Date();
  const where = {
    userId,
    expireAt: { gt: now },
    ...(unread ? { isRead: false } : {}),
    ...(workspaceId ? { workspaceId } : {}),
    ...(type ? { type } : {}),
  };

  if (cursor) {
    const cursorDate = new Date(cursor.createdAt);
    where.OR = [
      { createdAt: { lt: cursorDate } },
      {
        createdAt: cursorDate,
        id: { lt: cursor.id },
      },
    ];
  }

  const rows = await prisma.notification.findMany({
    where,
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: limit + 1,
  });

  const hasMore = rows.length > limit;
  const pageRows = rows.slice(0, limit);
  const notifications = await attachActorsToNotifications(pageRows);

  const lastNotification = pageRows[pageRows.length - 1];
  const nextCursor =
    hasMore && lastNotification
      ? {
          id: lastNotification.id,
          createdAt: lastNotification.createdAt,
        }
      : null;

  return {
    notifications,
    nextCursor,
  };
};

export const getUnreadCountService = async (userId, { workspaceId } = {}) => {
  return prisma.notification.count({
    where: {
      userId,
      isRead: false,
      expireAt: { gt: new Date() },
      ...(workspaceId ? { workspaceId } : {}),
    },
  });
};

export const markNotificationAsReadService = async (
  userId,
  notificationId,
  isRead = true,
) => {
  const existing = await prisma.notification.findFirst({
    where: {
      id: notificationId,
      userId,
      expireAt: { gt: new Date() },
    },
  });

  if (!existing) {
    throw new apiError(404, "Notification not found");
  }

  const updated = await prisma.notification.update({
    where: { id: notificationId },
    data: {
      isRead,
      readAt: isRead ? new Date() : null,
    },
  });

  const [notification] = await attachActorsToNotifications([updated]);
  const unreadCount = await getUnreadCountService(userId);

  return { notification, unreadCount };
};

export const markAllNotificationsAsReadService = async (
  userId,
  { workspaceId } = {},
) => {
  const result = await prisma.notification.updateMany({
    where: {
      userId,
      isRead: false,
      expireAt: { gt: new Date() },
      ...(workspaceId ? { workspaceId } : {}),
    },
    data: {
      isRead: true,
      readAt: new Date(),
    },
  });

  const unreadCount = await getUnreadCountService(userId);

  return {
    updatedCount: result.count,
    unreadCount,
  };
};

export const deleteNotificationService = async (userId, notificationId) => {
  const existing = await prisma.notification.findFirst({
    where: {
      id: notificationId,
      userId,
    },
  });

  if (!existing) {
    throw new apiError(404, "Notification not found");
  }

  await prisma.notification.delete({
    where: { id: notificationId },
  });

  const unreadCount = await getUnreadCountService(userId);

  return {
    id: notificationId,
    unreadCount,
  };
};

export const cleanupExpiredNotificationsService = async () => {
  const result = await prisma.notification.deleteMany({
    where: {
      expireAt: { lte: new Date() },
    },
  });

  return result.count;
};

export const deleteWorkspaceNotificationsForUserService = async (
  userId,
  workspaceId,
) => {
  const result = await prisma.notification.deleteMany({
    where: {
      userId,
      workspaceId,
    },
  });

  return result.count;
};
