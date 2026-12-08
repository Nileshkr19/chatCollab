import mongoose from "mongoose";
import MessageAttachment from "@features/chat/messageAttachment/messageAttachment.models.js";
import Reaction from "@features/chat/reaction/reaction.models.js";
import Message from "@features/chat/message/message.models.js";
import Channel from "@features/chat/channel/channel.models.js";
import logger from "@utils/logger.js";
import ChannelMember from "@features/chat/member/channelMember.models.js";
import { incrementUnreadCount } from "@features/chat/readReceipts/readReceipts.service.js";
import apiError from "@utils/apiError";

const syncChannelAfterMessageDeletion = async (channelId, session) => {
  const latestMessage = await Message.findOne({
    channelId,
    isDeleted: false,
  })
    .sort({ createdAt: -1, _id: -1 })
    .session(session)
    .lean();

  await Channel.updateOne(
    { _id: channelId },
    {
      $set: {
        lastMessage: latestMessage
          ? {
              messageId: latestMessage._id,
              content: latestMessage.content,
              senderId: latestMessage.senderId,
              sentAt: latestMessage.createdAt,
            }
          : null,
      },
      $pull: {
        pinnedMessages: {
          $in: await Message.find({
            channelId,
            isDeleted: true,
          })
            .distinct("_id")
            .session(session),
        },
      },
    },
    { session },
  );
};

const syncParentReplyCount = async (channelId, parentId, session) => {
  const replyCount = await Message.countDocuments({
    channelId,
    parentId,
    isDeleted: false,
  }).session(session);

  await Message.updateOne(
    {
      _id: parentId,
      channelId,
      parentId: null,
      isDeleted: false,
    },
    {
      $set: { replyCount },
    },
    { session },
  );
};

const assertCanDeleteMessages = (
  messages,
  userId,
  permissions,
  isWorkspaceOwner,
) => {
  if (isWorkspaceOwner) return;

  const canDeleteOwn = permissions?.messages?.deleteOwn;
  const canDeleteAll = permissions?.messages?.deleteAll;

  if (!canDeleteOwn && !canDeleteAll) {
    throw new apiError(403, "You do not have permission to delete messages");
  }

  if (
    !canDeleteAll &&
    messages.some((message) => String(message.senderId) !== String(userId))
  ) {
    throw new apiError(403, "You cannot delete messages sent by other users");
  }
};

// ============================================================
// CREATE MESSAGE
// ============================================================

export const createMessageService = async (
  channelId,
  senderId,
  content,
  type,
  parentId,
) => {
  const session = await mongoose.startSession();
  let newMessage;

  try {
    await session.withTransaction(async () => {
      if (parentId) {
        const parentMessage = await Message.findOne({
          _id: parentId,
          channelId,
          parentId: null,
          isDeleted: false,
        }).session(session);

        if (!parentMessage) {
          throw new apiError(404, "Parent message not found in this channel");
        }
      }

      [newMessage] = await Message.create(
        [
          {
            channelId,
            senderId,
            content,
            type,
            parentId: parentId || null,
          },
        ],
        { session },
      );

      if (parentId) {
        const updatedParent = await Message.updateOne(
          {
            _id: parentId,
            channelId,
            parentId: null,
            isDeleted: false,
          },
          { $inc: { replyCount: 1 } },
          { session },
        );

        if (updatedParent.modifiedCount !== 1) {
          throw new apiError(409, "Parent message is no longer available");
        }
      }

      if (!parentId) {
        await Channel.findByIdAndUpdate(
          channelId,
          {
            lastMessage: {
              messageId: newMessage._id,
              content: newMessage.content,
              senderId: newMessage.senderId,
              sentAt: newMessage.createdAt,
            },
          },
          { session },
        );

        const members = await ChannelMember.find({
          channelId,
          isRemoved: false,
          userId: { $ne: senderId },
        })
          .select("userId")
          .session(session)
          .lean();

        for (const member of members) {
          await incrementUnreadCount(channelId, member.userId, session);
        }
      }
    });

    logger.info(`Message created in channel ${channelId} by user ${senderId}`);

    return newMessage;
  } catch (error) {
    logger.error(
      `Error creating message in channel ${channelId}: ${error.message}`,
    );
    throw error;
  } finally {
    await session.endSession();
  }
};

// ============================================================
// GET MESSAGES BY CHANNEL ID
// ============================================================

export const getMessagesByChannelIdService = async (
  channelId,
  limit = 50,
  cursor,
) => {
  try {
    const query = {
      channelId,
      parentId: null,
      isDeleted: false,
    };

    if (cursor) {
      const cursorDate = new Date(cursor.createdAt);

      query.$or = [
        { createdAt: { $lt: cursorDate } },
        {
          createdAt: cursorDate,
          _id: { $lt: cursor._id },
        },
      ];
    }

    const messages = await Message.find(query)
      .sort({ createdAt: -1, _id: -1 })
      .limit(limit + 1);

    const hasMore = messages.length > limit;
    const paginatedMessages = messages.slice(0, limit);

    const lastMessage = paginatedMessages[paginatedMessages.length - 1];

    const nextCursor =
      hasMore && lastMessage
        ? {
            createdAt: lastMessage.createdAt,
            _id: lastMessage._id,
          }
        : null;

    return {
      messages: paginatedMessages,
      nextCursor,
    };
  } catch (error) {
    logger.error(
      `Error fetching messages for channel ${channelId}: ${error.message}`,
    );
    throw error;
  }
};

// ============================================================
// GET MESSAGE REPLIES BY PARENT MESSAGE ID AND CHANNEL ID
// ============================================================

export const getMessageRepliesService = async (
  channelId,
  parentId,
  limit = 50,
  cursor,
) => {
  const parentMessage = await Message.findOne({
    _id: parentId,
    channelId,
    parentId: null,
    isDeleted: false,
  }).select("_id");

  if (!parentMessage) {
    throw new apiError(404, "Parent message not found in this channel");
  }

  const query = {
    channelId,
    parentId,
    isDeleted: false,
  };

  if (cursor) {
    const cursorDate = new Date(cursor.createdAt);

    query.$or = [
      { createdAt: { $lt: cursorDate } },
      {
        createdAt: cursorDate,
        _id: { $lt: cursor._id },
      },
    ];
  }

  const replies = await Message.find(query)
    .sort({ createdAt: -1, _id: -1 })
    .limit(limit + 1);

  const hasMore = replies.length > limit;
  const paginatedReplies = replies.slice(0, limit);

  const lastReply = paginatedReplies[paginatedReplies.length - 1];

  return {
    replies: paginatedReplies,
    nextCursor:
      hasMore && lastReply
        ? {
            createdAt: lastReply.createdAt,
            _id: lastReply._id,
          }
        : null,
  };
};

// ============================================================
// DELETE MESSAGE
// ============================================================

export const deleteMessageService = async (
  channelId,
  messageId,
  userId,
  permissions,
  isWorkspaceOwner = false,
) => {
  const session = await mongoose.startSession();

  let deletedMessage;

  try {
    await session.withTransaction(async () => {
      const targetMessage = await Message.findOne({
        _id: messageId,
        channelId,
        isDeleted: false,
      })
        .select("_id senderId parentId")
        .session(session)
        .lean();

      if (!targetMessage) {
        throw new apiError(404, "Message not found in this channel");
      }

      // Deleting a parent also deletes its active replies.
      const replies = targetMessage.parentId
        ? []
        : await Message.find({
            channelId,
            parentId: targetMessage._id,
            isDeleted: false,
          })
            .select("_id senderId")
            .session(session)
            .lean();

      const affectedMessages = [targetMessage, ...replies];

      assertCanDeleteMessages(
        affectedMessages,
        userId,
        permissions,
        isWorkspaceOwner,
      );

      const affectedIds = affectedMessages.map((message) => message._id);

      const deletedAt = new Date();

      deletedMessage = await Message.findOneAndUpdate(
        {
          _id: messageId,
          channelId,
          isDeleted: false,
        },
        {
          $set: {
            isDeleted: true,
            deletedBy: userId,
            deletedAt,
            hasAttachments: false,
            attachmentCount: 0,
            reactionsCount: 0,
          },
        },
        {
          returnDocument: "after",
          session,
        },
      );

      if (!deletedMessage) {
        throw new apiError(409, "Message is no longer available");
      }

      // Soft-delete all active replies when deleting a parent.
      if (replies.length > 0) {
        const replyResult = await Message.updateMany(
          {
            _id: { $in: replies.map((reply) => reply._id) },
            channelId,
            isDeleted: false,
          },
          {
            $set: {
              isDeleted: true,
              deletedBy: userId,
              deletedAt,
              hasAttachments: false,
              attachmentCount: 0,
              reactionsCount: 0,
            },
          },
          { session },
        );

        if (replyResult.modifiedCount !== replies.length) {
          throw new apiError(409, "Some replies are no longer available");
        }
      }

      await MessageAttachment.updateMany(
        {
          messageId: { $in: affectedIds },
          channelId,
          isDeleted: false,
        },
        {
          $set: {
            isDeleted: true,
            deletedBy: userId,
            storageCleanupStatus: "PENDING",
          },
        },
        { session },
      );

      await Reaction.deleteMany(
        { messageId: { $in: affectedIds } },
        { session },
      );

      await Channel.updateOne(
        { _id: channelId },
        {
          $pull: {
            pinnedMessages: { $in: affectedIds },
          },
        },
        { session },
      );

      // For a deleted reply, synchronize its still-active parent.
      // For a deleted parent, no reply-count update is needed.
      if (targetMessage.parentId) {
        await syncParentReplyCount(channelId, targetMessage.parentId, session);
      }

      await syncChannelAfterMessageDeletion(channelId, session);
    });

    logger.info(`Message ${messageId} deleted by user ${userId}`);

    return deletedMessage;
  } catch (error) {
    logger.error(`Error deleting message ${messageId}: ${error.message}`);
    throw error;
  } finally {
    await session.endSession();
  }
};

// ============================================================
// EDIT MESSAGE
// ============================================================

export const editMessageService = async (
  channelId,
  messageId,
  userId,
  content,
) => {
  try {
    const updatedMessage = await Message.findOneAndUpdate(
      {
        _id: messageId,
        channelId,
        isDeleted: false,
      },
      {
        $set: {
          content,
          isEdited: true,
        },
      },
      { returnDocument: "after", runValidators: true },
    );

    if (!updatedMessage) {
      throw new apiError(404, "Message not found in this channel");
    }

    logger.info(`Message ${messageId} edited by user ${userId}`);

    return updatedMessage;
  } catch (error) {
    logger.error(`Error editing message ${messageId}: ${error.message}`);
    throw error;
  }
};

// ============================================================
// GET MESSAGE BY ID
// ============================================================

export const getMessageByIdService = async (channelId, messageId) => {
  try {
    const message = await Message.findOne({
      _id: messageId,
      channelId,
      isDeleted: false,
    });

    if (!message) {
      throw new apiError(404, "Message not found in this channel");
    }

    return message;
  } catch (error) {
    logger.error(`Error fetching message ${messageId}: ${error.message}`);
    throw error;
  }
};

// ============================================================
// BULK DELETE MESSAGES
// ============================================================

export const bulkDeleteMessagesService = async (
  channelId,
  userId,
  messageIds,
  permissions,
  isWorkspaceOwner,
) => {
  const session = await mongoose.startSession();

  try {
    const uniqueMessageIds = [...new Set(messageIds)];

    if (uniqueMessageIds.length === 0) {
      throw new apiError(400, "No message IDs provided");
    }

    let deletedCount = 0;

    await session.withTransaction(async () => {
      const messages = await Message.find({
        _id: { $in: uniqueMessageIds },
        channelId,
        isDeleted: false,
      })
        .select("_id senderId parentId")
        .session(session)
        .lean();

      if (messages.length !== uniqueMessageIds.length) {
        throw new apiError(
          404,
          "One or more messages were not found in this channel",
        );
      }

      const parentIds = messages
        .filter((message) => !message.parentId)
        .map((message) => message._id);

      const replies = parentIds.length
        ? await Message.find({
            channelId,
            parentId: { $in: parentIds },
            isDeleted: false,
          })
            .select("_id senderId parentId")
            .session(session)
            .lean()
        : [];

      const affectedMessages = [
        ...new Map(
          [...messages, ...replies].map((message) => [
            String(message._id),
            message,
          ]),
        ).values(),
      ];

      assertCanDeleteMessages(
        affectedMessages,
        userId,
        permissions,
        isWorkspaceOwner,
      );

      const ids = [
        ...new Set(affectedMessages.map((message) => String(message._id))),
      ];

      const objectIds = affectedMessages.map((message) => message._id);
      const deletedAt = new Date();

      const result = await Message.updateMany(
        {
          _id: { $in: objectIds },
          channelId,
          isDeleted: false,
        },
        {
          $set: {
            isDeleted: true,
            deletedBy: userId,
            deletedAt,
            hasAttachments: false,
            attachmentCount: 0,
            reactionsCount: 0,
          },
        },
        { session },
      );

      if (result.modifiedCount !== objectIds.length) {
        throw new apiError(409, "Some messages are no longer available");
      }

      deletedCount = result.modifiedCount;

      // Only synchronize parents that are not themselves being deleted.
      const deletedMessageIdSet = new Set(ids);

      const affectedParentIds = [
        ...new Set(
          affectedMessages
            .filter(
              (message) =>
                message.parentId &&
                !deletedMessageIdSet.has(String(message.parentId)),
            )
            .map((message) => String(message.parentId)),
        ),
      ];

      for (const parentId of affectedParentIds) {
        await syncParentReplyCount(channelId, parentId, session);
      }

      await MessageAttachment.updateMany(
        {
          messageId: { $in: objectIds },
          channelId,
          isDeleted: false,
        },
        {
          $set: {
            isDeleted: true,
            deletedBy: userId,
            storageCleanupStatus: "PENDING",
          },
        },
        { session },
      );

      await Reaction.deleteMany({ messageId: { $in: objectIds } }, { session });

      await Channel.updateOne(
        { _id: channelId },
        {
          $pull: {
            pinnedMessages: { $in: objectIds },
          },
        },
        { session },
      );

      await syncChannelAfterMessageDeletion(channelId, session);
    });

    logger.info(`Bulk deleted ${deletedCount} messages by user ${userId}`);

    return { modifiedCount: deletedCount };
  } catch (error) {
    logger.error(`Error bulk deleting messages: ${error.message}`);
    throw error;
  } finally {
    await session.endSession();
  }
};
// ============================================================
// COUNT MESSAGES
// ============================================================

export const countMessagesByChannelIdService = async (channelId) => {
  try {
    return await Message.countDocuments({
      channelId,
      isDeleted: false,
    });
  } catch (error) {
    logger.error(
      `Error counting messages for channel ${channelId}: ${error.message}`,
    );
    throw error;
  }
};

// ============================================================
// SEARCH MESSAGES
// ============================================================

export const searchMessagesInChannelService = async (
  channelId,
  searchTerm,
  limit = 50,
  cursor,
) => {
  try {
    const query = {
      channelId,
      isDeleted: false,
      $text: { $search: searchTerm },
    };

    if (cursor) {
      const cursorDate = new Date(cursor.createdAt);

      query.$or = [
        { createdAt: { $lt: cursorDate } },
        {
          createdAt: cursorDate,
          _id: { $lt: cursor._id },
        },
      ];
    }

    // Chronological sorting keeps cursor pagination consistent.
    const messages = await Message.find(query, {
      score: { $meta: "textScore" },
    })
      .sort({ createdAt: -1, _id: -1 })
      .limit(limit + 1);

    const hasMore = messages.length > limit;
    const paginatedMessages = messages.slice(0, limit);

    const lastMessage = paginatedMessages[paginatedMessages.length - 1];

    const nextCursor =
      hasMore && lastMessage
        ? {
            createdAt: lastMessage.createdAt,
            _id: lastMessage._id,
          }
        : null;

    return {
      messages: paginatedMessages,
      nextCursor,
    };
  } catch (error) {
    logger.error(
      `Error searching messages in channel ${channelId}: ${error.message}`,
    );
    throw error;
  }
};

// ============================================================
// PIN MESSAGE
// ============================================================

export const pinMessageService = async (channelId, messageId, userId) => {
  try {
    const message = await Message.findOne({
      _id: messageId,
      channelId,
      isDeleted: false,
    }).select("_id");

    if (!message) {
      throw new apiError(404, "Message not found in this channel");
    }

    // Atomic operation: prevents duplicate pinned IDs.
    const pinnedChannel = await Channel.findOneAndUpdate(
      {
        _id: channelId,
        pinnedMessages: { $ne: message._id },
      },
      {
        $addToSet: {
          pinnedMessages: message._id,
        },
      },
      { returnDocument: "after" },
    );

    if (!pinnedChannel) {
      const channelExists = await Channel.exists({
        _id: channelId,
      });

      if (!channelExists) {
        throw new apiError(404, "Channel not found");
      }

      throw new apiError(409, "Message is already pinned");
    }

    logger.info(`Message ${messageId} pinned by user ${userId}`);

    return pinnedChannel;
  } catch (error) {
    logger.error(`Error pinning message ${messageId}: ${error.message}`);
    throw error;
  }
};

// ============================================================
// UNPIN MESSAGE
// ============================================================

export const unpinMessageService = async (channelId, messageId, userId) => {
  try {
    const message = await Message.findOne({
      _id: messageId,
      channelId,
      isDeleted: false,
    }).select("_id");

    if (!message) {
      throw new apiError(404, "Message not found in this channel");
    }

    // Atomic operation: removes the message ID from pinnedMessages.
    const unpinnedChannel = await Channel.findOneAndUpdate(
      {
        _id: channelId,
        pinnedMessages: message._id,
      },
      {
        $pull: {
          pinnedMessages: message._id,
        },
      },
      { returnDocument: "after" },
    );

    if (!unpinnedChannel) {
      const channelExists = await Channel.exists({
        _id: channelId,
      });

      if (!channelExists) {
        throw new apiError(404, "Channel not found");
      }

      throw new apiError(409, "Message is not pinned");
    }

    logger.info(`Message ${messageId} unpinned by user ${userId}`);

    return unpinnedChannel;
  } catch (error) {
    logger.error(`Error unpinning message ${messageId}: ${error.message}`);
    throw error;
  }
};

// ============================================================
// GET PINNED MESSAGES
// ============================================================

export const getPinnedMessagesByChannelIdService = async (channelId) => {
  try {
    const channel = await Channel.findById(channelId)
      .select("pinnedMessages")
      .lean();

    if (!channel) {
      throw new apiError(404, "Channel not found");
    }

    if (!channel.pinnedMessages?.length) {
      return [];
    }

    const messages = await Message.find({
      _id: { $in: channel.pinnedMessages },
      channelId,
      isDeleted: false,
    }).lean();

    // Preserve the order in which messages were pinned.
    const messagesById = new Map(
      messages.map((message) => [String(message._id), message]),
    );

    const pinnedMessages = channel.pinnedMessages
      .map((id) => messagesById.get(String(id)))
      .filter(Boolean);

    logger.info(
      `Fetched ${pinnedMessages.length} pinned messages for channel ${channelId}`,
    );

    return pinnedMessages;
  } catch (error) {
    logger.error(
      `Error fetching pinned messages for channel ${channelId}: ${error.message}`,
    );
    throw error;
  }
};
