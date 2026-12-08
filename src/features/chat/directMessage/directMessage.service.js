import mongoose from "mongoose";
import { createHash } from "crypto";

import apiError from "@utils/apiError.js";
import logger from "@utils/logger.js";
import { prisma } from "@config/connectPostgres.js";
import { getRedis } from "@config/connectRedis.js";
import Channel from "../channel/channel.models.js";
import ChannelMember from "../member/channelMember.models.js";
import ReadReceipt from "../readReceipts/readReceipts.models.js";
import { getActiveWorkspaceMembership } from "../../workspace/workspace-access.service.js";

const presenceKey = (workspaceId, userId) =>
  `presence:workspace:${workspaceId}:user:${userId}`;

const getPeerPresenceMap = async (workspaceId, peerIds) => {
  const statusMap = new Map();
  if (!peerIds.length) {
    return statusMap;
  }

  try {
    const redis = getRedis();
    const pipeline = redis.pipeline();
    for (const peerId of peerIds) {
      pipeline.scard(presenceKey(workspaceId, peerId));
    }
    const results = await pipeline.exec();

    peerIds.forEach((peerId, index) => {
      const [err, count] = results?.[index] ?? [];
      statusMap.set(peerId, !err && Number(count) > 0 ? "online" : "offline");
    });
  } catch (error) {
    logger.warn(`Unable to resolve DM peer presence: ${error.message}`);
    for (const peerId of peerIds) {
      statusMap.set(peerId, "offline");
    }
  }

  return statusMap;
};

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

const validateDmParticipants = (activeMembers, expectedParticipants) => {
  const hasUnexpectedParticipant = activeMembers.some(
    (member) => !expectedParticipants.has(member.userId),
  );

  if (hasUnexpectedParticipant) {
    throw new apiError(
      409,
      "Direct message has an invalid participant configuration",
    );
  }
};

const enrichDirectMessages = async (channels, workspaceId, currentUserId) => {
  if (!channels.length) {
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

  const validChannels = channels.filter((channel) => {
    const participants =
      participantsByChannel.get(channel._id.toString()) ?? [];

    return participants.length === 2 && participants.includes(currentUserId);
  });

  if (!validChannels.length) {
    return [];
  }

  const peerIds = [
    ...new Set(
      validChannels
        .map((channel) => {
          const participants = participantsByChannel.get(
            channel._id.toString(),
          );
          return participants.find((id) => id !== currentUserId);
        })
        .filter(Boolean),
    ),
  ];

  const [users, activeMemberships, readReceipts, presenceByUser] =
    await Promise.all([
      peerIds.length
        ? prisma.user.findMany({
            where: { id: { in: peerIds } },
            select: {
              id: true,
              firstName: true,
              lastName: true,
              username: true,
              avatar_url: true,
              last_seen: true,
            },
          })
        : [],
      peerIds.length
        ? prisma.workspaceMember.findMany({
            where: {
              workspace_id: workspaceId,
              user_id: { in: peerIds },
              is_active: true,
              workspace: { deleted_at: null },
            },
            select: { user_id: true },
          })
        : [],
      ReadReceipt.find({
        channelId: { $in: validChannels.map((channel) => channel._id) },
        userId: currentUserId,
      })
        .select("channelId unreadCount lastReadAt")
        .lean(),
      getPeerPresenceMap(workspaceId, peerIds),
    ]);

  const usersById = new Map(users.map((user) => [user.id, user]));
  const activePeerIds = new Set(activeMemberships.map((m) => m.user_id));
  const receiptsByChannel = new Map(
    readReceipts.map((receipt) => [receipt.channelId.toString(), receipt]),
  );

  return validChannels.map((channel) => {
    const channelId = channel._id.toString();
    const participants = participantsByChannel.get(channelId);
    const peerId = participants.find((id) => id !== currentUserId);
    const peerUser = usersById.get(peerId);
    const receipt = receiptsByChannel.get(channelId);

    return {
      ...channel,
      participants,
      peer: peerUser
        ? {
            ...peerUser,
            status: presenceByUser.get(peerId) ?? "offline",
            isWorkspaceMember: activePeerIds.has(peerId),
          }
        : null,
      unreadCount: receipt?.unreadCount ?? 0,
      lastReadAt: receipt?.lastReadAt ?? null,
    };
  });
};

const reopenExistingDM = async (workspaceId, dmKey, userId, targetUserId) => {
  const session = await mongoose.startSession();

  try {
    let reopenedDM;

    await session.withTransaction(async () => {
      const channel = await Channel.findOne({
        workspaceId,
        dmKey,
        type: "DM",
        isRemoved: false,
      }).session(session);

      if (!channel) {
        return;
      }

      const expectedParticipants = new Set([userId, targetUserId]);

      const activeMembers = await ChannelMember.find({
        channelId: channel._id,
        isRemoved: false,
      })
        .select("userId")
        .session(session)
        .lean();

      validateDmParticipants(activeMembers, expectedParticipants);

      for (const participantId of expectedParticipants) {
        await ChannelMember.findOneAndUpdate(
          {
            channelId: channel._id,
            userId: participantId,
          },
          {
            $set: {
              isRemoved: false,
              removedBy: null,
              role: "MEMBER",
            },
            $setOnInsert: {
              joinedAt: new Date(),
            },
          },
          {
            upsert: true,
            returnDocument: "after",
            session,
            setDefaultsOnInsert: true,
          },
        );
      }

      channel.isArchived = false;
      channel.memberCount = 2;

      await channel.save({ session });

      reopenedDM = channel.toObject();
    });

    return reopenedDM ?? null;
  } finally {
    await session.endSession();
  }
};

export const createOrGetDirectMessageService = async (
  workspaceId,
  userId,
  targetUserId,
) => {
  if (userId === targetUserId) {
    throw new apiError(400, "You cannot create a DM with yourself");
  }

  const [currentMembership, targetMembership] = await Promise.all([
    getActiveWorkspaceMembership(workspaceId, userId),
    getActiveWorkspaceMembership(workspaceId, targetUserId),
  ]);

  if (!currentMembership || !targetMembership) {
    throw new apiError(
      403,
      "Both users must be active members of the workspace",
    );
  }

  const dmKey = generateDmKey(userId, targetUserId);

  const existingDM = await getExistingDM(workspaceId, dmKey);

  if (existingDM) {
    const expectedParticipants = new Set([userId, targetUserId]);
    const activeMembers = await ChannelMember.find({
      channelId: existingDM._id,
      isRemoved: false,
    })
      .select("userId")
      .lean();

    validateDmParticipants(activeMembers, expectedParticipants);

    const needsReopen =
      existingDM.isArchived ||
      existingDM.memberCount !== 2 ||
      activeMembers.length !== 2;

    const dmChannel = needsReopen
      ? ((await reopenExistingDM(workspaceId, dmKey, userId, targetUserId)) ??
        existingDM)
      : existingDM;

    const [directMessage] = await enrichDirectMessages(
      [dmChannel],
      workspaceId,
      userId,
    );
    const [targetDirectMessage] = needsReopen
      ? await enrichDirectMessages([dmChannel], workspaceId, targetUserId)
      : [null];

    return { directMessage, targetDirectMessage, created: false };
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

    const [[directMessage], [targetDirectMessage]] = await Promise.all([
      enrichDirectMessages([createdDM], workspaceId, userId),
      enrichDirectMessages([createdDM], workspaceId, targetUserId),
    ]);

    return { directMessage, targetDirectMessage, created: true };
  } catch (error) {
    // Another concurrent request may have created this DM first.
    if (error.code === 11000) {
      const concurrentDM = await reopenExistingDM(
        workspaceId,
        dmKey,
        userId,
        targetUserId,
      );

      if (concurrentDM) {
        const [directMessage] = await enrichDirectMessages(
          [concurrentDM],
          workspaceId,
          userId,
        );
        return { directMessage, targetDirectMessage: null, created: false };
      }
    }

    throw error;
  } finally {
    await session.endSession();
  }
};

export const getDirectMessagesService = async (
  workspaceId,
  userId,
  search = "",
) => {
  const memberships = await ChannelMember.find({
    userId,
    isRemoved: false,
  })
    .select("channelId")
    .lean();

  const channelIds = memberships.map((member) => member.channelId);

  if (channelIds.length === 0) {
    return [];
  }

  const channels = await Channel.find({
    _id: { $in: channelIds },
    workspaceId,
    type: "DM",
    isArchived: false,
    isRemoved: false,
  })
    .sort({ "lastMessage.sentAt": -1, updatedAt: -1 })
    .lean();

  const enrichedDMs = await enrichDirectMessages(
    channels,
    workspaceId,
    userId,
  );

  const normalizedSearch = search.trim().toLowerCase();
  if (!normalizedSearch) {
    return enrichedDMs;
  }

  return enrichedDMs.filter((dm) => {
    if (!dm.peer) return false;
    const fullName = `${dm.peer.firstName} ${dm.peer.lastName}`.toLowerCase();
    const username = dm.peer.username?.toLowerCase() ?? "";
    return (
      fullName.includes(normalizedSearch) || username.includes(normalizedSearch)
    );
  });
};

export const getDirectMessageByIdService = async (
  workspaceId,
  channelId,
  userId,
) => {
  const channel = await Channel.findOne({
    _id: channelId,
    workspaceId,
    type: "DM",
    isRemoved: false,
  }).lean();

  if (!channel) {
    throw new apiError(404, "Direct message not found");
  }

  const [enrichedDM] = await enrichDirectMessages(
    [channel],
    workspaceId,
    userId,
  );

  if (!enrichedDM) {
    throw new apiError(
      403,
      "You are not a participant in this direct message",
    );
  }

  return enrichedDM;
};
