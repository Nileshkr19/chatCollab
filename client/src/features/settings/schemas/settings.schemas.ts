import { z } from "zod";

export const profileFormSchema = z.object({
  firstName: z
    .string()
    .trim()
    .min(2, "First name must be at least 2 characters long")
    .max(50, "First name must be at most 50 characters long"),
  lastName: z
    .string()
    .trim()
    .min(2, "Last name must be at least 2 characters long")
    .max(50, "Last name must be at most 50 characters long"),
  username: z
    .string()
    .trim()
    .min(3, "Username must be at least 3 characters long")
    .max(30, "Username must be at most 30 characters long")
    .regex(
      /^[a-zA-Z0-9_]+$/,
      "Username can only contain letters, numbers, and underscores",
    ),
  title: z
    .string()
    .trim()
    .max(100, "Title must be at most 100 characters long")
    .optional(),
  bio: z
    .string()
    .trim()
    .max(300, "Bio must be at most 300 characters long")
    .optional(),
  customStatus: z
    .string()
    .trim()
    .max(80, "Custom status must be at most 80 characters long")
    .optional(),
  statusEmoji: z
    .string()
    .trim()
    .max(16, "Status emoji must be at most 16 characters long")
    .optional(),
});

export type ProfileFormValues = z.infer<typeof profileFormSchema>;

export const changePasswordFormSchema = z
  .object({
    currentPassword: z.string().min(1, "Current password is required"),
    newPassword: z
      .string()
      .min(8, "New password must be at least 8 characters long")
      .max(100, "New password must be at most 100 characters long")
      .regex(/[A-Z]/, "Password must contain at least one uppercase letter")
      .regex(/[a-z]/, "Password must contain at least one lowercase letter")
      .regex(/[0-9]/, "Password must contain at least one number"),
    confirmPassword: z.string().min(1, "Please confirm your new password"),
  })
  .refine((data) => data.newPassword !== data.currentPassword, {
    message: "New password must be different from current password",
    path: ["newPassword"],
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

export type ChangePasswordFormValues = z.infer<typeof changePasswordFormSchema>;

export const workspaceSettingsSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Workspace name must be at least 2 characters")
    .max(80, "Workspace name must be at most 80 characters"),
  logo_url: z
    .string()
    .trim()
    .refine(
      (val) => !val || /^https?:\/\//i.test(val),
      "Logo URL must start with http:// or https://",
    )
    .optional(),
});

export type WorkspaceSettingsValues = z.infer<typeof workspaceSettingsSchema>;
