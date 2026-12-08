import ChannelInvitation from "./channelInvitation.models.js";
import ChannelMember from "../member/channelMember.models.js";
import Channel from "../channel/channel.models.js";
import logger from "@utils/logger.js";
import { getActiveWorkspaceMembership } from "../../workspace/workspace-access.service.js";
import {
  NOTIFICATION_ENTITY_TYPES,
  NOTIFICATION_TYPES,
} from "../../notification/notification.constants.js";
import { safeNotify } from "../../notification/notification.triggers.js";

export const createChannelInvitation = async (
  channelId,
  workspaceId,
  invitedBy,
  invitedUserId,
) => {
  const channel = await Channel.findOne({
    _id: channelId,
    workspaceId,
    isRemoved: false,
    isArchived: false,
  });
  if (!channel) {
    throw new Error("Channel not found");
  }
  if (channel.type === "DM") {
    const error = new Error(
      "Invitations cannot be sent for direct message conversations",
    );
    error.statusCode = 400;
    throw error;
  }
  if (!channel.isPrivate) {
    const error = new Error(
      "Invitations can only be sent for private channels",
    );
    error.statusCode = 400;
    throw error;
  }

  const workspaceMember = await getActiveWorkspaceMembership(
    workspaceId,
    invitedUserId,
  );
  if (!workspaceMember) {
    const error = new Error("Invited user is not a member of the workspace");
    error.statusCode = 400;
    throw error;
  }

  const channelMember = await ChannelMember.findOne({
    channelId,
    userId: invitedUserId,
    isRemoved: false,
  });
  if (channelMember) {
    const error = new Error("Invited user is already a member of the channel");
    error.statusCode = 400;
    throw error;
  }

  const existingInvitation = await ChannelInvitation.findOne({
    channelId,
    invitedUserId,
    status: "pending",
  });
  if (existingInvitation) {
    const error = new Error("An invitation is already pending for this user");
    error.statusCode = 400;
    throw error;
  }

  const invitation = await ChannelInvitation.create({
    workspaceId,
    channelId,
    invitedBy,
    invitedUserId,
    status: "pending",
  });

  await safeNotify({
    userId: invitedUserId,
    workspaceId,
    actorId: invitedBy,
    type: NOTIFICATION_TYPES.CHANNEL_INVITATION,
    title: `Invitation to #${channel.name}`,
    content: "You have been invited to join a private channel",
    entityType: NOTIFICATION_ENTITY_TYPES.CHANNEL_INVITATION,
    entityId: invitation._id.toString(),
    metadata: {
      channelId,
      invitationId: invitation._id.toString(),
    },
    sendEmail: true,
  });

  return invitation;
};

export const acceptChannelInvitation = async (
  invitationId,
  userId,
  workspaceId,
  channelId,
) => {
  const invitation = await ChannelInvitation.findOne({
    _id: invitationId,
    workspaceId,
    channelId,
    invitedUserId: userId,
    status: "pending",
  }).lean();
  if (!invitation) {
    const error = new Error("Invitation not found or already processed");
    error.statusCode = 404;
    throw error;
  }
  if (invitation.invitedUserId !== userId) {
    const error = new Error("You are not authorized to accept this invitation");
    error.statusCode = 403;
    throw error;
  }

  if (invitation.status === "pending" && invitation.expiresAt < new Date()) {
    const error = new Error("Invitation has expired");
    error.statusCode = 410;
    throw error;
  }

  const workspaceMembership = await getActiveWorkspaceMembership(
    invitation.workspaceId,
    userId,
  );

  if (!workspaceMembership) {
    const error = new Error(
      "You are no longer an active member of this workspace",
    );
    error.statusCode = 403;
    throw error;
  }

  const session = await ChannelMember.startSession();
  session.startTransaction();
  try {
    const channel = await Channel.findOne({
      _id: invitation.channelId,
      workspaceId,
      isRemoved: false,
      isArchived: false,
    }).session(session);
    if (!channel) {
      const error = new Error("Channel is no longer available");
      error.statusCode = 410;
      throw error;
    }

    const existingActiveMember = await ChannelMember.findOne({
      channelId: invitation.channelId,
      userId,
      isRemoved: false,
    }).session(session);

    if (existingActiveMember) {
      const error = new Error("You are already a member of this channel");
      error.statusCode = 409;
      throw error;
    }

    const channelMember = await ChannelMember.findOneAndUpdate(
      {
        channelId: invitation.channelId,
        userId,
      },
      {
        $set: {
          isRemoved: false,
          removedBy: null,
          role: "MEMBER",
          joinedAt: new Date(),
          invitedBy: invitation.invitedBy,
        },
      },
      {
        upsert: true,
        returnDocument: "after",
        session,
        setDefaultsOnInsert: true,
      },
    );

    const updatedInvitation = await ChannelInvitation.findOneAndUpdate(
      {
        _id: invitationId,
        workspaceId,
        channelId,
        status: "pending",
      },
      {
        status: "accepted",
        responseAt: new Date(),
      },
      { returnDocument: "after", session },
    );

    if (!updatedInvitation) {
      const error = new Error("Failed to accept invitation, please try again");
      error.statusCode = 500;
      throw error;
    }

    await Channel.findByIdAndUpdate(
      invitation.channelId,
      { $inc: { memberCount: 1 } },
      { session },
    );
    await session.commitTransaction();

    logger.info(
      `User ${userId} accepted invitation to channel ${invitation.channelId}`,
    );

    return channelMember;
  } catch (error) {
    await session.abortTransaction();
    logger.error(`Error accepting channel invitation: ${error.message}`);
    if (error.statusCode || error.status) {
      throw error;
    }
    const err = new Error("Failed to accept invitation, please try again");
    err.statusCode = 500;
    throw err;
  } finally {
    session.endSession();
  }
};

export const rejectChannelInvitation = async (
  invitationId,
  userId,
  workspaceId,
  channelId,
) => {
  const invitation = await ChannelInvitation.findOne({
    _id: invitationId,
    workspaceId,
    channelId,
    invitedUserId: userId,
    status: "pending",
  });
  if (!invitation) {
    const error = new Error("Invitation not found or already processed");
    error.statusCode = 404;
    throw error;
  }
  if (invitation.invitedUserId !== userId) {
    const error = new Error("You are not authorized to reject this invitation");
    error.statusCode = 403;
    throw error;
  }

  if (invitation.status === "pending" && invitation.expiresAt < new Date()) {
    const error = new Error("Invitation has expired");
    error.statusCode = 410;
    throw error;
  }
  const updatedInvitation = await ChannelInvitation.findOneAndUpdate(
    { _id: invitationId, workspaceId, channelId, status: "pending" },
    { status: "rejected", responseAt: new Date() },
    { returnDocument: "after" },
  );
  if (!updatedInvitation) {
    const error = new Error("Failed to reject invitation, please try again");
    error.statusCode = 500;
    throw error;
  }
  return updatedInvitation;
};

export const revokeChannelInvitation = async (
  invitationId,
  revokedBy,
  workspaceId,
  channelId,
) => {
  const invitation = await ChannelInvitation.findOne({
    _id: invitationId,
    workspaceId,
    channelId,
    invitedBy: revokedBy,
    status: "pending",
  });
  if (!invitation) {
    const error = new Error("Invitation not found or already processed");
    error.statusCode = 404;
    throw error;
  }
  if (invitation.invitedBy !== revokedBy) {
    const error = new Error("You are not authorized to revoke this invitation");
    error.statusCode = 403;
    throw error;
  }

  if (invitation.status === "pending" && invitation.expiresAt < new Date()) {
    const error = new Error("Invitation has expired");
    error.statusCode = 410;
    throw error;
  }
  const updatedInvitation = await ChannelInvitation.findOneAndUpdate(
    {
      _id: invitationId,
      workspaceId,
      channelId,
      invitedBy: revokedBy,
      status: "pending",
    },
    {
      status: "revoked",
      responseAt: new Date(),
    },
    { returnDocument: "after" },
  );

  if (!updatedInvitation) {
    const error = new Error("Failed to revoke invitation, please try again");
    error.statusCode = 500;
    throw error;
  }
  logger.info(
    `User ${revokedBy} revoked invitation ${invitationId} for channel ${invitation.channelId}`,
  );

  return updatedInvitation;
};

export const getUserInvitations = async (
  userId,
  status,
  workspaceId,
  channelId,
) => {
  const filter = {
    invitedUserId: userId,
    ...(workspaceId ? { workspaceId } : {}),
    ...(channelId ? { channelId } : {}),
  };
  if (
    status &&
    ["pending", "accepted", "rejected", "revoked"].includes(status)
  ) {
    filter.status = status;
  }
  const invitations = await ChannelInvitation.find(filter)
    .populate("channelId", "name isPrivate")
    .sort({ createdAt: -1 })
    .lean();
  return invitations;
};
