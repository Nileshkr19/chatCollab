// Channel Controllers
import asyncHandler from "@utils/asyncHandler.js";
import apiResponse from "@utils/apiResponse.js";
import apiError from "@utils/apiError";
import logger from "@utils/logger.js";
import {
  createChannelService,
  getChannelService,
  getWorkspaceChannelsService,
  updateChannelService,
  deleteChannelService,
  archiveChannelService,
  unArchiveChannelService,
} from "./channel.service.js";

export const createChannelController = asyncHandler(async (req, res) => {
  const workspaceId = req.params.workspaceId;
  const creatorId = req.user.userId;
  const { name, type, topic, isPrivate } = req.body;

  const channel = await createChannelService(workspaceId, creatorId, {
    name,
    type,
    topic,
    isPrivate,
  });

  if (!channel) {
    throw new apiError(400, "Failed to create channel");
  }

  logger.info(
    `Channel ${channel._id} created in workspace ${workspaceId} by user ${creatorId}`,
  );

  res
    .status(201)
    .json(new apiResponse(201, channel, "Channel created successfully"));
});

export const getChannelController = asyncHandler(async (req, res) => {
  const channelId = req.params.channelId;

  const channel = await getChannelService(channelId);

  if (!channel) {
    throw new apiError(404, "Channel not found");
  }

  res
    .status(200)
    .json(new apiResponse(200, channel, "Channel retrieved successfully"));
});

export const getWorkspaceChannelsController = asyncHandler(async (req, res) => {
  const workspaceId = req.params.workspaceId;
  const userId = req.user.userId;
  const workspaceRole = req.membership.role;

  const channels = await getWorkspaceChannelsService(
    workspaceId,
    userId,
    workspaceRole,
  );
  if (!channels) {
    throw new apiError(404, "Channels not found");
  }

  res
    .status(200)
    .json(new apiResponse(200, channels, "Channels retrieved successfully"));
});

export const updateChannelController = asyncHandler(async (req, res) => {
  const channelId = req.params.channelId;
  const { name, description, avatarUrl, topic, isPrivate } = req.body;

  const updatedChannel = await updateChannelService(channelId, {
    name,
    description,
    avatarUrl,
    topic,
    isPrivate,
  });

  if (!updatedChannel) {
    throw new apiError(404, "Channel not found");
  }

  res
    .status(200)
    .json(new apiResponse(200, updatedChannel, "Channel updated successfully"));
});

export const deleteChannelController = asyncHandler(async (req, res) => {
  const channelId = req.params.channelId;
  const userId = req.user.userId;

  const deletedChannel = await deleteChannelService(channelId, userId);

  if (!deletedChannel) {
    throw new apiError(404, "Channel not found");
  }

  res
    .status(200)
    .json(new apiResponse(200, deletedChannel, "Channel deleted successfully"));
});

export const archiveChannelController = asyncHandler(async (req, res) => {
  const channelId = req.params.channelId;
  const userId = req.user.userId;

  const archivedChannel = await archiveChannelService(channelId, userId);

  if (!archivedChannel) {
    throw new apiError(404, "Channel not found");
  }

  res
    .status(200)
    .json(
      new apiResponse(200, archivedChannel, "Channel archived successfully"),
    );
});

export const unArchiveChannelController = asyncHandler(async (req, res) => {
  const channelId = req.params.channelId;
  const userId = req.user.userId;

  const unArchivedChannel = await unArchiveChannelService(channelId, userId);

  if (!unArchivedChannel) {
    throw new apiError(404, "Channel not found");
  }

  res
    .status(200)
    .json(
      new apiResponse(
        200,
        unArchivedChannel,
        "Channel unarchived successfully",
      ),
    );
});
