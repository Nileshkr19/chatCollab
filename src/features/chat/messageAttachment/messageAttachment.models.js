import mongoose from "mongoose";

const messageAttachmentSchema = new mongoose.Schema(
  {
    messageId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Message",
      required: true,
    },
    channelId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Channel",
      required: true,
    },
    workspaceId: {
      type: String,
      required: true,
    },
    uploadedBy: {
      type: String,
      required: true,
    },
    url: {
      type: String,
      required: true,
    },
    name: {
      type: String,
      required: true,
    },
    size: {
      type: Number,
      required: true,
    },
    mimeType: {
      type: String,
      required: true,
    },
    key: {
      type: String,
      required: true,
    },
    fileType: {
      type: String,
      enum: ["IMAGE", "VIDEO", "AUDIO", "DOCUMENT", "OTHER"],
      default: "OTHER",
    },
    thumbnailUrl: {
      type: String,
      default: null,
    },
    uploadStatus: {
      type: String,
      enum: ["UPLOADING", "READY", "FAILED"],
      default: "READY",
      index: true,
    },
    uploadLeaseExpiresAt: {
      type: Date,
      default: null,
    },
    storageCleanupStatus: {
      type: String,
      enum: ["NOT_REQUIRED", "PENDING", "PROCESSING", "COMPLETED"],
      default: "NOT_REQUIRED",
      index: true,
    },
    cleanupClaimedBy: {
      type: String,
      default: null,
    },
    cleanupLeaseExpiresAt: {
      type: Date,
      default: null,
      index: true,
    },
    cleanupAttempts: {
      type: Number,
      default: 0,
    },
    cleanupLastError: {
      type: String,
      default: null,
    },
    expiresAt: {
      type: Date,
      default: null,
    },
    isDeleted: {
      type: Boolean,
      default: false,
    },
    deletedBy: {
      type: String,
      default: null,
    },
  },
  { timestamps: true },
);

messageAttachmentSchema.index({ messageId: 1 });
messageAttachmentSchema.index({ channelId: 1 });
messageAttachmentSchema.index({ workspaceId: 1 });
messageAttachmentSchema.index({ uploadedBy: 1 });
messageAttachmentSchema.index({ expiresAt: 1 });

messageAttachmentSchema.index(
  { channelId: 1, createdAt: -1, _id: -1 },
  {
    partialFilterExpression: {
      isDeleted: false,
    },
  },
);
messageAttachmentSchema.index({
  isDeleted: 1,
  storageCleanupStatus: 1,
  cleanupLeaseExpiresAt: 1,
  createdAt: 1,
});

const MessageAttachment = mongoose.model(
  "MessageAttachment",
  messageAttachmentSchema,
);

export default MessageAttachment;
