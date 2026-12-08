import mongoose from "mongoose";
import { storageProvider } from "@config/storage.js";
import MessageAttachment from "./messageAttachment.models.js";
import Message from "../message/message.models.js";
import Channel from "../channel/channel.models.js";
import logger from "@utils/logger.js";
import { v4 as uuidv4 } from "uuid";
import { getUsersWithAvatarsByIds } from "../../auth/user-access.service.js";
import path from "path";
import {
  validateAttachmentFile,
  sanitizeAttachmentFilename,
} from "./messageAttachment.security.js";

const generateStorageKey = (workspaceId, channelId, originalName) => {
  const ext = path.extname(originalName);
  const safeName = path
    .basename(originalName, ext)
    .replace(/[^a-zA-Z0-9-_]/g, "_")
    .slice(0, 50)
    .toLowerCase();

  return `${workspaceId}/${channelId}/${uuidv4()}-${safeName}${ext}`;
};

const decrementMessageAttachmentCount = async (messageId, count, session) => {
  if (count <= 0) return;

  await Message.updateOne(
    { _id: messageId },
    [
      {
        $set: {
          attachmentCount: {
            $max: [
              0,
              {
                $subtract: [{ $ifNull: ["$attachmentCount", 0] }, count],
              },
            ],
          },
        },
      },
      {
        $set: {
          hasAttachments: { $gt: ["$attachmentCount", 0] },
        },
      },
    ],
    { session },
  );
};

const validateMessageAccess = async (
  messageId,
  channelId,
  workspaceId,
  allowArchived = false,
) => {
  const channelQuery = {
    _id: channelId,
    workspaceId,
    isRemoved: false,
  };

  if (!allowArchived) {
    channelQuery.isArchived = false;
  }

  const channel = await Channel.findOne(channelQuery).select("_id");

  if (!channel) {
    const error = new Error("Channel not found or unavailable");
    error.status = 404;
    throw error;
  }

  const message = await Message.findOne({
    _id: messageId,
    channelId,
    isDeleted: false,
  }).select("_id");

  if (!message) {
    const error = new Error("Message not found in this channel");
    error.status = 404;
    throw error;
  }

  return message;
};

export const uploadAttachmentService = async (
  file,
  channelId,
  messageId,
  workspaceId,
  uploadedBy,
) => {
  await validateMessageAccess(messageId, channelId, workspaceId);

  const validatedFile = await validateAttachmentFile(file);

  const safeFilename = sanitizeAttachmentFilename(
    file.originalname,
    validatedFile.extension,
  );

  const safeFile = {
    ...file,
    originalname: safeFilename,
    mimetype: validatedFile.mimeType,
  };

  const key = generateStorageKey(workspaceId, channelId, safeFile.originalname);
  const fileType = validatedFile.fileType;

  let attachment;

  try {
    // Reserve the storage key in MongoDB before uploading.
    // If the process crashes after upload, the cleanup worker can
    // still discover this record after its upload lease expires.
    attachment = await MessageAttachment.create({
      messageId,
      channelId,
      workspaceId,
      uploadedBy,
      url: storageProvider.getPublicUrl(key),
      name: safeFile.originalname,
      size: safeFile.size,
      mimeType: safeFile.mimetype,
      key,
      fileType,
      isDeleted: true,
      uploadStatus: "UPLOADING",
      uploadLeaseExpiresAt: new Date(Date.now() + 10 * 60 * 1000),
      storageCleanupStatus: "NOT_REQUIRED",
    });

    await storageProvider.upload(key, safeFile.buffer, safeFile.mimetype);

    const session = await mongoose.startSession();

    let activeAttachment;

    try {
      await session.withTransaction(async () => {
        const updatedMessage = await Message.findOneAndUpdate(
          {
            _id: messageId,
            channelId,
            isDeleted: false,
          },
          {
            $inc: { attachmentCount: 1 },
            $set: { hasAttachments: true },
          },
          {
            returnDocument: "after",
            session,
          },
        );

        if (!updatedMessage) {
          throw new Error("Message is no longer available");
        }

        activeAttachment = await MessageAttachment.findOneAndUpdate(
          {
            _id: attachment._id,
            isDeleted: true,
            uploadStatus: "UPLOADING",
            uploadLeaseExpiresAt: { $gt: new Date() },
          },
          {
            $set: {
              isDeleted: false,
              uploadStatus: "READY",
              uploadLeaseExpiresAt: null,
              storageCleanupStatus: "NOT_REQUIRED",
            },
          },
          {
            returnDocument: "after",
            session,
          },
        );

        if (!activeAttachment) {
          throw new Error("Attachment upload reservation is no longer valid");
        }
      });
    } finally {
      await session.endSession();
    }

    if (!activeAttachment) {
      throw new Error("Failed to activate uploaded attachment");
    }

    logger.info(`Attachment uploaded: ${key} for message ${messageId}`);

    return activeAttachment;
  } catch (error) {
    // Do not delete the reservation. It is the durable cleanup record.
    // If this update fails, the upload lease will eventually expire and
    // the cleanup worker will discover it.
    if (attachment) {
      try {
        await MessageAttachment.updateOne(
          {
            _id: attachment._id,
            uploadStatus: "UPLOADING",
          },
          {
            $set: {
              isDeleted: true,
              uploadStatus: "FAILED",
              uploadLeaseExpiresAt: null,
              storageCleanupStatus: "PENDING",
              cleanupLastError: error.message.slice(0, 1000),
            },
          },
        );
      } catch (cleanupError) {
        logger.error(
          `Failed to schedule cleanup for attachment ${attachment._id}: ${cleanupError.message}`,
        );
      }
    }

    throw error;
  }
};


export const getMessageAttachmentsService = async (
  messageId,
  channelId,
  workspaceId,
) => {
  await validateMessageAccess(messageId, channelId, workspaceId, true);

  return MessageAttachment.find({
    messageId,
    channelId,
    workspaceId,
    isDeleted: false,
  })
    .select("url name size mimeType fileType createdAt uploadedBy")
    .sort({ createdAt: 1 })
    .lean();
};

export const getChannelAttachmentsService = async (
  channelId,
  { fileType, limit = 20, cursor },
) => {
  const query = {
    channelId,
    isDeleted: false,
  };

  if (fileType) query.fileType = fileType;
  if (cursor) query._id = { $lt: cursor };

  const attachments = await MessageAttachment.find(query)
    .select("url name size mimeType fileType createdAt uploadedBy")
    .sort({ _id: -1 })
    .limit(limit + 1)
    .lean();

  const hasMore = attachments.length > limit;
  const result = hasMore ? attachments.slice(0, limit) : attachments;

  const uploaderIds = [
    ...new Set(result.map((attachment) => attachment.uploadedBy)),
  ];

  const uploaders = await getUsersWithAvatarsByIds(uploaderIds);

  const uploaderMap = uploaders.reduce((acc, user) => {
    acc[user.id] = user;
    return acc;
  }, {});

  const attachmentsWithUploader = result.map((attachment) => ({
    ...attachment,
    uploader: uploaderMap[attachment.uploadedBy] || null,
  }));

  return {
    attachments: attachmentsWithUploader,
    hasMore,
    nextCursor: hasMore ? result[result.length - 1]._id : null,
  };
};

export const deleteAttachmentService = async (
  attachmentId,
  deletedBy,
  channelId,
  workspaceId,
  canDeleteAll = false,
) => {
  const query = {
    _id: attachmentId,
    channelId,
    workspaceId,
    isDeleted: false,
  };

  if (!canDeleteAll) {
    query.uploadedBy = deletedBy;
  }

  const session = await mongoose.startSession();

  let deletedAttachment;

  try {
    await session.withTransaction(async () => {
      deletedAttachment = await MessageAttachment.findOneAndUpdate(
        query,
        {
          $set: {
            isDeleted: true,
            deletedBy,
            storageCleanupStatus: "PENDING",
            cleanupClaimedBy: null,
            cleanupLeaseExpiresAt: null,
          },
        },
        {
          returnDocument: "after",
          session,
        },
      );

      if (!deletedAttachment) {
        const error = new Error("Attachment not found or already deleted");
        error.status = 404;
        throw error;
      }

      await decrementMessageAttachmentCount(
        deletedAttachment.messageId,
        1,
        session,
      );
    });
  } finally {
    await session.endSession();
  }

  logger.info(
    `Attachment deletion queued: ${deletedAttachment.key} by user ${deletedBy}`,
  );

  return {
    success: true,
    message: "Attachment deleted successfully; storage cleanup queued",
  };
};



export const deleteMessageAttachmentsService = async (
  messageId,
  deletedBy,
  channelId,
  workspaceId,
  canDeleteAll = false,
) => {
  await validateMessageAccess(messageId, channelId, workspaceId);

  const query = {
    messageId,
    channelId,
    workspaceId,
    isDeleted: false,
  };

  if (!canDeleteAll) {
    query.uploadedBy = deletedBy;
  }

  const session = await mongoose.startSession();
  let deletedCount = 0;

  try {
    await session.withTransaction(async () => {
      const attachments = await MessageAttachment.find(query)
        .select("_id")
        .session(session)
        .lean();

      let claimedCount = 0;

      for (const { _id } of attachments) {
        const deleted = await MessageAttachment.findOneAndUpdate(
          {
            ...query,
            _id,
          },
          {
            $set: {
              isDeleted: true,
              deletedBy,
              storageCleanupStatus: "PENDING",
              cleanupClaimedBy: null,
              cleanupLeaseExpiresAt: null,
            },
          },
          {
            returnDocument: "after",
            session,
          },
        )
          .select("_id")
          .lean();

        if (deleted) {
          claimedCount += 1;
        }
      }

      deletedCount = claimedCount;

      await decrementMessageAttachmentCount(messageId, deletedCount, session);
    });
  } finally {
    await session.endSession();
  }

  logger.info(
    `${deletedCount} attachments queued for deletion from message ${messageId} by user ${deletedBy}`,
  );

  return {
    success: true,
    message:
      deletedCount > 0
        ? "Message attachments deleted; storage cleanup queued"
        : "No attachments to delete",
    deletedCount,
  };
};

