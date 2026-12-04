import { z } from "zod";

export const createDirectMessageSchema = z.object({
  targetUserId: z.string().min(1),
});
