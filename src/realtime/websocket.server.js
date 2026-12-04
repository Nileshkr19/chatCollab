import { Server } from "socket.io";
import { authenticateWebSocket } from "./websocket.auth.js";
import { registerWebSocketHandlers } from "./websocket.handlers.js";
import { registerPresence, unregisterPresence } from "./websocket.presence.js";
import logger from "../utils/logger.js";
import { userRoom } from "./websocket.rooms.js";

let io;

export const initWebSocketServer = (httpServer) => {
  io = new Server(httpServer, {
    cors: {
      origin: process.env.CLIENT_URL || "http://localhost:5173",
      credentials: true,
    },
  });

  io.use(authenticateWebSocket);

  io.on("connection", (socket) => {
    console.log("A user connected:", socket.id);

    socket.join(userRoom(socket.user.userId));

    registerWebSocketHandlers(socket);

    registerPresence(socket, io).catch((error) => {
      logger.error("Failed to register WebSocket presence:", error);
    });

    socket.on("disconnect", (reason) => {
      console.log("A user disconnected:", socket.id);
      console.log("Reason:", reason);

      unregisterPresence(socket, io).catch((error) => {
        logger.error("Failed to unregister WebSocket presence:", error);
      });
    });
  });

  return io;
};

export const getIO = () => {
  if (!io) {
    throw new Error(
      "WebSocket server not initialized. Call initWebSocketServer first.",
    );
  }
  return io;
};
