import express from "express";
import {
  checkChannelMembership,
  checkWorkspaceMembership,
  isWorkspaceOwnerOrManager,
  isManagerOrChannelAdmin,
  checkChannelNotArchived,
  checkChannelNotRemoved,
  checkGroupChannel,
} from "../chat.middleware.js";
import { validate } from "@middleware/validate.middleware.js";
import {
  createChannelController,
  getChannelController,
  getWorkspaceChannelsController,
  updateChannelController,
  deleteChannelController,
  archiveChannelController,
  unArchiveChannelController,
} from "./channel.controller.js";
import {
  createChannelSchema,
  updateChannelSchema,
} from "./channel.validation.js";

const router = express.Router({ mergeParams: true });

// ============= Channel Management Routes =============

/**
 * Create Channel
 * POST /workspaces/:workspaceId/channels
 */
router.post(
  "/",
  checkWorkspaceMembership,
  isWorkspaceOwnerOrManager,
  validate(createChannelSchema),
  createChannelController,
);

/**
 * Get All Workspace Channels
 * GET /workspaces/:workspaceId/channels
 */
router.get("/", checkWorkspaceMembership, getWorkspaceChannelsController);

/**
 * Get Channel Details
 * GET /workspaces/:workspaceId/channels/:channelId
 */
router.get(
  "/:channelId",
  checkWorkspaceMembership,
  checkChannelMembership,
  checkChannelNotRemoved,
  getChannelController,
);

/**
 * Update Channel
 * PATCH /workspaces/:workspaceId/channels/:channelId
 * Allowed: Workspace OWNER/MANAGER or Channel ADMIN/MANAGER
 */
router.patch(
  "/:channelId",
  checkWorkspaceMembership,
  checkChannelMembership,
  checkChannelNotRemoved,
  checkChannelNotArchived,
  checkGroupChannel,
  isManagerOrChannelAdmin,
  validate(updateChannelSchema),
  updateChannelController,
);

/**
 * Delete Channel (Soft Delete)
 * DELETE /workspaces/:workspaceId/channels/:channelId
 */
router.delete(
  "/:channelId",
  checkWorkspaceMembership,
  checkChannelMembership,
  checkChannelNotRemoved,
  checkGroupChannel,
  isWorkspaceOwnerOrManager,
  deleteChannelController,
);

/**
 * Archive Channel
 * PATCH /workspaces/:workspaceId/channels/:channelId/archive
 * Allowed: Workspace OWNER/MANAGER or Channel ADMIN/MANAGER
 */
router.patch(
  "/:channelId/archive",
  checkWorkspaceMembership,
  checkChannelMembership,
  checkChannelNotRemoved,
  checkChannelNotArchived,
  checkGroupChannel,
  isManagerOrChannelAdmin,
  archiveChannelController,
);

/**
 * Unarchive Channel
 * PATCH /workspaces/:workspaceId/channels/:channelId/unarchive
 * Allowed: Workspace OWNER/MANAGER or Channel ADMIN/MANAGER
 */
router.patch(
  "/:channelId/unarchive",
  checkWorkspaceMembership,
  checkChannelMembership,
  checkChannelNotRemoved,
  checkGroupChannel,
  isManagerOrChannelAdmin,
  unArchiveChannelController,
);

export default router;
