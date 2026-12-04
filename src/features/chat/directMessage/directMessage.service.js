import mongoose from "mongoose";
import { createHash } from "crypto";

import Channel from "../channel/channel.models.js";
import ChannelMember from "../member/channelMember.models.js";
import { getActiveWorkspaceMembership } from "../../workspace/workspace-access.service.js";

const generateDmKey = (userId, targetUserId) => {
  const participants = [userId, targetUserId].sort();

  return createHash("sha256").update(participants.join(":")).digest("hex");
};

const getExistingDM = async (workspaceId, dmKey) => {
  return Channel.findOne({
    workspaceId,
    dmKey,
    type: "DM",
    isRemoved: false,
  }).lean();
};

export const createOrGetDirectMessageService = async (
  workspaceId,
  userId,
  targetUserId,
) => {
  if (userId === targetUserId) {
    const error = new Error("You cannot create a DM with yourself");
    error.status = 400;
    throw error;
  }

  const [currentMembership, targetMembership] = await Promise.all([
    getActiveWorkspaceMembership(workspaceId, userId),
    getActiveWorkspaceMembership(workspaceId, targetUserId),
  ]);

  if (!currentMembership || !targetMembership) {
    const error = new Error(
      "Both users must be active members of the workspace",
    );
    error.status = 403;
    throw error;
  }

  const dmKey = generateDmKey(userId, targetUserId);

  const existingDM = await getExistingDM(workspaceId, dmKey);

  if (existingDM) {
    return existingDM;
  }

  const session = await mongoose.startSession();

  try {
    let createdDM;

    await session.withTransaction(async () => {
      const [channel] = await Channel.create(
        [
          {
            workspaceId,
            createdBy: userId,
            name: `DM-${dmKey.slice(0, 12)}`,
            type: "DM",
            dmKey,
            isPrivate: true,
            memberCount: 2,
          },
        ],
        { session },
      );

      await ChannelMember.create(
        [
          {
            channelId: channel._id,
            userId,
            role: "MEMBER",
          },
          {
            channelId: channel._id,
            userId: targetUserId,
            role: "MEMBER",
          },
        ],
        { session },
      );

      createdDM = channel.toObject();
    });

    return createdDM;
  } catch (error) {
    // Another concurrent request may have created this DM first.
    if (error.code === 11000) {
      const existingDM = await getExistingDM(workspaceId, dmKey);

      if (existingDM) {
        return existingDM;
      }
    }

    throw error;
  } finally {
    await session.endSession();
  }
};

export const getDirectMessagesService = async (workspaceId, userId) => {
  const memberships = await ChannelMember.find({
    userId,
    isRemoved: false,
  })
    .select("channelId")
    .lean();

  const channelIds = memberships.map((member) => member.channelId);

  const channels = await Channel.find({
    _id: { $in: channelIds },
    workspaceId,
    type: "DM",
    isArchived: false,
    isRemoved: false,
  })
    .sort({ "lastMessage.sentAt": -1, updatedAt: -1 })
    .lean();

  if (channels.length === 0) {
    return [];
  }

  const channelMembers = await ChannelMember.find({
    channelId: { $in: channels.map((channel) => channel._id) },
    isRemoved: false,
  })
    .select("channelId userId")
    .lean();

  const participantsByChannel = new Map();

  for (const member of channelMembers) {
    const channelId = member.channelId.toString();

    if (!participantsByChannel.has(channelId)) {
      participantsByChannel.set(channelId, []);
    }

    participantsByChannel.get(channelId).push(member.userId);
  }

  return channels.map((channel) => ({
    ...channel,
    participants: participantsByChannel.get(channel._id.toString()) ?? [],
  }));
};
