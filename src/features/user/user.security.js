import { fileTypeFromBuffer } from "file-type";
import apiError from "@utils/apiError.js";

export const MAX_AVATAR_SIZE_BYTES = 5 * 1024 * 1024;

const ALLOWED_AVATAR_TYPES = {
  "image/jpeg": { extension: "jpg" },
  "image/png": { extension: "png" },
  "image/webp": { extension: "webp" },
};

export const validateAvatarFile = async (file) => {
  if (!file?.buffer || !Buffer.isBuffer(file.buffer)) {
    throw new apiError(400, "Invalid or missing avatar file");
  }

  if (file.size <= 0 || file.size !== file.buffer.length) {
    throw new apiError(400, "Invalid avatar file size");
  }

  if (file.size > MAX_AVATAR_SIZE_BYTES) {
    throw new apiError(413, "Avatar size exceeds the 5 MB limit");
  }

  const detectedType = await fileTypeFromBuffer(file.buffer);

  if (!detectedType) {
    throw new apiError(415, "Unsupported or unrecognized image format");
  }

  const allowedType = ALLOWED_AVATAR_TYPES[detectedType.mime];

  if (!allowedType || detectedType.ext !== allowedType.extension) {
    throw new apiError(415, "Only JPEG, PNG, and WebP avatars are allowed");
  }

  if (file.mimetype !== detectedType.mime) {
    throw new apiError(415, "Avatar MIME type does not match its file content");
  }

  return {
    mimeType: detectedType.mime,
    extension: allowedType.extension,
  };
};
