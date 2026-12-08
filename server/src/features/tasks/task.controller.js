import asyncHandler from "@utils/asyncHandler.js";
import apiResponse from "@utils/apiResponse.js";
import logger from "@utils/logger.js";
import {
  boardTasksQuerySchema,
  listActivityQuerySchema,
  listCommentsQuerySchema,
  listTasksQuerySchema,
} from "./task.validation.js";
import {
  addTaskAssigneeService,
  createTaskService,
  deleteTaskService,
  getTaskBoardService,
  getTaskByIdService,
  listTasksService,
  removeTaskAssigneeService,
  updateTaskService,
} from "./task.service.js";
import {
  createSubtaskService,
  deleteSubtaskService,
  updateSubtaskService,
} from "./task.subtask.service.js";
import {
  createTaskCommentService,
  deleteTaskCommentService,
  listTaskActivityService,
  listTaskCommentsService,
  updateTaskCommentService,
} from "./task.comment.service.js";
import {
  dispatchTaskAssignedNotification,
  dispatchTaskCommentNotifications,
  dispatchTaskUpdatedNotifications,
  safeEmitTaskChannelEvent,
} from "./task.notifications.js";
import { SOCKET_EVENTS } from "../../realtime/websocket.events.js";

export const createTaskController = asyncHandler(async (req, res) => {
  const { workspaceId, channelId } = req.params;
  const userId = req.user.userId;

  const task = await createTaskService(
    workspaceId,
    channelId,
    userId,
    req.body,
    { channel: req.channel },
  );

  safeEmitTaskChannelEvent(channelId, SOCKET_EVENTS.TASK_CREATED, {
    workspaceId,
    channelId,
    task,
  });
  safeEmitTaskChannelEvent(channelId, SOCKET_EVENTS.TASK_BOARD_UPDATED, {
    workspaceId,
    channelId,
    taskId: task.id,
    action: "created",
    status: task.status,
    boardPosition: task.boardPosition,
  });

  logger.info(
    `Task ${task.id} created in channel ${channelId} by user ${userId}`,
  );

  res.status(201).json(new apiResponse(201, task, "Task created successfully"));
});

export const listTasksController = asyncHandler(async (req, res) => {
  const { workspaceId, channelId } = req.params;
  const filters = listTasksQuerySchema.parse(req.query);

  const result = await listTasksService(workspaceId, channelId, filters, {
    channel: req.channel,
  });

  res
    .status(200)
    .json(new apiResponse(200, result, "Tasks retrieved successfully"));
});

export const getTaskBoardController = asyncHandler(async (req, res) => {
  const { workspaceId, channelId } = req.params;
  const filters = boardTasksQuerySchema.parse(req.query);

  const board = await getTaskBoardService(workspaceId, channelId, filters, {
    channel: req.channel,
  });

  res
    .status(200)
    .json(new apiResponse(200, board, "Task board retrieved successfully"));
});

export const getTaskByIdController = asyncHandler(async (req, res) => {
  const { workspaceId, channelId, taskId } = req.params;

  const task = await getTaskByIdService(workspaceId, channelId, taskId, {
    channel: req.channel,
  });

  res
    .status(200)
    .json(new apiResponse(200, task, "Task retrieved successfully"));
});

export const updateTaskController = asyncHandler(async (req, res) => {
  const { workspaceId, channelId, taskId } = req.params;
  const userId = req.user.userId;
  const isWorkspaceOwner = req.membership?.role === "OWNER";

  const { task, meta } = await updateTaskService(
    workspaceId,
    channelId,
    taskId,
    userId,
    req.body,
    req.permission,
    isWorkspaceOwner,
    { channel: req.channel, includeMeta: true },
  );

  if (meta.changed) {
    safeEmitTaskChannelEvent(channelId, SOCKET_EVENTS.TASK_UPDATED, {
      workspaceId,
      channelId,
      task,
    });

    if (meta.statusChanged) {
      safeEmitTaskChannelEvent(channelId, SOCKET_EVENTS.TASK_STATUS_CHANGED, {
        workspaceId,
        channelId,
        taskId,
        fromStatus: meta.previousStatus,
        toStatus: task.status,
        boardPosition: task.boardPosition,
        task,
      });
    }

    if (meta.statusChanged || meta.boardMoveInfo) {
      safeEmitTaskChannelEvent(channelId, SOCKET_EVENTS.TASK_BOARD_UPDATED, {
        workspaceId,
        channelId,
        taskId,
        action: "moved",
        status: task.status,
        boardPosition: task.boardPosition,
        ...(meta.boardMoveInfo || {}),
      });
    }

    void dispatchTaskUpdatedNotifications({
      workspaceId,
      channel: req.channel,
      channelId,
      task,
      meta,
      actorId: userId,
    });
  }

  logger.info(
    `Task ${taskId} updated in channel ${channelId} by user ${userId}`,
  );

  res.status(200).json(new apiResponse(200, task, "Task updated successfully"));
});

export const deleteTaskController = asyncHandler(async (req, res) => {
  const { workspaceId, channelId, taskId } = req.params;
  const userId = req.user.userId;

  const result = await deleteTaskService(
    workspaceId,
    channelId,
    taskId,
    userId,
    { channel: req.channel },
  );

  safeEmitTaskChannelEvent(channelId, SOCKET_EVENTS.TASK_DELETED, {
    workspaceId,
    channelId,
    taskId,
  });
  safeEmitTaskChannelEvent(channelId, SOCKET_EVENTS.TASK_BOARD_UPDATED, {
    workspaceId,
    channelId,
    taskId,
    action: "deleted",
  });

  logger.info(
    `Task ${taskId} deleted in channel ${channelId} by user ${userId}`,
  );

  res
    .status(200)
    .json(new apiResponse(200, result, "Task deleted successfully"));
});

export const addTaskAssigneeController = asyncHandler(async (req, res) => {
  const { workspaceId, channelId, taskId } = req.params;
  const actorId = req.user.userId;
  const { userId: assigneeUserId } = req.body;

  const { assignment, taskTitle } = await addTaskAssigneeService(
    workspaceId,
    channelId,
    taskId,
    assigneeUserId,
    actorId,
    { channel: req.channel, includeMeta: true },
  );

  safeEmitTaskChannelEvent(channelId, SOCKET_EVENTS.TASK_ASSIGNEE_ADDED, {
    workspaceId,
    channelId,
    taskId,
    assignment,
  });

  void dispatchTaskAssignedNotification({
    workspaceId,
    channel: req.channel,
    channelId,
    taskId,
    taskTitle,
    assigneeUserId,
    actorId,
  });

  logger.info(
    `User ${assigneeUserId} assigned to task ${taskId} in channel ${channelId} by user ${actorId}`,
  );

  res
    .status(201)
    .json(new apiResponse(201, assignment, "Assignee added successfully"));
});

export const removeTaskAssigneeController = asyncHandler(async (req, res) => {
  const { workspaceId, channelId, taskId, userId: assigneeUserId } = req.params;
  const actorId = req.user.userId;

  const result = await removeTaskAssigneeService(
    workspaceId,
    channelId,
    taskId,
    assigneeUserId,
    actorId,
    { channel: req.channel },
  );

  safeEmitTaskChannelEvent(channelId, SOCKET_EVENTS.TASK_ASSIGNEE_REMOVED, {
    workspaceId,
    channelId,
    taskId,
    userId: assigneeUserId,
  });

  logger.info(
    `User ${assigneeUserId} unassigned from task ${taskId} in channel ${channelId} by user ${actorId}`,
  );

  res
    .status(200)
    .json(new apiResponse(200, result, "Assignee removed successfully"));
});

// ============================================================
// SUBTASK CONTROLLERS
// ============================================================

export const createSubtaskController = asyncHandler(async (req, res) => {
  const { workspaceId, channelId, taskId } = req.params;
  const userId = req.user.userId;

  const subtask = await createSubtaskService(
    workspaceId,
    channelId,
    taskId,
    userId,
    req.body,
    { channel: req.channel },
  );

  safeEmitTaskChannelEvent(channelId, SOCKET_EVENTS.TASK_UPDATED, {
    workspaceId,
    channelId,
    taskId,
    subtaskId: subtask.id,
  });

  res
    .status(201)
    .json(new apiResponse(201, subtask, "Subtask created successfully"));
});

export const updateSubtaskController = asyncHandler(async (req, res) => {
  const { workspaceId, channelId, taskId, subtaskId } = req.params;
  const userId = req.user.userId;
  const isWorkspaceOwner = req.membership?.role === "OWNER";

  const subtask = await updateSubtaskService(
    workspaceId,
    channelId,
    taskId,
    subtaskId,
    userId,
    req.body,
    req.permission,
    isWorkspaceOwner,
    { channel: req.channel },
  );

  safeEmitTaskChannelEvent(channelId, SOCKET_EVENTS.TASK_UPDATED, {
    workspaceId,
    channelId,
    taskId,
    subtaskId: subtask.id,
  });

  res
    .status(200)
    .json(new apiResponse(200, subtask, "Subtask updated successfully"));
});

export const deleteSubtaskController = asyncHandler(async (req, res) => {
  const { workspaceId, channelId, taskId, subtaskId } = req.params;
  const userId = req.user.userId;

  const result = await deleteSubtaskService(
    workspaceId,
    channelId,
    taskId,
    subtaskId,
    userId,
    { channel: req.channel },
  );

  safeEmitTaskChannelEvent(channelId, SOCKET_EVENTS.TASK_UPDATED, {
    workspaceId,
    channelId,
    taskId,
    subtaskId,
  });

  res
    .status(200)
    .json(new apiResponse(200, result, "Subtask deleted successfully"));
});

// ============================================================
// COMMENT & ACTIVITY CONTROLLERS
// ============================================================

export const listTaskCommentsController = asyncHandler(async (req, res) => {
  const { workspaceId, channelId, taskId } = req.params;
  const filters = listCommentsQuerySchema.parse(req.query);

  const result = await listTaskCommentsService(
    workspaceId,
    channelId,
    taskId,
    filters,
    { channel: req.channel },
  );

  res
    .status(200)
    .json(new apiResponse(200, result, "Comments retrieved successfully"));
});

export const createTaskCommentController = asyncHandler(async (req, res) => {
  const { workspaceId, channelId, taskId } = req.params;
  const userId = req.user.userId;

  const comment = await createTaskCommentService(
    workspaceId,
    channelId,
    taskId,
    userId,
    req.body,
    { channel: req.channel },
  );

  safeEmitTaskChannelEvent(channelId, SOCKET_EVENTS.TASK_COMMENT_CREATED, {
    workspaceId,
    channelId,
    taskId,
    comment,
  });

  void dispatchTaskCommentNotifications({
    workspaceId,
    channel: req.channel,
    channelId,
    taskId,
    comment,
    actorId: userId,
  });

  res
    .status(201)
    .json(new apiResponse(201, comment, "Comment added successfully"));
});

export const updateTaskCommentController = asyncHandler(async (req, res) => {
  const { workspaceId, channelId, taskId, commentId } = req.params;
  const userId = req.user.userId;

  const comment = await updateTaskCommentService(
    workspaceId,
    channelId,
    taskId,
    commentId,
    userId,
    req.body,
    { channel: req.channel },
  );

  safeEmitTaskChannelEvent(channelId, SOCKET_EVENTS.TASK_UPDATED, {
    workspaceId,
    channelId,
    taskId,
    commentId,
  });

  res
    .status(200)
    .json(new apiResponse(200, comment, "Comment updated successfully"));
});

export const deleteTaskCommentController = asyncHandler(async (req, res) => {
  const { workspaceId, channelId, taskId, commentId } = req.params;
  const userId = req.user.userId;

  const result = await deleteTaskCommentService(
    workspaceId,
    channelId,
    taskId,
    commentId,
    userId,
    { channel: req.channel },
  );

  safeEmitTaskChannelEvent(channelId, SOCKET_EVENTS.TASK_UPDATED, {
    workspaceId,
    channelId,
    taskId,
    commentId,
  });

  res
    .status(200)
    .json(new apiResponse(200, result, "Comment deleted successfully"));
});

export const listTaskActivityController = asyncHandler(async (req, res) => {
  const { workspaceId, channelId, taskId } = req.params;
  const filters = listActivityQuerySchema.parse(req.query);

  const result = await listTaskActivityService(
    workspaceId,
    channelId,
    taskId,
    filters,
    { channel: req.channel },
  );

  res
    .status(200)
    .json(
      new apiResponse(200, result, "Task activity retrieved successfully"),
    );
});
