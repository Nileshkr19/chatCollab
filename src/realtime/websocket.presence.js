import { prisma } from "../config/connectPostgres.js";
import { getRedis } from "../config/connectRedis.js";
import { workspaceRoom } from "./websocket.rooms.js";
import { SOCKET_EVENTS } from "./websocket.events.js";

const presenceKey = (workspaceId, userId) =>
  `presence:workspace:${workspaceId}:user:${userId}`;

export const registerPresence = async (socket, io) => {
  const userId = socket.user.userId;
  const redis = getRedis();

  const memberships = await prisma.workspaceMember.findMany({
    where: {
      user_id: userId,
      is_active: true,
      workspace: {
        is: {
          deleted_at: null,
        },
      },
    },
    select: {
      workspace_id: true,
    },
  });

  const workspaceIds = memberships.map((membership) => membership.workspace_id);

  // Store all workspace IDs before Redis operations begin,
  // so disconnect cleanup knows the complete set.
  socket.data.presenceWorkspaceIds = workspaceIds;

  for (const workspaceId of workspaceIds) {
    if (!socket.connected) {
      break;
    }

    socket.join(workspaceRoom(workspaceId));

    const connectionCount = await redis.sadd(
      presenceKey(workspaceId, userId),
      socket.id,
    );

    // Handle a disconnect that happened while Redis was processing.
    if (!socket.connected) {
      await redis.srem(presenceKey(workspaceId, userId), socket.id);
      break;
    }

    // Only the first connection announces the user as online.
    if (connectionCount === 1) {
      io.to(workspaceRoom(workspaceId)).emit(SOCKET_EVENTS.PRESENCE_UPDATED, {
        workspaceId,
        userId,
        status: "online",
      });
    }
  }
};

export const unregisterPresence = async (socket, io) => {
  const userId = socket.user.userId;
  const redis = getRedis();

  const workspaceIds = socket.data.presenceWorkspaceIds ?? [];

  for (const workspaceId of workspaceIds) {
    const key = presenceKey(workspaceId, userId);

    const removed = await redis.srem(key, socket.id);

    if (!removed) {
      continue;
    }

    const remainingConnections = await redis.scard(key);

    // Only the last disconnected socket announces offline.
    if (remainingConnections === 0) {
      io.to(workspaceRoom(workspaceId)).emit(SOCKET_EVENTS.PRESENCE_UPDATED, {
        workspaceId,
        userId,
        status: "offline",
      });
    }
  }

  socket.data.presenceWorkspaceIds = [];
};
