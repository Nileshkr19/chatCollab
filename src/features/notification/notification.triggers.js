import { prisma } from "@config/connectPostgres.js";
import logger from "@utils/logger.js";
import ChannelMember from "@features/chat/member/channelMember.models.js";
import Message from "@features/chat/message/message.models.js";
import {
  NOTIFICATION_ENTITY_TYPES,
  NOTIFICATION_TYPES,
} from "./notification.constants.js";
import { notifyUser, notifyUsers } from "./notification.service.js";

const MENTION_REGEX = /(?:^|\s)@([a-zA-Z0-9_.-]{2,50})\b/g;

const extractMentionedUsernames = (content = "") => {
  if (!content || typeof content !== "string") {
    return [];
  }

  const usernames = new Set();
  for (const match of content.matchAll(MENTION_REGEX)) {
    if (match[1]) {
      usernames.add(match[1]);
    }
  }

  return [...usernames];
};

const truncatePreview = (content = "", maxLength = 120) => {
  const trimmed = String(content).trim();
  if (trimmed.length <= maxLength) {
    return trimmed;
  }

  return `${trimmed.slice(0, maxLength - 1)}…`;
};

export const safeNotify = async (payload) => {
  try {
    return await notifyUser(payload);
  } catch (error) {
    logger.warn(`Notification dispatch failed: ${error.message}`);
    return null;
  }
};

export const dispatchMessageNotifications = async ({
  workspaceId,
  channel,
  message,
  senderId,
}) => {
  try {
    if (!channel || !message || !senderId) {
      return;
    }

    const channelId = channel._id.toString();
    const preview =
      truncatePreview(message.content) || `Sent a ${message.type} message`;

    // Direct messages use ReadReceipt.unreadCount and message:created instead
    // of creating notification bell items or sending emails.
    if (channel.type === "DM") {
      return;
    }

    const notifiedUserIds = new Set();

    // Notify parent message author on thread replies.
    if (message.parentId) {
      const parentMessage = await Message.findById(message.parentId)
        .select("senderId")
        .lean();

      if (parentMessage?.senderId && parentMessage.senderId !== senderId) {
        notifiedUserIds.add(parentMessage.senderId);
        await safeNotify({
          userId: parentMessage.senderId,
          workspaceId,
          actorId: senderId,
          type: NOTIFICATION_TYPES.MESSAGE_REPLY,
          title: `New reply in #${channel.name}`,
          content: preview,
          entityType: NOTIFICATION_ENTITY_TYPES.MESSAGE,
          entityId: message._id.toString(),
          metadata: {
            channelId,
            parentId: message.parentId.toString(),
            messageId: message._id.toString(),
          },
        });
      }
    }

    // Notify @mentioned active workspace members (who can access the channel).
    const mentionedUsernames = extractMentionedUsernames(message.content);
    if (!mentionedUsernames.length) {
      return;
    }

    const mentionedMembers = await prisma.workspaceMember.findMany({
      where: {
        workspace_id: workspaceId,
        is_active: true,
        user: {
          username: { in: mentionedUsernames },
          deleted_at: null,
        },
      },
      select: { user_id: true },
    });

    const candidateIds = mentionedMembers
      .map((member) => member.user_id)
      .filter((id) => id !== senderId && !notifiedUserIds.has(id));

    if (!candidateIds.length) {
      return;
    }

    let eligibleIds = candidateIds;
    if (channel.isPrivate) {
      const channelMembers = await ChannelMember.find({
        channelId,
        userId: { $in: candidateIds },
        isRemoved: false,
      })
        .select("userId")
        .lean();
      eligibleIds = channelMembers.map((member) => member.userId);
    }

    await notifyUsers(eligibleIds, {
      workspaceId,
      actorId: senderId,
      type: NOTIFICATION_TYPES.MESSAGE_MENTIONED,
      title: `You were mentioned in #${channel.name}`,
      content: preview,
      entityType: NOTIFICATION_ENTITY_TYPES.MESSAGE,
      entityId: message._id.toString(),
      metadata: {
        channelId,
        messageId: message._id.toString(),
      },
      sendEmail: false,
    });
  } catch (error) {
    logger.warn(
      `Failed to dispatch message notifications for channel ${channel?._id}: ${error.message}`,
    );
  }
};
