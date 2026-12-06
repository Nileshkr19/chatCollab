import { z } from "zod";
import { NOTIFICATION_TYPES } from "./notification.constants.js";

const uuidSchema = z.string().uuid("Invalid ID format");

const notificationCursorSchema = z
  .object({
    id: uuidSchema,
    createdAt: z.string().datetime(),
  })
  .strict();

const isValidTimezone = (value) => {
  try {
    Intl.DateTimeFormat("en-US", { timeZone: value });
    return true;
  } catch {
    return false;
  }
};

export const notificationIdParamsSchema = z.object({
  notificationId: z.string().uuid("Invalid notification ID format"),
});

export const getNotificationsQuerySchema = z.object({
  unread: z
    .enum(["true", "false"])
    .transform((value) => value === "true")
    .optional(),
  workspaceId: z.string().uuid("Invalid workspace ID format").optional(),
  type: z
    .enum(Object.values(NOTIFICATION_TYPES))
    .optional(),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  cursor: z
    .string()
    .optional()
    .refine((value) => {
      if (!value) return true;

      try {
        notificationCursorSchema.parse(JSON.parse(value));
        return true;
      } catch {
        return false;
      }
    }, "Invalid cursor format"),
});

export const unreadCountQuerySchema = z.object({
  workspaceId: z.string().uuid("Invalid workspace ID format").optional(),
});

export const markAllReadBodySchema = z.object({
  workspaceId: z.string().uuid("Invalid workspace ID format").optional(),
});

export const markNotificationReadSchema = z.object({
  isRead: z.boolean().default(true),
});

export const updateNotificationPreferencesSchema = z
  .object({
    inAppEnabled: z.boolean().optional(),
    emailTaskAssigned: z.boolean().optional(),
    emailTaskUpdated: z.boolean().optional(),
    emailMessageMention: z.boolean().optional(),
    emailChannelInvite: z.boolean().optional(),
    emailDirectMessage: z.boolean().optional(),
    emailWorkspaceInvite: z.boolean().optional(),
    pushTaskAssigned: z.boolean().optional(),
    pushMessageMention: z.boolean().optional(),
    pushDirectMessage: z.boolean().optional(),
    pushMessageReply: z.boolean().optional(),
    pushChannelInvite: z.boolean().optional(),
    quietHoursEnabled: z.boolean().optional(),
    quietHoursStart: z.number().int().min(0).max(23).nullable().optional(),
    quietHoursEnd: z.number().int().min(0).max(23).nullable().optional(),
    timezone: z
      .string()
      .trim()
      .min(1)
      .max(64)
      .refine(isValidTimezone, "Invalid IANA timezone")
      .optional(),
  })
  .strict()
  .refine(
    (data) => {
      const hasStart = data.quietHoursStart !== undefined;
      const hasEnd = data.quietHoursEnd !== undefined;

      if (!hasStart && !hasEnd) {
        return true;
      }

      if (data.quietHoursStart === null && data.quietHoursEnd === null) {
        return true;
      }

      return (
        typeof data.quietHoursStart === "number" &&
        typeof data.quietHoursEnd === "number"
      );
    },
    {
      message:
        "quietHoursStart and quietHoursEnd must both be provided together",
    },
  );
