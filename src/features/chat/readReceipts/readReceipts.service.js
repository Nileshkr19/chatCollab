import mongoose from "mongoose";
import ReadReceipt from "./readReceipts.models.js";
import Message from "../message/message.models.js";
import logger from "@utils/logger.js";
import apiError from "@utils/apiError.js";

export const createReadReceipt = async (channelId, userId) => {
  const result = await ReadReceipt.findOneAndUpdate(
    { channelId, userId },
    {
      $setOnInsert: {
        channelId,
        userId,
      },
    },
    {
      returnDocument: "after",
      upsert: true,
      setDefaultsOnInsert: true,
      includeResultMetadata: true,
    },
  );

  const readReceipt = result.value;
  const created = !result.lastErrorObject.updatedExisting;

  if (created) {
    logger.info(
      `Created new read receipt for user ${userId} in channel ${channelId}`,
    );
  } else {
    logger.info(
      `Retrieved existing read receipt for user ${userId} in channel ${channelId}`,
    );
  }

  return { readReceipt, created };
};

export const getReadReceipt = async (channelId, userId) => {
  const readReceipt = await ReadReceipt.findOne({ channelId, userId });
  if (!readReceipt) {
    logger.warn(
      `No read receipt found for user ${userId} in channel ${channelId}`,
    );
    return null;
  }

  logger.info(
    `Retrieved read receipt for user ${userId} in channel ${channelId}`,
  );
  return readReceipt;
};

export const getUnreadCount = async (channelId, userId) => {
  const readReceipt = await ReadReceipt.findOne({ channelId, userId });
  if (!readReceipt) {
    logger.warn(
      `No read receipt found for user ${userId} in channel ${channelId}`,
    );
    return null;
  }

  const unreadCount = readReceipt.unreadCount || 0;
  logger.info(
    `Retrieved unread count for user ${userId} in channel ${channelId}: ${unreadCount}`,
  );
  return unreadCount;
};

export const incrementUnreadCount = async (channelId, userId, session) => {
  const readReceipt = await ReadReceipt.findOneAndUpdate(
    { channelId, userId },
    { $inc: { unreadCount: 1 } },
    {
      returnDocument: "after",
      upsert: true,
      setDefaultsOnInsert: true,
      session,
    },
  );

  if (!readReceipt) {
    logger.warn(
      `No read receipt found for user ${userId} in channel ${channelId} to increment unread count`,
    );
    return null;
  }

  logger.info(
    `Incremented unread count for user ${userId} in channel ${channelId}. New unread count: ${readReceipt.unreadCount}`,
  );

  return readReceipt;
};

export const getReadReceiptsByChannel = async (channelId) => {
  const readReceipts = await ReadReceipt.find({ channelId });
  logger.info(
    `Retrieved ${readReceipts.length} read receipts for channel ${channelId}`,
  );
  return readReceipts;
};

export const getReadReceiptsByUser = async (userId) => {
  const readReceipts = await ReadReceipt.find({ userId });
  logger.info(
    `Retrieved ${readReceipts.length} read receipts for user ${userId}`,
  );
  return readReceipts;
};

export const deleteReadReceipt = async (channelId, userId) => {
  const deletedReadReceipt = await ReadReceipt.findOneAndDelete({
    channelId,
    userId,
  });
  if (!deletedReadReceipt) {
    logger.warn(
      `No read receipt found for user ${userId} in channel ${channelId} to delete`,
    );
    return null;
  }

  logger.info(
    `Deleted read receipt for user ${userId} in channel ${channelId}`,
  );
  return deletedReadReceipt;
};


export const updateLastReadMessage = async (channelId, userId, messageId) => {
  const session = await mongoose.startSession();

  try {
    let updatedReceipt;
    let updated = false;

    await session.withTransaction(async () => {
      const message = await Message.findOne({
        _id: messageId,
        channelId,
        isDeleted: false,
      })
        .select("_id createdAt")
        .session(session)
        .lean();

      if (!message) {
        throw new apiError(404, "Message not found in this channel");
      }

      const receipt = await ReadReceipt.findOneAndUpdate(
        { channelId, userId },
        {
          $setOnInsert: { channelId, userId },
        },
        {
          returnDocument: "after",
          upsert: true,
          setDefaultsOnInsert: true,
          session,
        },
      );

      let currentMessage = null;

      if (receipt.lastReadMessageId) {
        currentMessage = await Message.findOne({
          _id: receipt.lastReadMessageId,
          channelId,
        })
          .select("_id createdAt")
          .session(session)
          .lean();
      }

      // Never move the read position backwards.
      if (currentMessage) {
        const targetTime = message.createdAt.getTime();
        const currentTime = currentMessage.createdAt.getTime();

        const isSameOrOlder =
          targetTime < currentTime ||
          (targetTime === currentTime &&
            String(message._id) <= String(currentMessage._id));

        if (isSameOrOlder) {
          updatedReceipt = receipt;
          return;
        }
      }

      const unreadCount = await Message.countDocuments({
        channelId,
        parentId: null,
        senderId: { $ne: userId },
        isDeleted: false,
        $or: [
          { createdAt: { $gt: message.createdAt } },
          {
            createdAt: message.createdAt,
            _id: { $gt: message._id },
          },
        ],
      }).session(session);

      updatedReceipt = await ReadReceipt.findOneAndUpdate(
        { _id: receipt._id },
        {
          $set: {
            lastReadMessageId: message._id,
            lastReadAt: new Date(),
            unreadCount,
          },
        },
        {
          returnDocument: "after",
          session,
        },
      );

      updated = true;
    });

    logger.info(
      `Updated read receipt for user ${userId} in channel ${channelId}`,
    );

    return {
      readReceipt: updatedReceipt,
      updated,
    };
  } catch (error) {
    logger.error(
      `Error updating read receipt for user ${userId}: ${error.message}`,
    );
    throw error;
  } finally {
    await session.endSession();
  }
};


export const getChannelReadStatus = async (channelId) => {
  const readReceipts = await ReadReceipt.find({ channelId });
  const readStatus = readReceipts.map((receipt) => ({
    userId: receipt.userId,
    lastReadMessageId: receipt.lastReadMessageId,
    lastReadAt: receipt.lastReadAt,
    unreadCount: receipt.unreadCount,
  }));

  logger.info(
    `Retrieved read status for channel ${channelId} with ${readStatus.length} entries`,
  );
  return readStatus;
};
