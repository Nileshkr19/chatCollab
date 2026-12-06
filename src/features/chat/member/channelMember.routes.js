import express from "express";
import {
  checkChannelMembership,
  checkWorkspaceMembership,
  checkChannelNotArchived,
  checkChannelNotRemoved,
  checkGroupChannel,
} from "../chat.middleware.js";

import { checkPermission } from "@common/permission/permission.middleware.js";
import { validate } from "@middleware/validate.middleware.js";

import {
  addChannelMemberController,
  removeChannelMemberController,
  updateChannelMemberRoleController,
  transferChannelOwnershipController,
  leaveChannelController,
} from "./channelMember.controller.js";

import {
  addChannelMemberSchema,
  removeChannelMemberSchema,
  updateChannelMemberRoleSchema,
  transferChannelOwnershipSchema,
} from "./channelMember.validation.js";

const router = express.Router({ mergeParams: true });

const groupMemberAccess = [
  checkWorkspaceMembership,
  checkChannelMembership,
  checkChannelNotRemoved,
  checkChannelNotArchived,
  checkGroupChannel,
];

router.post(
  "/",
  ...groupMemberAccess,
  checkPermission("channelMembers.invite"),
  validate({ body: addChannelMemberSchema }),
  addChannelMemberController,
);

router.delete(
  "/",
  ...groupMemberAccess,
  checkPermission("channelMembers.canRemove"),
  validate({ body: removeChannelMemberSchema }),
  removeChannelMemberController,
);

router.patch(
  "/role",
  ...groupMemberAccess,
  checkPermission("channelMembers.manageRoles"),
  validate({ body: updateChannelMemberRoleSchema }),
  updateChannelMemberRoleController,
);

router.post(
  "/transfer-ownership",
  ...groupMemberAccess,
  checkPermission("channelMembers.manageRoles"),
  validate({ body: transferChannelOwnershipSchema }),
  transferChannelOwnershipController,
);

router.post(
  "/leave",
  checkWorkspaceMembership,
  checkChannelMembership,
  checkChannelNotRemoved,
  checkGroupChannel,
  leaveChannelController,
);

export default router;
