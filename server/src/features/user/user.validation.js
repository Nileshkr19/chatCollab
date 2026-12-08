import { z } from "zod";
import { MESSAGE_DENSITIES, THEME_PREFERENCES } from "./user.constants.js";

const nullableTrimmedString = (maxLength, label) =>
  z
    .string()
    .trim()
    .max(maxLength, `${label} must be at most ${maxLength} characters long`)
    .nullable()
    .optional();

export const userIdParamsSchema = z.object({
  userId: z.string().uuid("Invalid user ID format"),
});

export const updateProfileSchema = z
  .object({
    firstName: z
      .string()
      .trim()
      .min(2, "First name must be at least 2 characters long")
      .max(50, "First name must be at most 50 characters long")
      .optional(),
    lastName: z
      .string()
      .trim()
      .min(2, "Last name must be at least 2 characters long")
      .max(50, "Last name must be at most 50 characters long")
      .optional(),
    username: z
      .string()
      .trim()
      .min(3, "Username must be at least 3 characters long")
      .max(30, "Username must be at most 30 characters long")
      .regex(
        /^[a-zA-Z0-9_]+$/,
        "Username can only contain letters, numbers, and underscores",
      )
      .optional(),
    bio: nullableTrimmedString(300, "Bio"),
    title: nullableTrimmedString(100, "Title"),
    customStatus: nullableTrimmedString(80, "Custom status"),
    statusEmoji: nullableTrimmedString(16, "Status emoji"),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one profile field is required",
  });

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, "Current password is required"),
    newPassword: z
      .string()
      .min(8, "New password must be at least 8 characters long")
      .max(100, "New password must be at most 100 characters long")
      .regex(/[A-Z]/, "Password must contain at least one uppercase letter")
      .regex(/[a-z]/, "Password must contain at least one lowercase letter")
      .regex(/[0-9]/, "Password must contain at least one number"),
  })
  .strict()
  .refine((data) => data.currentPassword !== data.newPassword, {
    message: "New password must be different from current password",
    path: ["newPassword"],
  });

export const updateUserPreferencesSchema = z
  .object({
    theme: z.enum(THEME_PREFERENCES).optional(),
    messageDensity: z.enum(MESSAGE_DENSITIES).optional(),
    sidebarCollapsed: z.boolean().optional(),
    soundEnabled: z.boolean().optional(),
    desktopNotifications: z.boolean().optional(),
    enterToSend: z.boolean().optional(),
    language: z
      .string()
      .trim()
      .min(2, "Language code must be at least 2 characters")
      .max(10, "Language code must be at most 10 characters")
      .optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one preference field is required",
  });
