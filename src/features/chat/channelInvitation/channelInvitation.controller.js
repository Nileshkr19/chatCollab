import {
  createChannelInvitation,
  acceptChannelInvitation,
  rejectChannelInvitation,
  revokeChannelInvitation,
  getUserInvitations,
} from "./channelInvitation.service.js";

import asyncHandler from "@utils/asyncHandler.js";
import apiResponse from "@utils/apiResponse.js";
import logger from "@utils/logger.js";

export const createChannelInvitationController = asyncHandler(
  async (req, res) => {
    const { channelId, workspaceId } = req.params;
    const { invitedUserId } = req.body;
    const invitedBy = req.user.userId;

    const invitation = await createChannelInvitation(
      channelId,
      workspaceId,
      invitedBy,
      invitedUserId,
    );

    logger.info(
      `Channel invitation ${invitation._id} created for user ${invitedUserId} in channel ${channelId} by user ${invitedBy}`,
    );

    res
      .status(201)
      .json(
        new apiResponse(
          201,
          invitation,
          "Channel invitation created successfully",
        ),
      );
  },
);

export const acceptChannelInvitationController = asyncHandler(
  async (req, res) => {
    const { workspaceId, channelId, invitationId } = req.params;
    const userId = req.user.userId;

    const channelMember = await acceptChannelInvitation(
      invitationId,
      userId,
      workspaceId,
      channelId,
    );

    logger.info(
      `Channel invitation ${invitationId} accepted by user ${userId}`,
    );

    res
      .status(200)
      .json(
        new apiResponse(
          200,
          channelMember,
          "Channel invitation accepted successfully",
        ),
      );
  },
);

export const rejectChannelInvitationController = asyncHandler(
  async (req, res) => {
    const { workspaceId, channelId, invitationId } = req.params;
    const userId = req.user.userId;

    const invitation = await rejectChannelInvitation(
      invitationId,
      userId,
      workspaceId,
      channelId,
    );

    logger.info(
      `Channel invitation ${invitation._id} rejected by user ${userId}`,
    );

    res
      .status(200)
      .json(
        new apiResponse(
          200,
          invitation,
          "Channel invitation rejected successfully",
        ),
      );
  },
);

export const revokeChannelInvitationController = asyncHandler(
  async (req, res) => {
    const { workspaceId, channelId, invitationId } = req.params;
    const revokedBy = req.user.userId;

    const revokedInvitation = await revokeChannelInvitation(
      invitationId,
      revokedBy,
      workspaceId,
      channelId,
    );

    logger.info(
      `Channel invitation ${revokedInvitation._id} revoked by user ${revokedBy}`,
    );

    res
      .status(200)
      .json(
        new apiResponse(
          200,
          revokedInvitation,
          "Channel invitation revoked successfully",
        ),
      );
  },
);

export const getUserInvitationsController = asyncHandler(async (req, res) => {
  const { workspaceId, channelId } = req.params;
  const userId = req.user.userId;
  const status = req.query.status; // Optional query parameter to filter by status

  const invitations = await getUserInvitations(
    userId,
    status,
    workspaceId,
    channelId,
  );

  res
    .status(200)
    .json(
      new apiResponse(
        200,
        invitations,
        "User invitations retrieved successfully",
      ),
    );
});
