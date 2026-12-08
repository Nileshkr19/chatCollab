import { prisma } from "@config/connectPostgres.js";
import Channel from "@features/chat/channel/channel.models.js";
import ChannelMember from "@features/chat/member/channelMember.models.js";
import { PUBLIC_USER_SELECT } from "@features/user/user.constants.js";
import { getActiveWorkspaceMembership } from "@features/workspace/workspace-access.service.js";
import apiError from "@utils/apiError.js";
import {
  DEFAULT_TASK_LIMIT,
  MAX_TASK_LIMIT,
  TASK_DETAIL_INCLUDE,
  TASK_STATUSES,
} from "./task.constants.js";
import { parseTaskCursor } from "./task.validation.js";

// ============================================================
// INTERNAL HELPERS
// ============================================================

export const ensureGroupChannel = async (
  workspaceId,
  channelId,
  { requireNotArchived = false, channel = null } = {},
) => {
  const targetChannel =
    channel ||
    (await Channel.findOne({ _id: channelId, workspaceId })
      .select("_id workspaceId type isRemoved isArchived")
      .lean());

  if (
    !targetChannel ||
    targetChannel.isRemoved ||
    String(targetChannel.workspaceId) !== String(workspaceId)
  ) {
    throw new apiError(404, "Channel not found");
  }

  if (targetChannel.type !== "GROUP") {
    throw new apiError(400, "Tasks are only supported in group channels");
  }

  if (requireNotArchived && targetChannel.isArchived) {
    throw new apiError(410, "Channel is archived");
  }

  return targetChannel;
};

export const getScopedActiveTaskOrThrow = async (
  db,
  workspaceId,
  channelId,
  taskId,
  options = {},
) => {
  const task = await db.task.findFirst({
    where: {
      id: taskId,
      workspaceId,
      channelId,
      deletedAt: null,
    },
    ...options,
  });

  if (!task) {
    throw new apiError(404, "Task not found");
  }

  return task;
};

export const recordTaskActivity = (
  tx,
  { taskId, actorId, type, metadata = null },
) =>
  tx.taskActivity.create({
    data: {
      taskId,
      actorId,
      type,
      metadata,
    },
  });

export const formatTask = (task) => {
  if (!task) return null;

  const subtasks = Array.isArray(task.subtasks) ? task.subtasks : [];
  const totalSubtasks = task._count?.subtasks ?? subtasks.length;
  const completedSubtaskCount = subtasks.filter(
    (subtask) => subtask.completed,
  ).length;
  const completionPercentage =
    totalSubtasks === 0
      ? 0
      : Math.round((completedSubtaskCount / totalSubtasks) * 100);

  const { _count, ...rest } = task;

  return {
    ...rest,
    commentCount: _count?.comments ?? 0,
    subtaskCount: totalSubtasks,
    completedSubtaskCount,
    completionPercentage,
  };
};

const acquireChannelBoardLock = async (tx, workspaceId, channelId) => {
  if (typeof tx.$queryRaw === "function") {
    await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${`${workspaceId}:${channelId}`}))`;
  }
};

const listColumnTaskOrder = (tx, workspaceId, channelId, status) =>
  tx.task.findMany({
    where: {
      workspaceId,
      channelId,
      status,
      deletedAt: null,
    },
    orderBy: [{ boardPosition: "asc" }, { createdAt: "asc" }],
    select: {
      id: true,
      boardPosition: true,
    },
  });

const applyColumnOrder = async (tx, orderedTasks, skipTaskId = null) => {
  const updates = [];

  for (let index = 0; index < orderedTasks.length; index += 1) {
    const item = orderedTasks[index];
    if (skipTaskId && item.id === skipTaskId) {
      continue;
    }

    if (item.boardPosition !== index) {
      updates.push(
        tx.task.update({
          where: { id: item.id },
          data: { boardPosition: index },
        }),
      );
    }
  }

  if (updates.length > 0) {
    await Promise.all(updates);
  }
};

const getNextBoardPosition = async (tx, workspaceId, channelId, status) => {
  const aggregate = await tx.task.aggregate({
    where: {
      workspaceId,
      channelId,
      status,
      deletedAt: null,
    },
    _max: {
      boardPosition: true,
    },
  });

  return (aggregate._max.boardPosition ?? -1) + 1;
};

export const clampPageLimit = (limit) =>
  Math.min(Math.max(Number(limit) || DEFAULT_TASK_LIMIT, 1), MAX_TASK_LIMIT);

export const applyCreatedAtCursorWhere = (where, cursor) => {
  const parsedCursor = cursor ? parseTaskCursor(cursor) : null;
  if (!parsedCursor) {
    return where;
  }

  return {
    ...where,
    AND: [
      ...(Array.isArray(where.AND) ? where.AND : []),
      {
        OR: [
          { createdAt: { lt: parsedCursor.createdAt } },
          {
            createdAt: parsedCursor.createdAt,
            id: { lt: parsedCursor.id },
          },
        ],
      },
    ],
  };
};

export const buildCursorPageResult = (rows, limit) => {
  const hasMore = rows.length > limit;
  const items = rows.slice(0, limit);
  const lastItem = items[items.length - 1];
  const nextCursor =
    hasMore && lastItem
      ? JSON.stringify({
          id: lastItem.id,
          createdAt: lastItem.createdAt.toISOString(),
        })
      : null;

  return {
    items,
    pagination: {
      limit,
      hasMore,
      nextCursor,
    },
  };
};

const buildTaskListWhere = (workspaceId, channelId, filters = {}) => {
  const where = {
    workspaceId,
    channelId,
    deletedAt: null,
  };

  if (filters.status) {
    where.status = filters.status;
  }

  if (filters.priority) {
    where.priority = filters.priority;
  }

  if (filters.createdBy) {
    where.createdBy = filters.createdBy;
  }

  if (filters.assignedTo) {
    where.assignments = {
      some: {
        userId: filters.assignedTo,
      },
    };
  }

  if (filters.search) {
    where.OR = [
      { title: { contains: filters.search, mode: "insensitive" } },
      { description: { contains: filters.search, mode: "insensitive" } },
    ];
  }

  if (filters.deadlineFrom || filters.deadlineTo) {
    where.deadline = {
      ...(filters.deadlineFrom ? { gte: filters.deadlineFrom } : {}),
      ...(filters.deadlineTo ? { lte: filters.deadlineTo } : {}),
    };
  }

  return applyCreatedAtCursorWhere(where, filters.cursor);
};

const assertTaskUpdatePermissions = (
  existingTask,
  updates,
  userId,
  permissions,
  isWorkspaceOwner,
) => {
  if (isWorkspaceOwner) {
    return;
  }

  const taskPermissions = permissions?.tasks || {};
  const hasGeneralFieldUpdates = [
    "title",
    "description",
    "priority",
    "deadline",
  ].some((field) => field in updates);

  if (hasGeneralFieldUpdates) {
    const canUpdateAll = taskPermissions.updateAll === true;
    const canUpdateOwn =
      taskPermissions.updateOwn === true &&
      String(existingTask.createdBy) === String(userId);

    if (!canUpdateAll && !canUpdateOwn) {
      throw new apiError(
        403,
        "You do not have permission to update this task",
      );
    }
  }

  if ("status" in updates && taskPermissions.changeStatus !== true) {
    throw new apiError(
      403,
      "You do not have permission to change task status",
    );
  }

  if ("boardPosition" in updates && taskPermissions.changeStatus !== true) {
    throw new apiError(
      403,
      "You do not have permission to reorder tasks on the board",
    );
  }
};

// ============================================================
// PHASE 2 SERVICES: CRUD & CHANNEL LISTING
// ============================================================

export const getTaskOwnerIdService = async (workspaceId, channelId, taskId) => {
  const task = await getScopedActiveTaskOrThrow(
    prisma,
    workspaceId,
    channelId,
    taskId,
    { select: { createdBy: true } },
  );

  return task.createdBy;
};

export const createTaskService = async (
  workspaceId,
  channelId,
  userId,
  data,
  { channel = null } = {},
) => {
  await ensureGroupChannel(workspaceId, channelId, {
    requireNotArchived: true,
    channel,
  });

  const status = data.status ?? "TODO";
  const priority = data.priority ?? "MEDIUM";

  const createdTask = await prisma.$transaction(async (tx) => {
    await acquireChannelBoardLock(tx, workspaceId, channelId);

    const boardPosition = await getNextBoardPosition(
      tx,
      workspaceId,
      channelId,
      status,
    );

    const task = await tx.task.create({
      data: {
        workspaceId,
        channelId,
        title: data.title,
        description: data.description ?? null,
        status,
        priority,
        deadline: data.deadline ?? null,
        boardPosition,
        createdBy: userId,
        completedAt: status === "DONE" ? new Date() : null,
      },
      include: TASK_DETAIL_INCLUDE,
    });

    await recordTaskActivity(tx, {
      taskId: task.id,
      actorId: userId,
      type: "TASK_CREATED",
      metadata: {
        title: task.title,
        status: task.status,
        priority: task.priority,
      },
    });

    return task;
  });

  return formatTask(createdTask);
};

export const listTasksService = async (
  workspaceId,
  channelId,
  filters = {},
  { channel = null } = {},
) => {
  await ensureGroupChannel(workspaceId, channelId, { channel });

  const limit = clampPageLimit(filters.limit);
  const where = buildTaskListWhere(workspaceId, channelId, filters);

  const rows = await prisma.task.findMany({
    where,
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: limit + 1,
    include: TASK_DETAIL_INCLUDE,
  });

  const { items, pagination } = buildCursorPageResult(rows, limit);

  return {
    tasks: items.map(formatTask),
    pagination,
  };
};

export const getTaskBoardService = async (
  workspaceId,
  channelId,
  filters = {},
  { channel = null } = {},
) => {
  await ensureGroupChannel(workspaceId, channelId, { channel });

  const where = buildTaskListWhere(workspaceId, channelId, filters);
  const rows = await prisma.task.findMany({
    where,
    orderBy: [{ boardPosition: "asc" }, { createdAt: "asc" }],
    include: TASK_DETAIL_INCLUDE,
  });

  const columns = Object.fromEntries(TASK_STATUSES.map((status) => [status, []]));
  for (const row of rows) {
    const formatted = formatTask(row);
    if (columns[formatted.status]) {
      columns[formatted.status].push(formatted);
    }
  }

  return {
    columns,
    counts: {
      TODO: columns.TODO.length,
      IN_PROGRESS: columns.IN_PROGRESS.length,
      REVIEW: columns.REVIEW.length,
      DONE: columns.DONE.length,
      total: rows.length,
    },
  };
};

export const getTaskByIdService = async (
  workspaceId,
  channelId,
  taskId,
  { channel = null } = {},
) => {
  await ensureGroupChannel(workspaceId, channelId, { channel });

  const task = await getScopedActiveTaskOrThrow(
    prisma,
    workspaceId,
    channelId,
    taskId,
    { include: TASK_DETAIL_INCLUDE },
  );

  return formatTask(task);
};

export const updateTaskService = async (
  workspaceId,
  channelId,
  taskId,
  userId,
  updates,
  permissions = null,
  isWorkspaceOwner = false,
  { channel = null, includeMeta = false } = {},
) => {
  await ensureGroupChannel(workspaceId, channelId, {
    requireNotArchived: true,
    channel,
  });

  const hasBoardPosition =
    "boardPosition" in updates && updates.boardPosition !== undefined;
  const mayMutateBoard =
    ("status" in updates && updates.status !== undefined) || hasBoardPosition;

  const result = await prisma.$transaction(async (tx) => {
    if (mayMutateBoard) {
      await acquireChannelBoardLock(tx, workspaceId, channelId);
    }

    const existingTask = await getScopedActiveTaskOrThrow(
      tx,
      workspaceId,
      channelId,
      taskId,
    );

    assertTaskUpdatePermissions(
      existingTask,
      updates,
      userId,
      permissions,
      isWorkspaceOwner,
    );

    const data = {};
    const changedTextFields = [];

    if ("title" in updates && updates.title !== existingTask.title) {
      data.title = updates.title;
      changedTextFields.push("title");
    }

    if (
      "description" in updates &&
      updates.description !== existingTask.description
    ) {
      data.description = updates.description;
      changedTextFields.push("description");
    }

    const priorityChanged =
      "priority" in updates && updates.priority !== existingTask.priority;
    if (priorityChanged) {
      data.priority = updates.priority;
    }

    const existingDeadlineMs = existingTask.deadline
      ? new Date(existingTask.deadline).getTime()
      : null;
    const incomingDeadline =
      updates.deadline == null ? null : new Date(updates.deadline);
    const incomingDeadlineMs = incomingDeadline
      ? incomingDeadline.getTime()
      : null;
    const deadlineChanged =
      "deadline" in updates && incomingDeadlineMs !== existingDeadlineMs;
    if (deadlineChanged) {
      data.deadline = incomingDeadline;
    }

    const targetStatus =
      "status" in updates && updates.status !== undefined
        ? updates.status
        : existingTask.status;
    const statusChanged = targetStatus !== existingTask.status;
    let boardMoveInfo = null;

    if (statusChanged) {
      const [sourceTasks, targetTasks] = await Promise.all([
        listColumnTaskOrder(tx, workspaceId, channelId, existingTask.status),
        listColumnTaskOrder(tx, workspaceId, channelId, targetStatus),
      ]);

      const sourceIndex = sourceTasks.findIndex((item) => item.id === taskId);
      const remainingSource = sourceTasks.filter((item) => item.id !== taskId);
      await applyColumnOrder(tx, remainingSource);

      const targetPosition = hasBoardPosition
        ? updates.boardPosition
        : targetTasks.length;

      if (targetPosition > targetTasks.length) {
        throw new apiError(400, "Invalid boardPosition for target column");
      }

      const nextTarget = [...targetTasks];
      nextTarget.splice(targetPosition, 0, {
        id: taskId,
        boardPosition: -1,
      });
      await applyColumnOrder(tx, nextTarget, taskId);

      data.status = targetStatus;
      data.boardPosition = targetPosition;

      if (targetStatus === "DONE") {
        data.completedAt = new Date();
      } else if (existingTask.status === "DONE") {
        data.completedAt = null;
      }

      if (hasBoardPosition) {
        boardMoveInfo = {
          fromStatus: existingTask.status,
          toStatus: targetStatus,
          fromPosition: sourceIndex,
          toPosition: targetPosition,
        };
      }
    } else if (hasBoardPosition) {
      const columnTasks = await listColumnTaskOrder(
        tx,
        workspaceId,
        channelId,
        existingTask.status,
      );

      if (updates.boardPosition >= columnTasks.length) {
        throw new apiError(400, "Invalid boardPosition for target column");
      }

      const currentIndex = columnTasks.findIndex((item) => item.id === taskId);
      const reordered = columnTasks.filter((item) => item.id !== taskId);
      reordered.splice(updates.boardPosition, 0, {
        id: taskId,
        boardPosition: existingTask.boardPosition,
      });

      const orderChanged = reordered.some(
        (item, index) =>
          item.id !== columnTasks[index]?.id || item.boardPosition !== index,
      );

      if (orderChanged) {
        await applyColumnOrder(tx, reordered, taskId);
        if (existingTask.boardPosition !== updates.boardPosition) {
          data.boardPosition = updates.boardPosition;
        }
      }

      if (currentIndex !== updates.boardPosition) {
        boardMoveInfo = {
          fromStatus: existingTask.status,
          toStatus: existingTask.status,
          fromPosition: currentIndex,
          toPosition: updates.boardPosition,
        };
      }
    }

    if (Object.keys(data).length === 0) {
      const unchangedTask = await getScopedActiveTaskOrThrow(
        tx,
        workspaceId,
        channelId,
        taskId,
        { include: TASK_DETAIL_INCLUDE },
      );

      return {
        task: unchangedTask,
        meta: {
          changed: false,
          statusChanged: false,
          previousStatus: existingTask.status,
          priorityChanged: false,
          deadlineChanged: false,
          changedTextFields: [],
          boardMoveInfo: null,
        },
      };
    }

    const savedTask = await tx.task.update({
      where: { id: taskId },
      data,
      include: TASK_DETAIL_INCLUDE,
    });

    const activityJobs = [];

    if (statusChanged) {
      activityJobs.push(
        recordTaskActivity(tx, {
          taskId,
          actorId: userId,
          type: "TASK_STATUS_CHANGED",
          metadata: {
            from: existingTask.status,
            to: savedTask.status,
          },
        }),
      );
    }

    if (boardMoveInfo) {
      activityJobs.push(
        recordTaskActivity(tx, {
          taskId,
          actorId: userId,
          type: "TASK_BOARD_MOVED",
          metadata: boardMoveInfo,
        }),
      );
    }

    if (priorityChanged) {
      activityJobs.push(
        recordTaskActivity(tx, {
          taskId,
          actorId: userId,
          type: "TASK_PRIORITY_CHANGED",
          metadata: {
            from: existingTask.priority,
            to: savedTask.priority,
          },
        }),
      );
    }

    if (deadlineChanged) {
      activityJobs.push(
        recordTaskActivity(tx, {
          taskId,
          actorId: userId,
          type: "TASK_DEADLINE_CHANGED",
          metadata: {
            from: existingTask.deadline?.toISOString() ?? null,
            to: savedTask.deadline?.toISOString() ?? null,
          },
        }),
      );
    }

    if (changedTextFields.length > 0) {
      activityJobs.push(
        recordTaskActivity(tx, {
          taskId,
          actorId: userId,
          type: "TASK_UPDATED",
          metadata: {
            fields: changedTextFields,
          },
        }),
      );
    }

    await Promise.all(activityJobs);

    return {
      task: savedTask,
      meta: {
        changed: true,
        statusChanged,
        previousStatus: existingTask.status,
        priorityChanged,
        deadlineChanged,
        changedTextFields,
        boardMoveInfo,
      },
    };
  });

  const formattedTask = formatTask(result.task);
  return includeMeta ? { task: formattedTask, meta: result.meta } : formattedTask;
};

export const deleteTaskService = async (
  workspaceId,
  channelId,
  taskId,
  userId,
  { channel = null } = {},
) => {
  await ensureGroupChannel(workspaceId, channelId, {
    requireNotArchived: true,
    channel,
  });

  return prisma.$transaction(async (tx) => {
    await acquireChannelBoardLock(tx, workspaceId, channelId);

    const existingTask = await getScopedActiveTaskOrThrow(
      tx,
      workspaceId,
      channelId,
      taskId,
    );

    const deletedAt = new Date();

    await tx.task.update({
      where: { id: taskId },
      data: {
        deletedAt,
        deletedBy: userId,
      },
    });

    const remainingColumnTasks = await listColumnTaskOrder(
      tx,
      workspaceId,
      channelId,
      existingTask.status,
    );
    await applyColumnOrder(tx, remainingColumnTasks);

    await recordTaskActivity(tx, {
      taskId,
      actorId: userId,
      type: "TASK_DELETED",
      metadata: {
        title: existingTask.title,
      },
    });

    return {
      id: existingTask.id,
      workspaceId,
      channelId,
      deletedAt,
      deletedBy: userId,
    };
  });
};

// ============================================================
// PHASE 3 SERVICES: ASSIGNMENTS
// ============================================================

const assertEligibleChannelAssignee = async (
  workspaceId,
  channelId,
  assigneeUserId,
) => {
  const [targetUser, workspaceMember, channelMember] = await Promise.all([
    prisma.user.findFirst({
      where: {
        id: assigneeUserId,
        deleted_at: null,
        status: "ACTIVE",
      },
      select: PUBLIC_USER_SELECT,
    }),
    getActiveWorkspaceMembership(workspaceId, assigneeUserId),
    ChannelMember.findOne({
      channelId,
      userId: assigneeUserId,
      isRemoved: false,
    })
      .select("_id userId role")
      .lean(),
  ]);

  if (!targetUser) {
    throw new apiError(404, "Assignee user not found");
  }

  if (!workspaceMember) {
    throw new apiError(
      400,
      "Assignee must be an active member of this workspace",
    );
  }

  if (!channelMember) {
    throw new apiError(
      400,
      "Assignee must be an active member of this channel",
    );
  }

  return targetUser;
};

export const addTaskAssigneeService = async (
  workspaceId,
  channelId,
  taskId,
  assigneeUserId,
  actorId,
  { channel = null, includeMeta = false } = {},
) => {
  await ensureGroupChannel(workspaceId, channelId, {
    requireNotArchived: true,
    channel,
  });

  const targetUser = await assertEligibleChannelAssignee(
    workspaceId,
    channelId,
    assigneeUserId,
  );

  try {
    const result = await prisma.$transaction(async (tx) => {
      const task = await getScopedActiveTaskOrThrow(
        tx,
        workspaceId,
        channelId,
        taskId,
        { select: { id: true, title: true } },
      );

      const existingAssignment = await tx.taskAssignment.findUnique({
        where: {
          taskId_userId: {
            taskId,
            userId: assigneeUserId,
          },
        },
      });

      if (existingAssignment) {
        throw new apiError(409, "User is already assigned to this task");
      }

      const assignment = await tx.taskAssignment.create({
        data: {
          taskId,
          userId: assigneeUserId,
          assignedBy: actorId,
        },
        include: {
          user: {
            select: PUBLIC_USER_SELECT,
          },
        },
      });

      await recordTaskActivity(tx, {
        taskId,
        actorId,
        type: "TASK_ASSIGNEE_ADDED",
        metadata: {
          assigneeId: assigneeUserId,
          assigneeUsername: targetUser.username,
        },
      });

      return {
        assignment,
        taskTitle: task.title,
      };
    });

    return includeMeta ? result : result.assignment;
  } catch (error) {
    if (error?.code === "P2002") {
      throw new apiError(409, "User is already assigned to this task");
    }

    throw error;
  }
};

export const removeTaskAssigneeService = async (
  workspaceId,
  channelId,
  taskId,
  assigneeUserId,
  actorId,
  { channel = null } = {},
) => {
  await ensureGroupChannel(workspaceId, channelId, {
    requireNotArchived: true,
    channel,
  });

  return prisma.$transaction(async (tx) => {
    await getScopedActiveTaskOrThrow(tx, workspaceId, channelId, taskId);

    const existingAssignment = await tx.taskAssignment.findUnique({
      where: {
        taskId_userId: {
          taskId,
          userId: assigneeUserId,
        },
      },
      include: {
        user: {
          select: PUBLIC_USER_SELECT,
        },
      },
    });

    if (!existingAssignment) {
      throw new apiError(404, "Assignee not found on this task");
    }

    await tx.taskAssignment.delete({
      where: {
        taskId_userId: {
          taskId,
          userId: assigneeUserId,
        },
      },
    });

    await recordTaskActivity(tx, {
      taskId,
      actorId,
      type: "TASK_ASSIGNEE_REMOVED",
      metadata: {
        assigneeId: assigneeUserId,
        assigneeUsername: existingAssignment.user?.username ?? null,
      },
    });

    return {
      taskId,
      userId: assigneeUserId,
      removedBy: actorId,
      removedAt: new Date(),
    };
  });
};
