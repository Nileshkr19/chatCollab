import { z } from "zod";

const optionalUrlSchema = z
  .string()
  .trim()
  .optional()
  .refine((val) => {
    if (!val) return true;
    try {
      new URL(val);
      return true;
    } catch {
      return false;
    }
  }, "Enter a valid URL (e.g. https://example.com/logo.png)");

export const createWorkspaceSchema = z.object({
  name: z
    .string()
    .trim()
    .min(3, "Workspace name must be at least 3 characters")
    .max(50, "Workspace name must be less than 50 characters"),
  logo_url: optionalUrlSchema,
});

export type CreateWorkspaceValues = z.infer<typeof createWorkspaceSchema>;

export const updateWorkspaceSchema = z.object({
  name: z
    .string()
    .trim()
    .min(3, "Workspace name must be at least 3 characters")
    .max(50, "Workspace name must be less than 50 characters"),
  logo_url: optionalUrlSchema,
});

export type UpdateWorkspaceValues = z.infer<typeof updateWorkspaceSchema>;

export const inviteWorkspaceMemberSchema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email address"),
  role: z.enum(["MANAGER", "MEMBER"]),
});

export type InviteWorkspaceMemberValues = z.infer<typeof inviteWorkspaceMemberSchema>;
