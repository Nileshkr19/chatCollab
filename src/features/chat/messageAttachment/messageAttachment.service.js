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

const decrementMessageAttachmentCount = async (messageId, count) => {
  if (count <= 0) return;

  await Message.updateOne({ _id: messageId }, [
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
  ]);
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
      } catch (cleanUpError) {
        logger.error("Failed to clean up attachment record:", cleanupError);
      }
    }

    try {
      await storageProvider.delete(key);
    } catch (cleanupError) {
      logger.error("Failed to clean up uploaded file:", cleanupError);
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
  const attachment = await MessageAttachment.findOne({
    _id: attachmentId,
    channelId,
    workspaceId,
    isDeleted: false,
  });

  if (!attachment) {
    const error = new Error("Attachment not found");
    error.status = 404;
    throw error;
  }

  if (!canDeleteAll && String(attachment.uploadedBy) !== String(deletedBy)) {
    const error = new Error("You can only delete your own attachments");
    error.status = 403;
    throw error;
  }

  const deletedAttachment = await MessageAttachment.findOneAndUpdate(
    {
      _id: attachmentId,
      channelId,
      workspaceId,
      isDeleted: false,
    },
    {
      $set: {
        isDeleted: true,
        deletedBy,
      },
    },
    { new: true },
  );

  if (!deletedAttachment) {
    const error = new Error("Attachment was already deleted");
    error.status = 404;
    throw error;
  }

  await decrementMessageAttachmentCount(attachment.messageId, 1);

  try {
    await storageProvider.delete(deletedAttachment.key);
  } catch (error) {
    logger.error(
      `Storage cleanup failed for ${deletedAttachment.key}: ${error.message}`,
    );
  }

  logger.info(`Attachment deleted: ${attachment.key} by user ${deletedBy}`);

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

  // Without deleteAll permission, delete only the current user's uploads.
  if (!canDeleteAll) {
    query.uploadedBy = deletedBy;
  }

  const attachments = await MessageAttachment.find(query)
    .select("_id key")
    .lean();

  if (attachments.length === 0) {
    return {
      success: true,
      message: "No attachments to delete",
      deletedCount: 0,
    };
  }

  const deleteAttachments = await promise.all(
    attachments.map((attachment) => {
      MessageAttachment.findOneAndUpdate(
        {
          _id: attachment._id,
          channelId,
          workspaceId,
          isDeleted: false,
          ...(!canDeleteAll ? { uploadedBy: deleteMany } : {}),
        },
        {
          $set: {
            isDeleted: true,
            deletedBy,
          },
        },
        { new: true },
      ).select("_id key");
    }),
  );

  const successfullyDeleted = deleteAttachments.filter(Boolean);
  const keys = attachments.map((attachment) => attachment.key);
  const deletedCount = successfullyDeleted.length;

  await decrementMessageAttachmentCount(messageId, deletedCount);

  try {
    if (keys.length > 0) {
      await storageProvider.deleteMany(keys);
    }
  } catch (error) {
    logger.error(
      `Bulk storage cleanup failed for message ${messageId}: ${error.message}`,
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
