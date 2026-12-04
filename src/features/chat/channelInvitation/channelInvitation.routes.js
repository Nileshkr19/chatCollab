import express from "express";
import validate from "@middleware/validate.middleware.js";
import {
  createChannelInvitationController,
  acceptChannelInvitationController,
  rejectChannelInvitationController,
  revokeChannelInvitationController,
  getUserInvitationsController,
} from "./channelInvitation.controller.js";
import {
  createChannelInvitationBodySchema,
  createChannelInvitationParamsSchema,
  invitationParamsSchema,
  invitationQuerySchema,
} from "./channelInvitation.validation.js";
import {
  checkWorkspaceMembership,
  checkChannelMembership,
  checkChannelNotRemoved,
  checkChannelNotArchived,
  checkGroupChannel,
} from "../chat.middleware.js";
import { checkPermission } from "@common/permission/permission.middleware.js";

const router = express.Router({ mergeParams: true });

const invitationManagementAccess = [
  checkWorkspaceMembership,
  checkChannelMembership,
  checkChannelNotRemoved,
  checkChannelNotArchived,
  checkGroupChannel,
  checkPermission("channelMembers.invite"),
];

router.post(
  "/",
  ...invitationManagementAccess,
  validate({
    params: createChannelInvitationParamsSchema,
    body: createChannelInvitationBodySchema,
  }),
  createChannelInvitationController,
);

router.post(
  "/:invitationId/accept",
  validate({ params: invitationParamsSchema }),
  acceptChannelInvitationController,
);

router.post(
  "/:invitationId/reject",
  validate({ params: invitationParamsSchema }),
  rejectChannelInvitationController,
);

router.post(
  "/:invitationId/revoke",
  ...invitationManagementAccess,
  validate({ params: invitationParamsSchema }),
  revokeChannelInvitationController,
);

router.get(
  "/",
  validate({ query: invitationQuerySchema }),
  getUserInvitationsController,
);

export default router;
