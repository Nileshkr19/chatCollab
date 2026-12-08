import { z } from "zod";
import {
  DEFAULT_TASK_LIMIT,
  MAX_TASK_LIMIT,
  TASK_PRIORITIES,
  TASK_STATUSES,
} from "./task.constants.js";

const objectId = z
  .string()
  .regex(/^[0-9a-fA-F]{24}$/, "Invalid MongoDB ID format");

const uuid = z.string().uuid("Invalid UUID format");

const validDateSchema = z.union([
  z.date(),
  z
    .string()
    .trim()
    .refine((value) => !Number.isNaN(Date.parse(value)), "Invalid date format")
    .transform((value) => new Date(value)),
]);

const nullableDateSchema = z.preprocess(
  (value) => (value === "" ? null : value),
  z.union([z.null(), validDateSchema]),
);

const taskCursorSchema = z
  .object({
    id: uuid,
    createdAt: z
      .string()
      .refine((value) => !Number.isNaN(Date.parse(value)), "Invalid cursor"),
  })
  .strict();

export const parseTaskCursor = (cursor) => {
  if (!cursor) return null;

  const parsed = taskCursorSchema.parse(JSON.parse(cursor));
  return {
    id: parsed.id,
    createdAt: new Date(parsed.createdAt),
  };
};

// Route params
export const channelTaskParamsSchema = z.object({
  workspaceId: uuid,
  channelId: objectId,
});

export const taskParamsSchema = z.object({
  workspaceId: uuid,
  channelId: objectId,
  taskId: uuid,
});

export const taskAssigneeParamsSchema = z.object({
  workspaceId: uuid,
  channelId: objectId,
  taskId: uuid,
  userId: uuid,
});

export const subtaskParamsSchema = z.object({
  workspaceId: uuid,
  channelId: objectId,
  taskId: uuid,
  subtaskId: uuid,
});

export const commentParamsSchema = z.object({
  workspaceId: uuid,
  channelId: objectId,
  taskId: uuid,
  commentId: uuid,
});

// Task bodies
export const createTaskSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(1, "Task title is required")
      .max(200, "Task title cannot exceed 200 characters"),
    description: z
      .string()
      .trim()
      .max(10000, "Task description cannot exceed 10000 characters")
      .nullable()
      .optional(),
    status: z.enum(TASK_STATUSES).default("TODO"),
    priority: z.enum(TASK_PRIORITIES).default("MEDIUM"),
    deadline: nullableDateSchema.optional(),
  })
  .strict();

export const updateTaskSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(1, "Task title cannot be empty")
      .max(200, "Task title cannot exceed 200 characters")
      .optional(),
    description: z
      .string()
      .trim()
      .max(10000, "Task description cannot exceed 10000 characters")
      .nullable()
      .optional(),
    status: z.enum(TASK_STATUSES).optional(),
    priority: z.enum(TASK_PRIORITIES).optional(),
    deadline: nullableDateSchema.optional(),
    boardPosition: z
      .number()
      .int("boardPosition must be an integer")
      .min(0, "boardPosition must be a non-negative integer")
      .optional(),
  })
  .strict()
  .refine(
    (data) => Object.keys(data).length > 0,
    "At least one field must be provided for update",
  );

// Shared task filter fields
const baseTaskFilterFields = {
  priority: z.enum(TASK_PRIORITIES).optional(),
  assignedTo: uuid.optional(),
  createdBy: uuid.optional(),
  search: z.string().trim().min(1).max(200).optional(),
  deadlineFrom: validDateSchema.optional(),
  deadlineTo: validDateSchema.optional(),
};

const hasValidDeadlineRange = (query) =>
  !query.deadlineFrom ||
  !query.deadlineTo ||
  query.deadlineFrom <= query.deadlineTo;

const paginationQueryFields = {
  limit: z.coerce
    .number()
    .int()
    .min(1)
    .max(MAX_TASK_LIMIT)
    .default(DEFAULT_TASK_LIMIT),
  cursor: z
    .string()
    .optional()
    .refine((value) => {
      if (!value) return true;
      try {
        parseTaskCursor(value);
        return true;
      } catch {
        return false;
      }
    }, "Invalid cursor format"),
};

// Task listing query
export const listTasksQuerySchema = z
  .object({
    status: z.enum(TASK_STATUSES).optional(),
    ...baseTaskFilterFields,
    ...paginationQueryFields,
  })
  .refine(
    hasValidDeadlineRange,
    "deadlineFrom must be before or equal to deadlineTo",
  );

// Task board query
export const boardTasksQuerySchema = z
  .object(baseTaskFilterFields)
  .refine(
    hasValidDeadlineRange,
    "deadlineFrom must be before or equal to deadlineTo",
  );

// Subtask bodies
export const createSubtaskSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(1, "Subtask title is required")
      .max(200, "Subtask title cannot exceed 200 characters"),
    description: z
      .string()
      .trim()
      .max(5000, "Subtask description cannot exceed 5000 characters")
      .nullable()
      .optional(),
  })
  .strict();

export const updateSubtaskSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(1, "Subtask title cannot be empty")
      .max(200, "Subtask title cannot exceed 200 characters")
      .optional(),
    description: z
      .string()
      .trim()
      .max(5000, "Subtask description cannot exceed 5000 characters")
      .nullable()
      .optional(),
    completed: z.boolean().optional(),
  })
  .strict()
  .refine(
    (data) => Object.keys(data).length > 0,
    "At least one field must be provided for update",
  );

// Comment bodies & queries
export const createCommentSchema = z
  .object({
    content: z
      .string()
      .trim()
      .min(1, "Comment content is required")
      .max(5000, "Comment content cannot exceed 5000 characters"),
  })
  .strict();

export const updateCommentSchema = z
  .object({
    content: z
      .string()
      .trim()
      .min(1, "Comment content cannot be empty")
      .max(5000, "Comment content cannot exceed 5000 characters"),
  })
  .strict();

export const listCommentsQuerySchema = z.object(paginationQueryFields);

export const listActivityQuerySchema = z.object(paginationQueryFields);

// Task assignment body
export const addTaskAssigneeSchema = z
  .object({
    userId: uuid,
  })
  .strict();
