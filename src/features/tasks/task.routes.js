import express from "express";
import validate from "@middleware/validate.middleware.js";
import { checkPermission } from "@common/permission/permission.middleware.js";
import {
  checkChannelMembership,
  checkChannelNotArchived,
  checkChannelNotRemoved,
  checkGroupChannel,
  checkWorkspaceMembership,
} from "@features/chat/chat.middleware.js";
import {
  addTaskAssigneeController,
  createSubtaskController,
  createTaskCommentController,
  createTaskController,
  deleteSubtaskController,
  deleteTaskCommentController,
  deleteTaskController,
  getTaskBoardController,
  getTaskByIdController,
  listTaskActivityController,
  listTaskCommentsController,
  listTasksController,
  removeTaskAssigneeController,
  updateSubtaskController,
  updateTaskCommentController,
  updateTaskController,
} from "./task.controller.js";
import { getTaskOwnerIdService } from "./task.service.js";
import { getTaskCommentOwnerIdService } from "./task.comment.service.js";
import {
  addTaskAssigneeSchema,
  boardTasksQuerySchema,
  channelTaskParamsSchema,
  commentParamsSchema,
  createCommentSchema,
  createSubtaskSchema,
  createTaskSchema,
  listActivityQuerySchema,
  listCommentsQuerySchema,
  listTasksQuerySchema,
  subtaskParamsSchema,
  taskAssigneeParamsSchema,
  taskParamsSchema,
  updateCommentSchema,
  updateSubtaskSchema,
  updateTaskSchema,
} from "./task.validation.js";

const router = express.Router({ mergeParams: true });

// Scope and membership guards for all channel task routes
router.use(validate({ params: channelTaskParamsSchema }));
router.use(checkWorkspaceMembership);
router.use(checkChannelMembership);
router.use(checkChannelNotRemoved);
router.use(checkGroupChannel);

// Create task
router.post(
  "/",
  checkChannelNotArchived,
  checkPermission("tasks.create"),
  validate({ body: createTaskSchema }),
  createTaskController,
);

// List channel tasks with filtering and cursor pagination
router.get(
  "/",
  validate({ query: listTasksQuerySchema }),
  listTasksController,
);

// Get channel Kanban board grouped by status
router.get(
  "/board",
  validate({ query: boardTasksQuerySchema }),
  getTaskBoardController,
);

// Get task details
router.get(
  "/:taskId",
  validate({ params: taskParamsSchema }),
  getTaskByIdController,
);

// Update task (field-level updateOwn / updateAll / changeStatus enforced in service)
router.patch(
  "/:taskId",
  checkChannelNotArchived,
  validate({
    params: taskParamsSchema,
    body: updateTaskSchema,
  }),
  checkPermission(["tasks.updateOwn", "tasks.updateAll", "tasks.changeStatus"]),
  updateTaskController,
);

// Soft delete task
router.delete(
  "/:taskId",
  checkChannelNotArchived,
  validate({ params: taskParamsSchema }),
  checkPermission("tasks.deleteOwn", {
    ownershipKey: "tasks.deleteAll",
    getOwnerId: (req) =>
      getTaskOwnerIdService(
        req.params.workspaceId,
        req.params.channelId,
        req.params.taskId,
      ),
  }),
  deleteTaskController,
);

// Add task assignee
router.post(
  "/:taskId/assignees",
  checkChannelNotArchived,
  validate({
    params: taskParamsSchema,
    body: addTaskAssigneeSchema,
  }),
  checkPermission("tasks.assign"),
  addTaskAssigneeController,
);

// Remove task assignee
router.delete(
  "/:taskId/assignees/:userId",
  checkChannelNotArchived,
  validate({ params: taskAssigneeParamsSchema }),
  checkPermission("tasks.assign"),
  removeTaskAssigneeController,
);

// ============================================================
// SUBTASK ROUTES
// ============================================================

router.post(
  "/:taskId/subtasks",
  checkChannelNotArchived,
  validate({
    params: taskParamsSchema,
    body: createSubtaskSchema,
  }),
  checkPermission("tasks.updateOwn", {
    ownershipKey: "tasks.updateAll",
    getOwnerId: (req) =>
      getTaskOwnerIdService(
        req.params.workspaceId,
        req.params.channelId,
        req.params.taskId,
      ),
  }),
  createSubtaskController,
);

router.patch(
  "/:taskId/subtasks/:subtaskId",
  checkChannelNotArchived,
  validate({
    params: subtaskParamsSchema,
    body: updateSubtaskSchema,
  }),
  checkPermission(["tasks.updateOwn", "tasks.updateAll", "tasks.changeStatus"]),
  updateSubtaskController,
);

router.delete(
  "/:taskId/subtasks/:subtaskId",
  checkChannelNotArchived,
  validate({ params: subtaskParamsSchema }),
  checkPermission("tasks.updateOwn", {
    ownershipKey: "tasks.updateAll",
    getOwnerId: (req) =>
      getTaskOwnerIdService(
        req.params.workspaceId,
        req.params.channelId,
        req.params.taskId,
      ),
  }),
  deleteSubtaskController,
);

// ============================================================
// COMMENT ROUTES
// ============================================================

router.get(
  "/:taskId/comments",
  validate({
    params: taskParamsSchema,
    query: listCommentsQuerySchema,
  }),
  listTaskCommentsController,
);

router.post(
  "/:taskId/comments",
  checkChannelNotArchived,
  validate({
    params: taskParamsSchema,
    body: createCommentSchema,
  }),
  checkPermission("tasks.comment"),
  createTaskCommentController,
);

router.patch(
  "/:taskId/comments/:commentId",
  checkChannelNotArchived,
  validate({
    params: commentParamsSchema,
    body: updateCommentSchema,
  }),
  checkPermission("tasks.comment"),
  updateTaskCommentController,
);

router.delete(
  "/:taskId/comments/:commentId",
  checkChannelNotArchived,
  validate({ params: commentParamsSchema }),
  checkPermission("tasks.comment", {
    ownershipKey: "tasks.deleteCommentAll",
    getOwnerId: (req) =>
      getTaskCommentOwnerIdService(
        req.params.workspaceId,
        req.params.channelId,
        req.params.taskId,
        req.params.commentId,
      ),
  }),
  deleteTaskCommentController,
);

// ============================================================
// ACTIVITY ROUTES
// ============================================================

router.get(
  "/:taskId/activity",
  validate({
    params: taskParamsSchema,
    query: listActivityQuerySchema,
  }),
  listTaskActivityController,
);

export default router;
