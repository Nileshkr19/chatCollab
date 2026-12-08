import { PUBLIC_USER_SELECT } from "@features/user/user.constants.js";

export const TASK_STATUSES = ["TODO", "IN_PROGRESS", "REVIEW", "DONE"];

export const TASK_PRIORITIES = ["LOW", "MEDIUM", "HIGH", "CRITICAL"];

export const TASK_ACTIVITY_TYPES = [
  "TASK_CREATED",
  "TASK_UPDATED",
  "TASK_STATUS_CHANGED",
  "TASK_PRIORITY_CHANGED",
  "TASK_DEADLINE_CHANGED",
  "TASK_BOARD_MOVED",
  "TASK_DELETED",
  "TASK_ASSIGNEE_ADDED",
  "TASK_ASSIGNEE_REMOVED",
  "SUBTASK_CREATED",
  "SUBTASK_UPDATED",
  "SUBTASK_COMPLETED",
  "SUBTASK_REOPENED",
  "SUBTASK_DELETED",
  "COMMENT_CREATED",
  "COMMENT_UPDATED",
  "COMMENT_DELETED",
];

export const DEFAULT_TASK_LIMIT = 20;
export const MAX_TASK_LIMIT = 100;

export const TASK_DETAIL_INCLUDE = {
  creator: {
    select: PUBLIC_USER_SELECT,
  },
  assignments: {
    orderBy: {
      assignedAt: "asc",
    },
    include: {
      user: {
        select: PUBLIC_USER_SELECT,
      },
    },
  },
  subtasks: {
    orderBy: { createdAt: "asc" },
  },
  _count: {
    select: {
      comments: {
        where: { deletedAt: null },
      },
      subtasks: true,
    },
  },
};
