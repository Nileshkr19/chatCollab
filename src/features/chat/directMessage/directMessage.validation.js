import { z } from "zod";

export const directMessageWorkspaceParamsSchema = z.object({
  workspaceId: z.string().uuid("Invalid workspace ID format"),
});

export const directMessageChannelParamsSchema =
  directMessageWorkspaceParamsSchema.extend({
    channelId: z
      .string()
      .regex(/^[0-9a-fA-F]{24}$/, "Invalid MongoDB ID format"),
  });

export const createDirectMessageSchema = z.object({
  targetUserId: z.string().uuid("Invalid target user ID format"),
});

export const getDirectMessagesQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
});
