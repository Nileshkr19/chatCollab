import { prisma } from "@config/connectPostgres.js";
import { PUBLIC_USER_SELECT } from "@features/user/user.constants.js";
import apiError from "@utils/apiError.js";
import {
  applyCreatedAtCursorWhere,
  buildCursorPageResult,
  clampPageLimit,
  ensureGroupChannel,
  getScopedActiveTaskOrThrow,
  recordTaskActivity,
} from "./task.service.js";

const COMMENT_INCLUDE = {
  user: {
    select: PUBLIC_USER_SELECT,
  },
};

export const getTaskCommentOwnerIdService = async (
  workspaceId,
  channelId,
  taskId,
  commentId,
) => {
  await getScopedActiveTaskOrThrow(prisma, workspaceId, channelId, taskId, {
    select: { id: true },
  });

  const comment = await prisma.taskComment.findFirst({
    where: {
      id: commentId,
      taskId,
      deletedAt: null,
    },
    select: {
      userId: true,
    },
  });

  if (!comment) {
    throw new apiError(404, "Comment not found");
  }

  return comment.userId;
};

export const listTaskCommentsService = async (
  workspaceId,
  channelId,
  taskId,
  filters = {},
  { channel = null } = {},
) => {
  await ensureGroupChannel(workspaceId, channelId, { channel });
  await getScopedActiveTaskOrThrow(prisma, workspaceId, channelId, taskId, {
    select: { id: true },
  });

  const limit = clampPageLimit(filters.limit);
  const where = applyCreatedAtCursorWhere(
    { taskId, deletedAt: null },
    filters.cursor,
  );

  const rows = await prisma.taskComment.findMany({
    where,
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: limit + 1,
    include: COMMENT_INCLUDE,
  });

  const { items, pagination } = buildCursorPageResult(rows, limit);

  return {
    comments: items,
    pagination,
  };
};

export const createTaskCommentService = async (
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

    const comment = await tx.taskComment.create({
      data: {
        taskId,
        userId,
        content: data.content,
      },
      include: COMMENT_INCLUDE,
    });

    await recordTaskActivity(tx, {
      taskId,
      actorId: userId,
      type: "COMMENT_CREATED",
      metadata: {
        commentId: comment.id,
      },
    });

    return comment;
  });
};

export const updateTaskCommentService = async (
  workspaceId,
  channelId,
  taskId,
  commentId,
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

    const existingComment = await tx.taskComment.findFirst({
      where: {
        id: commentId,
        taskId,
        deletedAt: null,
      },
      include: COMMENT_INCLUDE,
    });

    if (!existingComment) {
      throw new apiError(404, "Comment not found");
    }

    if (String(existingComment.userId) !== String(userId)) {
      throw new apiError(403, "You can only edit your own comments");
    }

    if (data.content === existingComment.content) {
      return existingComment;
    }

    const updatedComment = await tx.taskComment.update({
      where: { id: commentId },
      data: {
        content: data.content,
      },
      include: COMMENT_INCLUDE,
    });

    await recordTaskActivity(tx, {
      taskId,
      actorId: userId,
      type: "COMMENT_UPDATED",
      metadata: {
        commentId,
      },
    });

    return updatedComment;
  });
};

export const deleteTaskCommentService = async (
  workspaceId,
  channelId,
  taskId,
  commentId,
  userId,
  { channel = null } = {},
) => {
  await ensureGroupChannel(workspaceId, channelId, {
    requireNotArchived: true,
    channel,
  });

  return prisma.$transaction(async (tx) => {
    await getScopedActiveTaskOrThrow(tx, workspaceId, channelId, taskId);

    const existingComment = await tx.taskComment.findFirst({
      where: {
        id: commentId,
        taskId,
        deletedAt: null,
      },
    });

    if (!existingComment) {
      throw new apiError(404, "Comment not found");
    }

    const deletedAt = new Date();

    await tx.taskComment.update({
      where: { id: commentId },
      data: {
        deletedAt,
      },
    });

    await recordTaskActivity(tx, {
      taskId,
      actorId: userId,
      type: "COMMENT_DELETED",
      metadata: {
        commentId,
      },
    });

    return {
      id: commentId,
      taskId,
      deletedAt,
      deletedBy: userId,
    };
  });
};

export const listTaskActivityService = async (
  workspaceId,
  channelId,
  taskId,
  filters = {},
  { channel = null } = {},
) => {
  await ensureGroupChannel(workspaceId, channelId, { channel });
  await getScopedActiveTaskOrThrow(prisma, workspaceId, channelId, taskId, {
    select: { id: true },
  });

  const limit = clampPageLimit(filters.limit);
  const where = applyCreatedAtCursorWhere({ taskId }, filters.cursor);

  const rows = await prisma.taskActivity.findMany({
    where,
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: limit + 1,
    include: {
      actor: {
        select: PUBLIC_USER_SELECT,
      },
    },
  });

  const { items, pagination } = buildCursorPageResult(rows, limit);

  return {
    activities: items,
    pagination,
  };
};
