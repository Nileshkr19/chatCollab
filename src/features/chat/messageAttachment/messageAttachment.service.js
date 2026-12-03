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
    await storageProvider.upload(key, safeFile.buffer, safeFile.mimetype);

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
    });

    const updatedMessage = await Message.findOneAndUpdate(
      { _id: messageId, channelId, isDeleted: false },
      {
        $inc: { attachmentCount: 1 },
        $set: { hasAttachments: true },
      },
      { new: true },
    );

    if (!updatedMessage) {
      throw new Error("Message is no longer available");
    }
  } catch (error) {
    if (attachment) {
      try {
        await MessageAttachment.findByIdAndDelete(attachment._id);
      } catch (cleanupError) {
        logger.error(
          `Failed to clean up attachment record ${attachment._id}: ${cleanupError.message}`,
        );
      }
    }

    try {
      await storageProvider.delete(key);
    } catch (cleanupError) {
      logger.error(
        `Failed to clean up uploaded file ${key}: ${cleanupError.message}`,
      );
    }

    throw error;
  }

  logger.info(`Attachment uploaded: ${key} for message ${messageId}`);

  return attachment;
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
          },
        },
        {
          new: true,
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

  // MongoDB transaction is committed at this point.
  // Storage cleanup is deliberately outside the transaction.
  try {
    await storageProvider.delete(deletedAttachment.key);

    await MessageAttachment.updateOne(
      {
        _id: deletedAttachment._id,
        storageCleanupStatus: "PENDING",
      },
      {
        $set: {
          storageCleanupStatus: "COMPLETED",
        },
      },
    );
  } catch (error) {
    logger.error(
      `Storage cleanup remains pending for ${deletedAttachment.key}: ${error.message}`,
    );
  }

  logger.info(
    `Attachment deleted: ${deletedAttachment.key} by user ${deletedBy}`,
  );

  return {
    success: true,
    message: "Attachment deleted successfully",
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
  let deletedAttachments = [];

  try {
    await session.withTransaction(async () => {
      // Reset this because withTransaction may retry its callback.
      deletedAttachments = [];

      const attachments = await MessageAttachment.find(query)
        .select("_id")
        .session(session)
        .lean();

      // Claim attachments sequentially inside the transaction.
      // Do not use Promise.all with operations sharing a transaction session.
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
            },
          },
          {
            new: true,
            session,
          },
        )
          .select("_id key")
          .lean();

        if (deleted) {
          deletedAttachments.push(deleted);
        }
      }

      // Keep attachment records and message counters consistent.
      await decrementMessageAttachmentCount(
        messageId,
        deletedAttachments.length,
        session,
      );
    });
  } finally {
    await session.endSession();
  }

  const deletedCount = deletedAttachments.length;

  if (deletedCount === 0) {
    return {
      success: true,
      message: "No attachments to delete",
      deletedCount: 0,
    };
  }

  const attachmentIds = deletedAttachments.map(({ _id }) => _id);
  const keys = deletedAttachments.map(({ key }) => key);

  // Storage operations happen after the MongoDB transaction commits.
  try {
    await storageProvider.deleteMany(keys);
  } catch (error) {
    logger.error(
      `Bulk storage cleanup remains pending for message ${messageId}: ${error.message}`,
    );

    return {
      success: true,
      message: "Message attachments deleted; storage cleanup is pending",
      deletedCount,
    };
  }

  // Mark cleanup complete only after storage deletion succeeds.
  try {
    await MessageAttachment.updateMany(
      {
        _id: { $in: attachmentIds },
        storageCleanupStatus: "PENDING",
      },
      {
        $set: {
          storageCleanupStatus: "COMPLETED",
        },
      },
    );
  } catch (error) {
    logger.error(
      `Failed to mark bulk storage cleanup as completed for message ${messageId}: ${error.message}`,
    );
  }

  logger.info(
    `${deletedCount} attachments deleted for message ${messageId} by user ${deletedBy}`,
  );

  return {
    success: true,
    message: "Message attachments deleted successfully",
    deletedCount,
  };
};
