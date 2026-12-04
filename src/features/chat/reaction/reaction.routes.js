import express from "express";
import {
  addReactionController,
  removeReactionController,
  getReactionsForMessageController,
  getReactionsByEmojiController,
} from "./reaction.controller.js";

import {
  reactionMessageParamsSchema,
  reactionBodySchema,
  reactionEmojiParamsSchema,
} from "./reaction.validation.js";

import { validate } from "@middleware/validate.middleware.js";
import {
  checkWorkspaceMembership,
  checkChannelMembership,
  checkChannelNotRemoved,
  checkChannelNotArchived,
} from "../chat.middleware.js";
import { checkPermission } from "@common/permission/permission.middleware.js";

const router = express.Router({ mergeParams: true });

const reactionReadAccess = [
  checkWorkspaceMembership,
  checkChannelMembership,
  checkChannelNotRemoved,
];

const reactionWriteAccess = [...reactionReadAccess, checkChannelNotArchived];

router.post(
  "/",
  ...reactionWriteAccess,
  checkPermission("reactions.add"),
  validate({
    params: reactionMessageParamsSchema,
    body: reactionBodySchema,
  }),
  addReactionController,
);

router.delete(
  "/",
  ...reactionWriteAccess,
  checkPermission("reactions.removeOwn"),
  validate({
    params: reactionMessageParamsSchema,
    body: reactionBodySchema,
  }),
  removeReactionController,
);

router.get(
  "/",
  ...reactionReadAccess,
  validate({ params: reactionMessageParamsSchema }),
  getReactionsForMessageController,
);

router.get(
  "/:emoji",
  ...reactionReadAccess,
  validate({ params: reactionEmojiParamsSchema }),
  getReactionsByEmojiController,
);

export default router;
