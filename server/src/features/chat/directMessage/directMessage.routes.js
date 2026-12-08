import express from "express";

import { validate } from "@middleware/validate.middleware.js";

import {
  checkWorkspaceMembership,
  checkChannelMembership,
  checkChannelNotRemoved,
} from "../chat.middleware.js";

import {
  createDirectMessageController,
  getDirectMessagesController,
  getDirectMessageByIdController,
} from "./directMessage.controller.js";

import {
  createDirectMessageSchema,
  directMessageWorkspaceParamsSchema,
  directMessageChannelParamsSchema,
  getDirectMessagesQuerySchema,
} from "./directMessage.validation.js";

const router = express.Router({ mergeParams: true });

router.use(validate({ params: directMessageWorkspaceParamsSchema }));
router.use(checkWorkspaceMembership);

router.post(
  "/",
  validate({ body: createDirectMessageSchema }),
  createDirectMessageController,
);

router.get(
  "/",
  validate({ query: getDirectMessagesQuerySchema }),
  getDirectMessagesController,
);

router.get(
  "/:channelId",
  validate({ params: directMessageChannelParamsSchema }),
  checkChannelMembership,
  checkChannelNotRemoved,
  getDirectMessageByIdController,
);

export default router;
