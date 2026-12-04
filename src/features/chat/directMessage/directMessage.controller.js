import asyncHandler from "@utils/asyncHandler.js";
import apiResponse from "@utils/apiResponse.js";

import {
  createOrGetDirectMessageService,
  getDirectMessagesService,
} from "./directMessage.service.js";

export const createDirectMessageController = asyncHandler(async (req, res) => {
  const { workspaceId } = req.params;
  const userId = req.user.userId;
  const { targetUserId } = req.body;

  const directMessage = await createOrGetDirectMessageService(
    workspaceId,
    userId,
    targetUserId,
  );

  res
    .status(200)
    .json(
      new apiResponse(
        200,
        directMessage,
        "Direct message retrieved or created successfully",
      ),
    );
});

export const getDirectMessagesController = asyncHandler(async (req, res) => {
  const { workspaceId } = req.params;
  const userId = req.user.userId;

  const directMessages = await getDirectMessagesService(workspaceId, userId);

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
