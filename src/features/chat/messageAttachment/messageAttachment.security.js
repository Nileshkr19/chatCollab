import { fileTypeFromBuffer } from "file-type";

const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024;
const MAX_FILENAME_LENGTH = 180;

const ALLOWED_FILE_TYPES = {
  "image/jpeg": { extension: "jpg", fileType: "IMAGE" },
  "image/png": { extension: "png", fileType: "IMAGE" },
  "image/webp": { extension: "webp", fileType: "IMAGE" },
  "image/gif": { extension: "gif", fileType: "IMAGE" },

  "application/pdf": { extension: "pdf", fileType: "DOCUMENT" },

  "audio/mpeg": { extension: "mp3", fileType: "AUDIO" },
  "audio/vnd.wave": { extension: "wav", fileType: "AUDIO" },
  "audio/ogg": { extension: "ogg", fileType: "AUDIO" },

  "video/mp4": { extension: "mp4", fileType: "VIDEO" },
  "video/webm": { extension: "webm", fileType: "VIDEO" },
};

const ALLOWED_EXTENSIONS = new Set([
  "jpg",
  "jpeg",
  "png",
  "webp",
  "gif",
  "pdf",
  "mp3",
  "wav",
  "ogg",
  "mp4",
  "webm",
]);

export const validateAttachmentFile = async (file) => {
  if (!file?.buffer || !Buffer.isBuffer(file.buffer)) {
    const error = new Error("Invalid or missing file");
    error.status = 400;
    throw error;
  }

  if (file.size <= 0 || file.size !== file.buffer.length) {
    const error = new Error("Invalid file size");
    error.status = 400;
    throw error;
  }

  const detectedType = await fileTypeFromBuffer(file.buffer);

  if (!detectedType) {
    const error = new Error("Unsupported or unrecognized file format");
    error.status = 415;
    throw error;
  }
  if (file.size > MAX_FILE_SIZE_BYTES) {
    const error = new Error("File size exceeds the 10 MB limit");
    error.status = 413;
    throw error;
  }

  const allowedType = ALLOWED_FILE_TYPES[detectedType.mime];

  if (!allowedType || detectedType.ext !== allowedType.extension) {
    const error = new Error("This file format is not allowed");
    error.status = 415;
    throw error;
  }

  if (file.mimetype !== detectedType.mime) {
    const error = new Error("File MIME type does not match its actual content");
    error.status = 415;
    throw error;
  }

  return {
    mimeType: detectedType.mime,
    fileType: allowedType.fileType,
    extension: allowedType.extension,
  };
};

export const sanitizeAttachmentFilename = (originalName, detectedExtension) => {
  if (
    typeof originalName !== "string" ||
    !originalName.trim() ||
    originalName.length > MAX_FILENAME_LENGTH
  ) {
    const error = new Error("Invalid filename");
    error.status = 400;
    throw error;
  }

  const normalizedName = originalName
    .normalize("NFKC")
    .replace(/\\/g, "/")
    .split("/")
    .pop();

  if (
    !normalizedName ||
    normalizedName === "." ||
    normalizedName === ".." ||
    /[\x00-\x1f\x7f]/.test(normalizedName)
  ) {
    const error = new Error("Invalid filename");
    error.status = 400;
    throw error;
  }

  const lastDot = normalizedName.lastIndexOf(".");
  const extension =
    lastDot > 0 ? normalizedName.slice(lastDot + 1).toLowerCase() : "";

  if (!ALLOWED_EXTENSIONS.has(extension)) {
    const error = new Error("Unsupported filename extension");
    error.status = 415;
    throw error;
  }

  const normalizedDetectedExtension =
    detectedExtension === "jpeg" ? "jpg" : detectedExtension;

  const normalizedFileExtension = extension === "jpeg" ? "jpg" : extension;

  if (normalizedFileExtension !== normalizedDetectedExtension) {
    const error = new Error("Filename extension does not match file content");
    error.status = 415;
    throw error;
  }

  const baseName = normalizedName
    .slice(0, lastDot)
    .replace(/[^a-zA-Z0-9-_ ]/g, "_")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 100);

  if (!baseName) {
    const error = new Error("Invalid filename");
    error.status = 400;
    throw error;
  }

  return `${baseName}.${normalizedFileExtension}`;
};
