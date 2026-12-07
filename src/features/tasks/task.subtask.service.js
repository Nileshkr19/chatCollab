import { prisma } from "@config/connectPostgres.js";
import apiError from "@utils/apiError.js";
import {
  ensureGroupChannel,
  getScopedActiveTaskOrThrow,
  recordTaskActivity,
} from "./task.service.js";

const assertSubtaskUpdatePermissions = (
  parentTask,
  updates,
  userId,
  permissions,
  isWorkspaceOwner,
) => {
  if (isWorkspaceOwner) {
    return;
  }

  const taskPermissions = permissions?.tasks || {};
  const hasTextUpdates = "title" in updates || "description" in updates;

  if (hasTextUpdates) {
    const canUpdateAll = taskPermissions.updateAll === true;
    const canUpdateOwn =
      taskPermissions.updateOwn === true &&
      String(parentTask.createdBy) === String(userId);

    if (!canUpdateAll && !canUpdateOwn) {
      throw new apiError(
        403,
        "You do not have permission to update this subtask",
      );
    }
  }

  if ("completed" in updates && taskPermissions.changeStatus !== true) {
    throw new apiError(
      403,
      "You do not have permission to change subtask completion",
    );
  }
};

export const createSubtaskService = async (
  workspaceId,
  channelId,
  taskId,
  userId,
  data,
  { channel = null } = {},
) => {
  await ensureGroupChannel(workspaceId, channelId, {
    requireNotArchived: true,
    channel,
  });

  return prisma.$transaction(async (tx) => {
    await getScopedActiveTaskOrThrow(tx, workspaceId, channelId, taskId);

    const subtask = await tx.subtask.create({
      data: {
        taskId,
        title: data.title,
        description: data.description ?? null,
      },
    });

    await recordTaskActivity(tx, {
      taskId,
      actorId: userId,
      type: "SUBTASK_CREATED",
      metadata: {
        subtaskId: subtask.id,
        title: subtask.title,
      },
    });

    return subtask;
  });
};

export const updateSubtaskService = async (
  workspaceId,
  channelId,
  taskId,
  subtaskId,
  userId,
  updates,
  permissions = null,
  isWorkspaceOwner = false,
  { channel = null } = {},
) => {
  await ensureGroupChannel(workspaceId, channelId, {
    requireNotArchived: true,
    channel,
  });

  return prisma.$transaction(async (tx) => {
    const parentTask = await getScopedActiveTaskOrThrow(
      tx,
      workspaceId,
      channelId,
      taskId,
    );

    assertSubtaskUpdatePermissions(
      parentTask,
      updates,
      userId,
      permissions,
      isWorkspaceOwner,
    );

    const existingSubtask = await tx.subtask.findFirst({
      where: {
        id: subtaskId,
        taskId,
      },
    });

    if (!existingSubtask) {
      throw new apiError(404, "Subtask not found");
    }

    const data = {};
    const changedTextFields = [];

    if ("title" in updates && updates.title !== existingSubtask.title) {
      data.title = updates.title;
      changedTextFields.push("title");
    }

    if (
      "description" in updates &&
      updates.description !== existingSubtask.description
    ) {
      data.description = updates.description;
      changedTextFields.push("description");
    }

    const completedChanged =
      "completed" in updates &&
      updates.completed !== existingSubtask.completed;
    if (completedChanged) {
      data.completed = updates.completed;
      data.completedAt = updates.completed ? new Date() : null;
    }

    if (Object.keys(data).length === 0) {
      return existingSubtask;
    }

    const savedSubtask = await tx.subtask.update({
      where: { id: subtaskId },
      data,
    });

    const activityJobs = [];

    if (changedTextFields.length > 0) {
      activityJobs.push(
        recordTaskActivity(tx, {
          taskId,
          actorId: userId,
          type: "SUBTASK_UPDATED",
          metadata: {
            subtaskId,
            fields: changedTextFields,
          },
        }),
      );
    }

    if (completedChanged) {
      activityJobs.push(
        recordTaskActivity(tx, {
          taskId,
          actorId: userId,
          type: savedSubtask.completed
            ? "SUBTASK_COMPLETED"
            : "SUBTASK_REOPENED",
          metadata: {
            subtaskId,
            title: savedSubtask.title,
          },
        }),
      );
    }

    await Promise.all(activityJobs);

    return savedSubtask;
  });
};

export const deleteSubtaskService = async (
  workspaceId,
  channelId,
  taskId,
  subtaskId,
  userId,
  { channel = null } = {},
) => {
  await ensureGroupChannel(workspaceId, channelId, {
    requireNotArchived: true,
    channel,
  });

  return prisma.$transaction(async (tx) => {
    await getScopedActiveTaskOrThrow(tx, workspaceId, channelId, taskId);

    const existingSubtask = await tx.subtask.findFirst({
      where: {
        id: subtaskId,
        taskId,
      },
    });

    if (!existingSubtask) {
      throw new apiError(404, "Subtask not found");
    }

    await tx.subtask.delete({
      where: { id: subtaskId },
    });

    await recordTaskActivity(tx, {
      taskId,
      actorId: userId,
      type: "SUBTASK_DELETED",
      metadata: {
        subtaskId,
        title: existingSubtask.title,
      },
    });

    return {
      id: subtaskId,
      taskId,
      deletedAt: new Date(),
    };
  });
};
