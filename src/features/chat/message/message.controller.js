// Message Controllers

import asyncHandler from "@utils/asyncHandler.js";
import apiResponse from "@utils/apiResponse.js";
import apiError from "@utils/apiError.js";
import logger from "@utils/logger.js";

import {
  createMessageService,
  getMessagesByChannelIdService,
  deleteMessageService,
  editMessageService,
  getMessageByIdService,
  bulkDeleteMessagesService,
  countMessagesByChannelIdService,
  searchMessagesInChannelService,
  pinMessageService,
  unpinMessageService,
  getPinnedMessagesByChannelIdService,
  getMessageRepliesService,
} from "./message.service.js";
import ChannelMember from "@features/chat/member/channelMember.models.js";
import { dispatchMessageNotifications } from "@features/notification/notification.triggers.js";
import {
  emitToChannel,
  emitToChannelAndUsers,
  SOCKET_EVENTS,
} from "../../../realtime/websocket.events.js";

const broadcastChannelEvent = async (req, channelId, event, payload) => {
  try {
    if (req.channel?.type === "DM") {
      const members = await ChannelMember.find({
        channelId,
        isRemoved: false,
      })
        .select("userId")
        .lean();

      const userIds = members.map((member) => member.userId);
      emitToChannelAndUsers(channelId, userIds, event, payload);
      return;
    }

    emitToChannel(channelId, event, payload);
  } catch (error) {
    logger.warn(`Failed to emit ${event} event: ${error.message}`);
  }
};

// ============================================================
// CREATE MESSAGE
// ============================================================

export const createMessageController = asyncHandler(async (req, res) => {
  const channelId = req.params.channelId;
  const senderId = req.user.userId;
  const { content = "", type = "TEXT" } = req.body;

  if (type === "TEXT" && !content.trim()) {
    throw new apiError(400, "Message content cannot be empty");
  }

  const newMessage = await createMessageService(
    channelId,
    senderId,
    content,
    type,
  );

  await broadcastChannelEvent(req, channelId, SOCKET_EVENTS.MESSAGE_CREATED, {
    channelId,
    message: newMessage,
  });

  void dispatchMessageNotifications({
    workspaceId: req.params.workspaceId,
    channel: req.channel,
    message: newMessage,
    senderId,
  });

  logger.info(`Message created in channel ${channelId} by user ${senderId}`);

  res
    .status(201)
    .json(new apiResponse(201, newMessage, "Message created successfully"));
});

// ============================================================
// GET MESSAGES BY CHANNEL ID
// ============================================================

export const getMessagesByChannelIdController = asyncHandler(
  async (req, res) => {
    const channelId = req.params.channelId;
    const limit = parseInt(req.query.limit, 10) || 50;
    const cursor = req.query.cursor ? JSON.parse(req.query.cursor) : null;

    const messages = await getMessagesByChannelIdService(
      channelId,
      limit,
      cursor,
    );

    res
      .status(200)
      .json(new apiResponse(200, messages, "Messages retrieved successfully"));
  },
);

// ============================================================
// DELETE MESSAGE
// ============================================================

export const deleteMessageController = asyncHandler(async (req, res) => {
  const channelId = req.params.channelId;
  const messageId = req.params.messageId;
  const userId = req.user.userId;

  const deletedMessage = await deleteMessageService(
    channelId,
    messageId,
    userId,
    req.permission,
    req.membership?.role === "OWNER",
  );

  await broadcastChannelEvent(req, channelId, SOCKET_EVENTS.MESSAGE_DELETED, {
    channelId,
    messageId,
    parentId: deletedMessage.parentId ?? null,
    message: deletedMessage,
  });

  logger.info(`Message ${messageId} deleted by user ${userId}`);

  res
    .status(200)
    .json(
      new apiResponse(200, deletedMessage, "Message deleted successfully"),
    );
});

// ============================================================
// EDIT MESSAGE
// ============================================================

export const editMessageController = asyncHandler(async (req, res) => {
  const channelId = req.params.channelId;
  const messageId = req.params.messageId;
  const userId = req.user.userId;
  const { content } = req.body;

  if (!content || content.trim() === "") {
    throw new apiError(400, "Message content cannot be empty");
  }

  const updatedMessage = await editMessageService(
    channelId,
    messageId,
    userId,
    content,
  );

  await broadcastChannelEvent(req, channelId, SOCKET_EVENTS.MESSAGE_UPDATED, {
    channelId,
    message: updatedMessage,
  });

  logger.info(`Message ${messageId} edited by user ${userId}`);

  res
    .status(200)
    .json(new apiResponse(200, updatedMessage, "Message edited successfully"));
});

// ============================================================
// GET MESSAGE BY ID
// ============================================================

export const getMessageByIdController = asyncHandler(async (req, res) => {
  const channelId = req.params.channelId;
  const messageId = req.params.messageId;

  const message = await getMessageByIdService(channelId, messageId);

  logger.info(`Message ${messageId} retrieved`);

  res
    .status(200)
    .json(new apiResponse(200, message, "Message retrieved successfully"));
});

// ============================================================
// BULK DELETE MESSAGES
// ============================================================

export const bulkDeleteMessagesController = asyncHandler(async (req, res) => {
  const channelId = req.params.channelId;
  const userId = req.user.userId;
  const { messageIds } = req.body;

  const result = await bulkDeleteMessagesService(
    channelId,
    userId,
    messageIds,
    req.permission,
    req.membership?.role === "OWNER",
  );

  await broadcastChannelEvent(req, channelId, SOCKET_EVENTS.MESSAGES_DELETED, {
    channelId,
    messageIds,
    deletedCount: result.modifiedCount,
  });

  logger.info(
    `Bulk deleted ${result.modifiedCount} messages in channel ${channelId} by user ${userId}`,
  );

  res.status(200).json(
    new apiResponse(
      200,
      {
        deletedCount: result.modifiedCount,
      },
      "Messages deleted successfully",
    ),
  );
});

// ============================================================
// COUNT MESSAGES
// ============================================================

export const countMessagesByChannelIdController = asyncHandler(
  async (req, res) => {
    const channelId = req.params.channelId;

    const count = await countMessagesByChannelIdService(channelId);

    logger.info(`Counted messages in channel ${channelId}`);

    res.status(200).json(
      new apiResponse(
        200,
        {
          count,
        },
        "Message count retrieved successfully",
      ),
    );
  },
);

// ============================================================
// SEARCH MESSAGES
// ============================================================

export const searchMessagesInChannelController = asyncHandler(
  async (req, res) => {
    const channelId = req.params.channelId;
    const searchTerm = req.query.q;
    const limit = parseInt(req.query.limit, 10) || 50;
    const cursor = req.query.cursor ? JSON.parse(req.query.cursor) : null;

    if (!searchTerm || searchTerm.trim() === "") {
      throw new apiError(400, "Search term cannot be empty");
    }

    const { messages, nextCursor } = await searchMessagesInChannelService(
      channelId,
      searchTerm,
      limit,
      cursor,
    );

    logger.info(
      `Searched messages in channel ${channelId} with term "${searchTerm}"`,
    );

    res.status(200).json(
      new apiResponse(
        200,
        {
          messages,
          nextCursor,
        },
        "Messages searched successfully",
      ),
    );
  },
);

// ============================================================
// PIN MESSAGE
// ============================================================

export const pinMessageController = asyncHandler(async (req, res) => {
  const channelId = req.params.channelId;
  const messageId = req.params.messageId;
  const userId = req.user.userId;

  const pinnedChannel = await pinMessageService(channelId, messageId, userId);

  logger.info(`Message ${messageId} pinned by user ${userId}`);

  res
    .status(200)
    .json(new apiResponse(200, pinnedChannel, "Message pinned successfully"));
});

// ============================================================
// UNPIN MESSAGE
// ============================================================

export const unpinMessageController = asyncHandler(async (req, res) => {
  const channelId = req.params.channelId;
  const messageId = req.params.messageId;
  const userId = req.user.userId;

  const unpinnedChannel = await unpinMessageService(
    channelId,
    messageId,
    userId,
  );

  logger.info(`Message ${messageId} unpinned by user ${userId}`);

  res
    .status(200)
    .json(
      new apiResponse(200, unpinnedChannel, "Message unpinned successfully"),
    );
});

// ============================================================
// GET PINNED MESSAGES
// ============================================================

export const getPinnedMessagesByChannelIdController = asyncHandler(
  async (req, res) => {
    const channelId = req.params.channelId;

    const pinnedMessages = await getPinnedMessagesByChannelIdService(channelId);

    logger.info(`Retrieved pinned messages for channel ${channelId}`);

    res
      .status(200)
      .json(
        new apiResponse(
          200,
          pinnedMessages,
          "Pinned messages retrieved successfully",
        ),
      );
  },
);

// ============================================================
// CREATE THREAD REPLY
// ============================================================

export const createReplyController = asyncHandler(async (req, res) => {
  const { channelId, messageId } = req.params;
  const senderId = req.user.userId;
  const { content, type } = req.body;

  const reply = await createMessageService(
    channelId,
    senderId,
    content,
    type,
    messageId,
  );

  await broadcastChannelEvent(req, channelId, SOCKET_EVENTS.MESSAGE_CREATED, {
    channelId,
    message: reply,
  });

  void dispatchMessageNotifications({
    workspaceId: req.params.workspaceId,
    channel: req.channel,
    message: reply,
    senderId,
  });

  res
    .status(201)
    .json(new apiResponse(201, reply, "Reply created successfully"));
});

// ============================================================
// GET MESSAGE REPLIES (ALIAS FOR GET THREAD REPLIES)
// ============================================================
export const getMessageRepliesController = asyncHandler(async (req, res) => {
  const { channelId, messageId } = req.params;
  const limit = parseInt(req.query.limit, 10) || 50;
  const cursor = req.query.cursor ? JSON.parse(req.query.cursor) : null;

  const result = await getMessageRepliesService(
    channelId,
    messageId,
    limit,
    cursor,
  );

  res
    .status(200)
    .json(
      new apiResponse(200, result, "Message replies retrieved successfully"),
    );
});
