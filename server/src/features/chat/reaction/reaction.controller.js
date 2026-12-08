import asyncHandler from "@utils/asyncHandler.js";
import apiResponse from "@utils/apiResponse.js";
import logger from "@utils/logger";
import {
  addReactionService,
  removeReactionService,
  removeAllReactionsService,
  getReactionsForMessageService,
  getReactionsByEmojiService,
  getReactionSummaryService,
} from "./reaction.service.js";
import {
  emitToChannel,
  SOCKET_EVENTS,
} from "../../../realtime/websocket.events.js";

const safeEmitReactionEvent = (channelId, event, payload) => {
  try {
    emitToChannel(channelId, event, payload);
  } catch (err) {
    logger.warn(`Skipped socket broadcast (${event}): ${err.message}`);
  }
};

export const addReactionController = asyncHandler(async (req, res) => {
  const { emoji } = req.body;
  const { channelId, messageId } = req.params;
  const userId = req.user.userId;

  const reaction = await addReactionService(
    channelId,
    messageId,
    userId,
    emoji,
  );
  const summary = await getReactionSummaryService(messageId, emoji);

  safeEmitReactionEvent(channelId, SOCKET_EVENTS.REACTION_ADDED, {
    channelId,
    messageId,
    reaction: summary,
  });

  return res
    .status(201)
    .json(new apiResponse(201, reaction, "Reaction added successfully"));
});

export const removeReactionController = asyncHandler(async (req, res) => {
  const { emoji } = req.body;
  const { channelId, messageId } = req.params;
  const userId = req.user.userId;

  await removeReactionService(channelId, messageId, userId, emoji);
  const summary = await getReactionSummaryService(messageId, emoji);

  safeEmitReactionEvent(channelId, SOCKET_EVENTS.REACTION_REMOVED, {
    channelId,
    messageId,
    reaction: summary,
  });

  return res
    .status(200)
    .json(new apiResponse(200, null, "Reaction removed successfully"));
});

export const removeAllReactionsController = asyncHandler(async (req, res) => {
  const { messageId } = req.params;

  const result = await removeAllReactionsService(messageId);

  return res
    .status(200)
    .json(new apiResponse(200, result, "All reactions removed successfully"));
});

export const getReactionsForMessageController = asyncHandler(
  async (req, res) => {
    const { channelId, messageId } = req.params;

    const reactions = await getReactionsForMessageService(channelId, messageId);

    return res
      .status(200)
      .json(new apiResponse(200, reactions, "Reactions fetched successfully"));
  },
);

export const getReactionsByEmojiController = asyncHandler(async (req, res) => {
  const { channelId, messageId, emoji } = req.params;

  const users = await getReactionsByEmojiService(channelId, messageId, emoji);

  return res
    .status(200)
    .json(
      new apiResponse(
        200,
        users,
        `Users who reacted with ${emoji} fetched successfully`,
      ),
    );
});
