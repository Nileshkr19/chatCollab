import { createHash } from "crypto";
import { prisma } from "@config/connectPostgres.js";
import Channel from "@features/chat/channel/channel.models.js";
import ChannelMember from "@features/chat/member/channelMember.models.js";
import Message from "@features/chat/message/message.models.js";
import MessageAttachment from "@features/chat/messageAttachment/messageAttachment.models.js";
import { PUBLIC_USER_SELECT } from "@features/user/user.constants.js";
import {
  DEFAULT_ALL_LIMIT,
  DEFAULT_SINGLE_LIMIT,
  escapeRegex,
} from "./search.constants.js";

const generateDmKey = (userId, targetUserId) => {
  const participants = [userId, targetUserId].sort();
  return createHash("sha256").update(participants.join(":")).digest("hex");
};

export const getAccessibleChannels = async (
  workspaceId,
  userId,
  workspaceRole,
) => {
  const memberships = await ChannelMember.find({
    userId,
    isRemoved: false,
  })
    .select("channelId")
    .lean();

  const memberChannelIds = memberships.map((member) => member.channelId);
  const memberChannelIdSet = new Set(memberChannelIds.map((id) => String(id)));

  const workspaceChannels = await Channel.find({
    workspaceId,
    isRemoved: false,
    isArchived: false,
  })
    .select("_id name description topic type isPrivate memberCount lastMessage")
    .lean();

  const readableChannels = [];
  const discoverableChannels = [];

  for (const channel of workspaceChannels) {
    const channelIdStr = String(channel._id);
    const isChannelMember = memberChannelIdSet.has(channelIdStr);

    if (channel.type === "DM") {
      if (isChannelMember) {
        readableChannels.push(channel);
      }
      continue;
    }

    // Group channel discovery: public channels + joined private channels (or all for OWNER)
    if (workspaceRole === "OWNER" || !channel.isPrivate || isChannelMember) {
      discoverableChannels.push(channel);
    }

    // Group channel reading (messages/files): matches checkChannelMembership
    const canReadGroupChannel =
      workspaceRole === "OWNER" ||
      isChannelMember ||
      (!channel.isPrivate && workspaceRole === "MANAGER");

    if (canReadGroupChannel) {
      readableChannels.push(channel);
    }
  }

  return {
    readableChannels,
    discoverableChannels,
  };
};

export const searchChannels = async (
  discoverableChannels,
  regex,
  { limit, offset = 0 },
) => {
  const matching = discoverableChannels.filter(
    (channel) =>
      regex.test(channel.name || "") ||
      regex.test(channel.description || "") ||
      regex.test(channel.topic || ""),
  );

  return {
    items: matching.slice(offset, offset + limit),
    total: matching.length,
  };
};

export const searchUsers = async (workspaceId, query, { limit, offset = 0 }) => {
  const where = {
    workspace_id: workspaceId,
    is_active: true,
    user: {
      deleted_at: null,
      status: "ACTIVE",
      OR: [
        { firstName: { contains: query, mode: "insensitive" } },
        { lastName: { contains: query, mode: "insensitive" } },
        { username: { contains: query, mode: "insensitive" } },
        { title: { contains: query, mode: "insensitive" } },
      ],
    },
  };

  const [memberships, total] = await Promise.all([
    prisma.workspaceMember.findMany({
      where,
      select: {
        role: true,
        user: {
          select: PUBLIC_USER_SELECT,
        },
      },
      orderBy: {
        user: {
          firstName: "asc",
        },
      },
      skip: offset,
      take: limit,
    }),
    prisma.workspaceMember.count({ where }),
  ]);

  return {
    items: memberships.map(({ user, role }) => ({
      ...user,
      role,
    })),
    total,
  };
};

export const searchDirectMessages = async (
  workspaceId,
  userId,
  query,
  { limit, offset = 0 },
) => {
  const matchingMembers = await prisma.workspaceMember.findMany({
    where: {
      workspace_id: workspaceId,
      is_active: true,
      user_id: { not: userId },
      user: {
        deleted_at: null,
        status: "ACTIVE",
        OR: [
          { firstName: { contains: query, mode: "insensitive" } },
          { lastName: { contains: query, mode: "insensitive" } },
          { username: { contains: query, mode: "insensitive" } },
        ],
      },
    },
    select: {
      user: {
        select: PUBLIC_USER_SELECT,
      },
    },
  });

  if (!matchingMembers.length) {
    return { items: [], total: 0 };
  }

  const peerByDmKey = new Map();
  for (const { user } of matchingMembers) {
    peerByDmKey.set(generateDmKey(userId, user.id), user);
  }

  const dmFilter = {
    workspaceId,
    type: "DM",
    dmKey: { $in: [...peerByDmKey.keys()] },
    isArchived: false,
    isRemoved: false,
  };

  const [dms, total] = await Promise.all([
    Channel.find(dmFilter)
      .select("_id workspaceId type dmKey lastMessage updatedAt")
      .sort({ "lastMessage.sentAt": -1, updatedAt: -1 })
      .skip(offset)
      .limit(limit)
      .lean(),
    Channel.countDocuments(dmFilter),
  ]);

  return {
    items: dms.map((dm) => ({
      ...dm,
      peer: peerByDmKey.get(dm.dmKey) ?? null,
    })),
    total,
  };
};

const resolveTargetChannelIds = (readableChannels, channelIdFilter) => {
  if (!readableChannels.length) {
    return [];
  }

  if (!channelIdFilter) {
    return readableChannels.map((channel) => channel._id);
  }

  const matched = readableChannels.find(
    (channel) => String(channel._id) === String(channelIdFilter),
  );

  return matched ? [matched._id] : [];
};

const buildCreatedAtFilter = (from, to) => {
  if (!from && !to) {
    return null;
  }

  return {
    ...(from ? { $gte: from } : {}),
    ...(to ? { $lte: to } : {}),
  };
};

const fetchUsersMap = async (userIds) => {
  const uniqueIds = [...new Set(userIds.filter(Boolean))];
  if (!uniqueIds.length) {
    return new Map();
  }

  const users = await prisma.user.findMany({
    where: { id: { in: uniqueIds } },
    select: PUBLIC_USER_SELECT,
  });

  return new Map(users.map((user) => [user.id, user]));
};

const buildChannelMap = (channels) => {
  return new Map(
    channels.map((channel) => [
      String(channel._id),
      {
        _id: channel._id,
        name: channel.name,
        type: channel.type,
        isPrivate: channel.isPrivate,
      },
    ]),
  );
};

export const searchMessages = async (
  readableChannels,
  regex,
  filters,
  { limit, offset = 0 },
) => {
  const targetChannelIds = resolveTargetChannelIds(
    readableChannels,
    filters.channelId,
  );

  if (!targetChannelIds.length) {
    return { items: [], total: 0 };
  }

  const createdAt = buildCreatedAtFilter(filters.from, filters.to);
  const query = {
    channelId: { $in: targetChannelIds },
    isDeleted: false,
    content: { $regex: regex },
    ...(filters.senderId ? { senderId: filters.senderId } : {}),
    ...(createdAt ? { createdAt } : {}),
  };

  const [messages, total] = await Promise.all([
    Message.find(query)
      .select(
        "_id channelId senderId content type parentId replyCount hasAttachments createdAt",
      )
      .sort({ createdAt: -1, _id: -1 })
      .skip(offset)
      .limit(limit)
      .lean(),
    Message.countDocuments(query),
  ]);

  if (!messages.length) {
    return { items: [], total };
  }

  const channelMap = buildChannelMap(readableChannels);
  const usersMap = await fetchUsersMap(messages.map((m) => m.senderId));

  return {
    items: messages.map((message) => ({
      ...message,
      channel: channelMap.get(String(message.channelId)) ?? null,
      sender: usersMap.get(message.senderId) ?? null,
    })),
    total,
  };
};

export const searchFiles = async (
  workspaceId,
  readableChannels,
  regex,
  filters,
  { limit, offset = 0 },
) => {
  const targetChannelIds = resolveTargetChannelIds(
    readableChannels,
    filters.channelId,
  );

  if (!targetChannelIds.length) {
    return { items: [], total: 0 };
  }

  const createdAt = buildCreatedAtFilter(filters.from, filters.to);
  const query = {
    workspaceId,
    channelId: { $in: targetChannelIds },
    isDeleted: false,
    uploadStatus: "COMPLETED",
    name: { $regex: regex },
    ...(filters.senderId ? { uploadedBy: filters.senderId } : {}),
    ...(createdAt ? { createdAt } : {}),
  };

  const [files, total] = await Promise.all([
    MessageAttachment.find(query)
      .select(
        "_id messageId channelId uploadedBy url name size mimeType fileType createdAt",
      )
      .sort({ createdAt: -1, _id: -1 })
      .skip(offset)
      .limit(limit)
      .lean(),
    MessageAttachment.countDocuments(query),
  ]);

  if (!files.length) {
    return { items: [], total };
  }

  const channelMap = buildChannelMap(readableChannels);
  const usersMap = await fetchUsersMap(files.map((f) => f.uploadedBy));

  return {
    items: files.map((file) => ({
      ...file,
      channel: channelMap.get(String(file.channelId)) ?? null,
      uploader: usersMap.get(file.uploadedBy) ?? null,
    })),
    total,
  };
};

const formatSection = (section, offset, limit) => ({
  items: section.items,
  total: section.total,
  hasMore: offset + section.items.length < section.total,
});

export const globalSearchService = async (
  workspaceId,
  userId,
  workspaceRole,
  params,
) => {
  const { q, type = "all", offset = 0, channelId, senderId, from, to } =
    params;

  const limit =
    params.limit ?? (type === "all" ? DEFAULT_ALL_LIMIT : DEFAULT_SINGLE_LIMIT);
  const regex = new RegExp(escapeRegex(q), "i");
  const filters = { channelId, senderId, from, to };
  const pagination = { limit, offset };

  const needsChannelResolution =
    type === "all" ||
    type === "messages" ||
    type === "files" ||
    type === "channels";

  const { readableChannels, discoverableChannels } = needsChannelResolution
    ? await getAccessibleChannels(workspaceId, userId, workspaceRole)
    : { readableChannels: [], discoverableChannels: [] };

  const tasks = {};

  if (type === "all" || type === "messages") {
    tasks.messages = searchMessages(
      readableChannels,
      regex,
      filters,
      pagination,
    );
  }

  if (type === "all" || type === "files") {
    tasks.files = searchFiles(
      workspaceId,
      readableChannels,
      regex,
      filters,
      pagination,
    );
  }

  if (type === "all" || type === "channels") {
    tasks.channels = searchChannels(discoverableChannels, regex, pagination);
  }

  if (type === "all" || type === "dms") {
    tasks.dms = searchDirectMessages(workspaceId, userId, q, pagination);
  }

  if (type === "all" || type === "users") {
    tasks.users = searchUsers(workspaceId, q, pagination);
  }

  const entries = await Promise.all(
    Object.entries(tasks).map(async ([key, promise]) => [
      key,
      formatSection(await promise, offset, limit),
    ]),
  );

  return {
    query: q,
    type,
    limit,
    offset,
    results: Object.fromEntries(entries),
  };
};
