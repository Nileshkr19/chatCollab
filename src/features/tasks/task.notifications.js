import { prisma } from "@config/connectPostgres.js";
import logger from "@utils/logger.js";
import {
  NOTIFICATION_ENTITY_TYPES,
  NOTIFICATION_TYPES,
} from "@features/notification/notification.constants.js";
import { notifyUsers } from "@features/notification/notification.service.js";
import { safeNotify } from "@features/notification/notification.triggers.js";
import { emitToChannel } from "../../realtime/websocket.events.js";

export const safeEmitTaskChannelEvent = (channelId, event, payload) => {
  try {
    emitToChannel(channelId, event, payload);
  } catch (error) {
    logger.warn(`Failed to emit ${event} event: ${error.message}`);
  }
};

const getChannelLabel = (channel) =>
  channel?.name ? `#${channel.name}` : "channel";

const getStakeholderIds = (task, excludeActorId) => {
  const recipients = new Set();

  if (task?.createdBy && String(task.createdBy) !== String(excludeActorId)) {
    recipients.add(task.createdBy);
  }

  for (const assignment of task?.assignments || []) {
    if (
      assignment?.userId &&
      String(assignment.userId) !== String(excludeActorId)
    ) {
      recipients.add(assignment.userId);
    }
  }

  return [...recipients];
};

const describeTaskUpdate = (meta, task) => {
  const parts = [];

  if (meta.statusChanged) {
    parts.push(`status moved to ${task.status}`);
  }
  if (meta.priorityChanged) {
    parts.push(`priority set to ${task.priority}`);
  }
  if (meta.deadlineChanged) {
    parts.push(task.deadline ? "deadline updated" : "deadline cleared");
  }
  if (meta.changedTextFields?.length > 0) {
    parts.push(`updated ${meta.changedTextFields.join(" and ")}`);
  }

  if (!parts.length) {
    return "Task details were updated";
  }

  return parts.join(", ");
};

export const dispatchTaskAssignedNotification = async ({
  workspaceId,
  channel,
  channelId,
  taskId,
  taskTitle,
  assigneeUserId,
  actorId,
}) => {
  try {
    if (!assigneeUserId || String(assigneeUserId) === String(actorId)) {
      return;
    }

    await safeNotify({
      userId: assigneeUserId,
      workspaceId,
      actorId,
      type: NOTIFICATION_TYPES.TASK_ASSIGNED,
      title: `Assigned to task in ${getChannelLabel(channel)}`,
      content: taskTitle || "You were assigned to a task",
      entityType: NOTIFICATION_ENTITY_TYPES.TASK,
      entityId: taskId,
      metadata: {
        workspaceId,
        channelId,
        taskId,
      },
      sendEmail: true,
    });
  } catch (error) {
    logger.warn(
      `Failed to dispatch TASK_ASSIGNED notification for task ${taskId}: ${error.message}`,
    );
  }
};

export const dispatchTaskUpdatedNotifications = async ({
  workspaceId,
  channel,
  channelId,
  task,
  meta,
  actorId,
}) => {
  try {
    if (!task || !meta) {
      return;
    }

    const recipients = getStakeholderIds(task, actorId);
    if (!recipients.length) {
      return;
    }

    const becameCompleted =
      meta.statusChanged &&
      meta.previousStatus !== "DONE" &&
      task.status === "DONE";
    const hasSignificantChange =
      meta.statusChanged ||
      meta.priorityChanged ||
      meta.deadlineChanged ||
      (meta.changedTextFields?.length ?? 0) > 0;

    if (!becameCompleted && !hasSignificantChange) {
      return;
    }

    const channelLabel = getChannelLabel(channel);

    if (becameCompleted) {
      await notifyUsers(recipients, {
        workspaceId,
        actorId,
        type: NOTIFICATION_TYPES.TASK_COMPLETED,
        title: `Task completed in ${channelLabel}`,
        content: task.title,
        entityType: NOTIFICATION_ENTITY_TYPES.TASK,
        entityId: task.id,
        metadata: {
          workspaceId,
          channelId,
          taskId: task.id,
          status: task.status,
        },
        sendEmail: true,
      });
      return;
    }

    await notifyUsers(recipients, {
      workspaceId,
      actorId,
      type: NOTIFICATION_TYPES.TASK_UPDATED,
      title: `Task updated in ${channelLabel}: ${task.title}`,
      content: describeTaskUpdate(meta, task),
      entityType: NOTIFICATION_ENTITY_TYPES.TASK,
      entityId: task.id,
      metadata: {
        workspaceId,
        channelId,
        taskId: task.id,
      },
      sendEmail: true,
    });
  } catch (error) {
    logger.warn(
      `Failed to dispatch task update notifications for task ${task?.id}: ${error.message}`,
    );
  }
};

export const dispatchTaskCommentNotifications = async ({
  workspaceId,
  channel,
  channelId,
  taskId,
  comment,
  actorId,
}) => {
  try {
    const task = await prisma.task.findFirst({
      where: {
        id: taskId,
        workspaceId,
        channelId,
        deletedAt: null,
      },
      select: {
        id: true,
        title: true,
        createdBy: true,
        assignments: {
          select: {
            userId: true,
          },
        },
      },
    });

    if (!task) {
      return;
    }

    const recipients = getStakeholderIds(task, actorId);
    if (!recipients.length) {
      return;
    }

    const preview = String(comment?.content || "").trim().slice(0, 120);

    await notifyUsers(recipients, {
      workspaceId,
      actorId,
      type: NOTIFICATION_TYPES.TASK_UPDATED,
      title: `New comment on "${task.title}" in ${getChannelLabel(channel)}`,
      content: preview,
      entityType: NOTIFICATION_ENTITY_TYPES.TASK,
      entityId: taskId,
      metadata: {
        workspaceId,
        channelId,
        taskId,
        commentId: comment?.id ?? null,
      },
      sendEmail: true,
    });
  } catch (error) {
    logger.warn(
      `Failed to dispatch comment notifications for task ${taskId}: ${error.message}`,
    );
  }
};
