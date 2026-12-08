import { z } from "zod";

export const channelFormSchema = z.object({
  name: z
    .string()
    .trim()
    .min(3, "Channel name must be at least 3 characters")
    .max(100, "Channel name must be at most 100 characters"),
  description: z
    .string()
    .trim()
    .max(500, "Description must be at most 500 characters")
    .optional(),
  topic: z
    .string()
    .trim()
    .max(100, "Topic must be at most 100 characters")
    .optional(),
  isPrivate: z.boolean(),
});

export type ChannelFormValues = z.infer<typeof channelFormSchema>;

export const createChannelInvitationSchema = z.object({
  channelId: z.string().min(1, "Select a channel"),
  invitedUserId: z.string().uuid("Select a workspace member"),
});

export type CreateChannelInvitationValues = z.infer<
  typeof createChannelInvitationSchema
>;
