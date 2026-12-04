import asyncHandler from "@utils/asyncHandler.js";
import apiResponse from "@utils/apiResponse.js";
import logger from "@utils/logger.js";
import { emitToUser, SOCKET_EVENTS } from "../../../realtime/websocket.events.js";

import {
  createOrGetDirectMessageService,
  getDirectMessagesService,
  getDirectMessageByIdService,
} from "./directMessage.service.js";

export const createDirectMessageController = asyncHandler(async (req, res) => {
  const { workspaceId } = req.params;
  const userId = req.user.userId;
  const { targetUserId } = req.body;

  const { directMessage, targetDirectMessage, created } =
    await createOrGetDirectMessageService(workspaceId, userId, targetUserId);

  if (targetDirectMessage) {
    try {
      emitToUser(targetUserId, SOCKET_EVENTS.DM_CREATED, {
        workspaceId,
        directMessage: targetDirectMessage,
      });
    } catch (error) {
      logger.warn(`Failed to emit DM_CREATED event: ${error.message}`);
    }
  }

  const statusCode = created ? 201 : 200;
  const message = created
    ? "Direct message created successfully"
    : "Direct message retrieved successfully";

  res.status(statusCode).json(new apiResponse(statusCode, directMessage, message));
});

export const getDirectMessagesController = asyncHandler(async (req, res) => {
  const { workspaceId } = req.params;
  const userId = req.user.userId;
  const { search } = req.query;

  const directMessages = await getDirectMessagesService(
    workspaceId,
    userId,
    search,
  );

  res
    .status(200)
    .json(
      new apiResponse(
        200,
        directMessages,
        "Direct messages retrieved successfully",
      ),
    );
});

export const getDirectMessageByIdController = asyncHandler(async (req, res) => {
  const { workspaceId, channelId } = req.params;
  const userId = req.user.userId;

  const directMessage = await getDirectMessageByIdService(
    workspaceId,
    channelId,
    userId,
  );

  res
    .status(200)
    .json(
      new apiResponse(
        200,
        directMessage,
        "Direct message retrieved successfully",
      ),
    );
});
