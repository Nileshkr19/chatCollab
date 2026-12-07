import { getIO } from "./websocket.server.js";
import { workspaceRoom, channelRoom, userRoom } from "./websocket.rooms.js";

export const SOCKET_EVENTS = {
  DM_CREATED: "dm:created",
  MESSAGE_CREATED: "message:created",
  MESSAGE_UPDATED: "message:updated",
  MESSAGE_DELETED: "message:deleted",
  MESSAGES_DELETED: "messages:deleted",
  TYPING_STARTED: "typing:started",
  TYPING_STOPPED: "typing:stopped",
  REACTION_ADDED: "reaction:added",
  REACTION_REMOVED: "reaction:removed",
  PRESENCE_UPDATED: "presence:updated",
  READ_RECEIPT_CREATED: "read_receipt:created",
  READ_RECEIPT_UPDATED: "read_receipt:updated",
  NOTIFICATION_CREATED: "notification:created",
  NOTIFICATION_READ: "notification:read",
  NOTIFICATION_ALL_READ: "notification:all_read",
  NOTIFICATION_DELETED: "notification:deleted",
  USER_PROFILE_UPDATED: "user:profile_updated",
  USER_PREFERENCES_UPDATED: "user:preferences_updated",
  TASK_CREATED: "task:created",
  TASK_UPDATED: "task:updated",
  TASK_DELETED: "task:deleted",
  TASK_ASSIGNEE_ADDED: "task:assignee_added",
  TASK_ASSIGNEE_REMOVED: "task:assignee_removed",
  TASK_STATUS_CHANGED: "task:status_changed",
  TASK_COMMENT_CREATED: "task:comment_created",
  TASK_BOARD_UPDATED: "task:board_updated",
};

export const emitToWorkspace = (workspaceId, event, data) => {
  const io = getIO();
  const room = workspaceRoom(workspaceId);
  io.to(room).emit(event, data);
};

export const emitToChannel = (channelId, event, data) => {
  const io = getIO();
  const room = channelRoom(channelId);
  io.to(room).emit(event, data);
};

export const emitToUser = (userId, event, data) => {
  const io = getIO();
  const room = userRoom(userId);
  io.to(room).emit(event, data);
};

export const emitToChannelAndUsers = (channelId, userIds, event, data) => {
  const io = getIO();
  let target = io.to(channelRoom(channelId));

  for (const userId of userIds) {
    target = target.to(userRoom(userId));
  }

  target.emit(event, data);
};
