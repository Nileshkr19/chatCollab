export const MAX_ATTACHMENT_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB
export const MAX_AVATAR_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

export const ALLOWED_ATTACHMENT_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "application/pdf",
  "audio/mpeg",
  "audio/vnd.wave",
  "audio/wav",
  "audio/ogg",
  "video/mp4",
  "video/webm",
] as const;

export const ALLOWED_ATTACHMENT_EXTENSIONS = [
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
] as const;

export const ALLOWED_AVATAR_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
] as const;

export const ATTACHMENT_ACCEPT_ATTRIBUTE =
  ".jpg,.jpeg,.png,.webp,.gif,.pdf,.mp3,.wav,.ogg,.mp4,.webm";

export const AVATAR_ACCEPT_ATTRIBUTE = ".jpg,.jpeg,.png,.webp";

export interface FileValidationResult {
  valid: boolean;
  reason?: string;
}

/**
 * Mirrors server allowlist and size limits for immediate UX feedback.
 * The server remains authoritative (magic-byte inspection via file-type).
 */
export function validateAttachmentCandidate(
  file: Pick<File, "name" | "size" | "type">,
): FileValidationResult {
  if (file.size <= 0) {
    return { valid: false, reason: "File cannot be empty." };
  }
  if (file.size > MAX_ATTACHMENT_SIZE_BYTES) {
    return { valid: false, reason: "File size exceeds the 10 MB limit." };
  }

  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
  const isAllowedExt = (ALLOWED_ATTACHMENT_EXTENSIONS as readonly string[]).includes(ext);
  if (!isAllowedExt) {
    return {
      valid: false,
      reason: `Unsupported file type ".${ext || "unknown"}". Allowed: JPG, JPEG, PNG, WebP, GIF, PDF, MP3, WAV, OGG, MP4, WebM.`,
    };
  }

  return { valid: true };
}

export function validateAvatarCandidate(
  file: Pick<File, "name" | "size" | "type">,
): FileValidationResult {
  if (file.size <= 0) {
    return { valid: false, reason: "Avatar file cannot be empty." };
  }
  if (file.size > MAX_AVATAR_SIZE_BYTES) {
    return { valid: false, reason: "Avatar size exceeds the 5 MB limit." };
  }
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
  if (!["jpg", "jpeg", "png", "webp"].includes(ext)) {
    return {
      valid: false,
      reason: "Only JPG, JPEG, PNG, and WebP avatars are allowed.",
    };
  }
  return { valid: true };
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function inferMessageTypeForFiles(
  files: Pick<File, "type">[],
): "TEXT" | "IMAGE" | "VIDEO" | "AUDIO" | "FILE" {
  const first = files[0];
  if (!first) return "TEXT";
  if (first.type.startsWith("image/")) return "IMAGE";
  if (first.type.startsWith("video/")) return "VIDEO";
  if (first.type.startsWith("audio/")) return "AUDIO";
  return "FILE";
}
