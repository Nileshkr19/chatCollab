import { z } from "zod";

const objectId = z.string().regex(/^[a-f\d]{24}$/i, "Invalid ObjectId format");

/**
 * Validates against the Unicode Consortium RGI_Emoji (Recommended for General
 * Interchange) dataset built into Node/V8 ICU so single codepoints, skin tones,
 * flags, keycaps, variation selectors, and ZWJ sequences are all accepted while
 * plain text, HTML, ASCII digits, and concatenated multiple emojis are rejected.
 */
const RGI_EMOJI_REGEX = /^\p{RGI_Emoji}$/v;

export const isValidUnicodeEmoji = (value) => {
  if (typeof value !== "string") return false;
  return RGI_EMOJI_REGEX.test(value);
};

const unicodeEmojiSchema = z
  .string()
  .trim()
  .min(1, "Emoji is required")
  .max(32, "Emoji exceeds maximum allowed length")
  .refine(isValidUnicodeEmoji, {
    message: "Invalid emoji: must be a single supported Unicode emoji",
  });

export const reactionMessageParamsSchema = z.object({
  messageId: objectId,
});

export const reactionBodySchema = z.object({
  emoji: unicodeEmojiSchema,
});

export const reactionEmojiParamsSchema = z.object({
  messageId: objectId,
  emoji: unicodeEmojiSchema,
});
