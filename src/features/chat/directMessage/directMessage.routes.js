import express from "express";

import { validate } from "@middleware/validate.middleware.js";

import { checkWorkspaceMembership } from "../chat.middleware.js";

import {
  createDirectMessageController,
  getDirectMessagesController,
} from "./directMessage.controller.js";

import { createDirectMessageSchema } from "./directMessage.validation.js";

const router = express.Router({ mergeParams: true });

router.use(checkWorkspaceMembership);

router.post(
  "/",
  validate(createDirectMessageSchema),
  createDirectMessageController,
);

router.get("/", getDirectMessagesController);

export default router;
