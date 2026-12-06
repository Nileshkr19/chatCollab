import { getIO } from "./websocket.server.js";
import { getRedis } from "../config/connectRedis.js";
import Channel from "../features/chat/channel/channel.models.js";
import { userRoom, workspaceRoom, channelRoom } from "./websocket.rooms.js";
import { SOCKET_EVENTS } from "./websocket.events.js";

const presenceKey = (workspaceId, userId) =>
  `presence:workspace:${workspaceId}:user:${userId}`;

export const revokeChannelAccess = async (userId, channelId) => {
  const io = getIO();

  // Notify remaining channel members that this user stopped typing.
  io.to(channelRoom(channelId)).emit(SOCKET_EVENTS.TYPING_STOPPED, {
    channelId,
    userId,
  });

  // Remove every connected socket belonging to this user from the channel.
  await io.in(userRoom(userId)).socketsLeave(channelRoom(channelId));
};

export const revokeWorkspaceAccess = async (userId, workspaceId) => {
  const io = getIO();
  const redis = getRedis();

  const channels = await Channel.find({ workspaceId }).select("_id").lean();

  // Stop typing notifications and remove the user's sockets from every
  // channel belonging to this workspace.
  for (const channel of channels) {
    const channelId = channel._id.toString();

    io.to(channelRoom(channelId)).emit(SOCKET_EVENTS.TYPING_STOPPED, {
      channelId,
      userId,
    });

    await io.in(userRoom(userId)).socketsLeave(channelRoom(channelId));
  }

  await io.in(userRoom(userId)).socketsLeave(workspaceRoom(workspaceId));

  // Clear this user's workspace presence.
  const key = presenceKey(workspaceId, userId);
  const socketIds = await redis.smembers(key);

  if (socketIds.length > 0) {
    await redis.del(key);

    io.to(workspaceRoom(workspaceId)).emit(SOCKET_EVENTS.PRESENCE_UPDATED, {
      workspaceId,
      userId,
      status: "offline",
    });
  }
};
