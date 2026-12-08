import { canAccessChannel } from "./websocket.helper.js";
import { channelRoom, joinRoom, leaveRoom } from "./websocket.rooms.js";
import { SOCKET_EVENTS } from "./websocket.events.js";

const TYPING_TIMEOUT_MS = 5000;

export const registerWebSocketHandlers = (socket) => {
  // Track channels where this socket is currently typing.
  const typingTimers = new Map();

  const stopTyping = (channelId) => {
    const timer = typingTimers.get(channelId);

    if (timer) {
      clearTimeout(timer);
      typingTimers.delete(channelId);
    }

    socket.to(channelRoom(channelId)).emit(SOCKET_EVENTS.TYPING_STOPPED, {
      channelId,
      userId: socket.user.userId,
    });
  };

  socket.on("channel:join", async ({ channelId }, callback) => {
    try {
      const hasAccess = await canAccessChannel(socket.user.userId, channelId);

      if (!hasAccess) {
        return callback?.({
          success: false,
          message: "Access denied to the channel",
        });
      }

      joinRoom(socket, channelRoom(channelId));

      callback?.({
        success: true,
        message: "Joined channel successfully",
      });
    } catch (error) {
      callback?.({
        success: false,
        message: "Unable to join channel",
      });
    }
  });

  socket.on("channel:leave", ({ channelId }, callback) => {
    stopTyping(channelId);
    leaveRoom(socket, channelRoom(channelId));

    callback?.({
      success: true,
      message: "Left channel successfully",
    });
  });

  socket.on(SOCKET_EVENTS.TYPING_STARTED, async ({ channelId } = {}) => {
    try {
      if (!channelId || !socket.rooms.has(channelRoom(channelId))) {
        return;
      }

      const hasAccess = await canAccessChannel(socket.user.userId, channelId);

      if (!hasAccess) {
        return;
      }

      // Avoid repeatedly broadcasting typing:started.
      if (!typingTimers.has(channelId)) {
        socket.to(channelRoom(channelId)).emit(SOCKET_EVENTS.TYPING_STARTED, {
          channelId,
          userId: socket.user.userId,
        });
      } else {
        clearTimeout(typingTimers.get(channelId));
      }

      const timer = setTimeout(() => {
        stopTyping(channelId);
      }, TYPING_TIMEOUT_MS);

      typingTimers.set(channelId, timer);
    } catch (error) {
      // Ignore invalid or failed typing updates.
    }
  });

  socket.on(SOCKET_EVENTS.TYPING_STOPPED, ({ channelId } = {}) => {
    if (!channelId || !socket.rooms.has(channelRoom(channelId))) {
      return;
    }

    stopTyping(channelId);
  });

  socket.on("disconnect", () => {
    for (const channelId of typingTimers.keys()) {
      stopTyping(channelId);
    }
  });
};
