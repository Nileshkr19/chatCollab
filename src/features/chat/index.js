import express from "express";
import { protect } from "../auth/auth.middleware.js";
import { getChatRateLimiter } from "../../middleware/rateLimitter.middleware.js";
import channelRoutes from "./channel/channel.routes.js";
import memberRoutes from "./member/channelMember.routes.js";
import messageRoutes from "./message/message.routes.js";
import channelInvitationRoutes from "./channelInvitation/channelInvitation.routes.js";
import messageAttachmentRoutes from "./messageAttachment/messageAttachment.routes.js";
import reactionRoutes from "./reaction/reaction.routes.js";
import readReceiptRoutes from "./readReceipts/readReceipts.routes.js";
import userPresenceRoutes from "./userPresence/userPresence.routes.js";
import directMessageRoutes from "./directMessage/directMessage.routes.js";
import taskRoutes from "@features/tasks/task.routes.js";
import permissionRoutes from "@common/permission/permission.routes.js";

const router = express.Router({ mergeParams: true });

const chatRateLimiterMiddleware = (req, res, next) =>
  getChatRateLimiter()(req, res, next);

// ============= Apply Rate Limiting to All Chat Routes =============
// All chat routes are subject to rate limiting
router.use(chatRateLimiterMiddleware);

// ============= Apply Auth to All Chat Routes =============
// All chat routes require authentication
router.use(protect);

// ============= Chat Routes =============

/**
 * Channel Routes
 * Base: /workspaces/:workspaceId/channels
 */
router.use("/channels", channelRoutes);

/**
 * Member Routes
 * Base: /workspaces/:workspaceId/channels/:channelId/members
 */
router.use("/channels/:channelId/members", memberRoutes);

/**
 * Message Routes
 * Base: /workspaces/:workspaceId/channels/:channelId/messages
 */
router.use("/channels/:channelId/messages", messageRoutes);

/**
 * Channel Invitation Routes
 * Base: /workspaces/:workspaceId/channels/:channelId/invitations
 */
router.use("/channels/:channelId/invitations", channelInvitationRoutes);

/**
 * Message Attachment Routes
 * Base: /workspaces/:workspaceId/channels/:channelId/attachments
 */
router.use("/channels/:channelId/attachments", messageAttachmentRoutes);

/**
 * Direct Message Routes
 * Base: /workspaces/:workspaceId/dms
 */
router.use("/dms", directMessageRoutes);

/**
 * Reaction Routes
 * Base: /workspaces/:workspaceId/channels/:channelId/messages/:messageId/reactions
 */
router.use(
  "/channels/:channelId/messages/:messageId/reactions",
  reactionRoutes,
);

/**
 * Read Receipt Routes
 * Base: /workspaces/:workspaceId/chat/channels/:channelId/read-receipts
 */
router.use("/channels/:channelId/read-receipts", readReceiptRoutes);

/**
 * Task Routes
 * Base: /workspaces/:workspaceId/chat/channels/:channelId/tasks
 */
router.use("/channels/:channelId/tasks", taskRoutes);

/**
 * User Presence Routes
 * Base: /workspaces/:workspaceId/chat
 */
router.use("/", userPresenceRoutes);

/**
 * Channel Permission Routes
 * Base: /workspaces/:workspaceId/chat/permissions
 */
router.use("/permissions", permissionRoutes);

export default router;
