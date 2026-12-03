import express from "express";
import {
  checkChannelMembership,
  checkWorkspaceMembership,
  checkChannelNotArchived,
  checkChannelNotRemoved,
} from "../chat.middleware.js";

import { authorizeWorkspacePermission } from "@common/permission/workspace-permission.middleware.js";
import { validate } from "@middleware/validate.middleware.js";

import {
  createChannelController,
  getChannelController,
  getWorkspaceChannelsController,
  updateChannelController,
  deleteChannelController,
  archiveChannelController,
  unArchiveChannelController,
} from "@features/chat/channel/channel.controller.js";

import {
  createChannelSchema,
  updateChannelSchema,
} from "@features/chat/channel/channel.validation.js";

const router = express.Router({ mergeParams: true });

router.post(
  "/",
  checkWorkspaceMembership,
  authorizeWorkspacePermission("channels.create"),
  validate(createChannelSchema),
  createChannelController,
);

router.get("/", checkWorkspaceMembership, getWorkspaceChannelsController);

router.get(
  "/:channelId",
  checkWorkspaceMembership,
  checkChannelMembership,
  checkChannelNotRemoved,
  getChannelController,
);

router.patch(
  "/:channelId",
  checkWorkspaceMembership,
  checkChannelMembership,
  checkChannelNotRemoved,
  checkChannelNotArchived,
  authorizeWorkspacePermission("channels.edit"),
  validate(updateChannelSchema),
  updateChannelController,
);

router.delete(
  "/:channelId",
  checkWorkspaceMembership,
  checkChannelMembership,
  checkChannelNotRemoved,
  authorizeWorkspacePermission("channels.delete"),
  deleteChannelController,
);

router.patch(
  "/:channelId/archive",
  checkWorkspaceMembership,
  checkChannelMembership,
  checkChannelNotRemoved,
  checkChannelNotArchived,
  authorizeWorkspacePermission("channels.archive"),
  archiveChannelController,
);

router.patch(
  "/:channelId/unarchive",
  checkWorkspaceMembership,
  checkChannelMembership,
  checkChannelNotRemoved,
  authorizeWorkspacePermission("channels.archive"),
  unArchiveChannelController,
);

export default router;
