import { z } from "zod";
import {
  MAX_SEARCH_LIMIT,
  MAX_SEARCH_OFFSET,
  SEARCH_TYPES,
} from "./search.constants.js";

const objectIdSchema = z
  .string()
  .regex(/^[0-9a-fA-F]{24}$/, "Invalid MongoDB ID format");

export const searchWorkspaceParamsSchema = z.object({
  workspaceId: z.string().uuid("Invalid workspace ID format"),
});

export const globalSearchQuerySchema = z
  .object({
    q: z
      .string()
      .trim()
      .min(2, "Search query must be at least 2 characters long")
      .max(100, "Search query must be at most 100 characters long"),
    type: z.enum(SEARCH_TYPES).default("all"),
    limit: z.coerce
      .number()
      .int()
      .min(1)
      .max(MAX_SEARCH_LIMIT)
      .optional(),
    offset: z.coerce
      .number()
      .int()
      .min(0)
      .max(MAX_SEARCH_OFFSET)
      .default(0),
    channelId: objectIdSchema.optional(),
    senderId: z.string().uuid("Invalid sender ID format").optional(),
    from: z.coerce.date().optional(),
    to: z.coerce.date().optional(),
  })
  .refine(
    (data) => {
      if (data.from && data.to) {
        return data.from <= data.to;
      }
      return true;
    },
    {
      message: "'from' date must be earlier than or equal to 'to' date",
      path: ["from"],
    },
  );
