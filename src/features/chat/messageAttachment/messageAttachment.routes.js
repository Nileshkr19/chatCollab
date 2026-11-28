import express from "express";
import multer from "multer";
import validate from "@middleware/validate.middleware.js";

import {
  uploadAttachmentController,
  getMessageAttachmentsController,
  getChannelAttachmentsController,
  deleteAttachmentController,
  deleteMessageAttachmentsController,
} from "./messageAttachment.controller.js";

import {
  uploadAttachmentParamsSchema,
  messageAttachmentParamsSchema,
  channelAttachmentParamsSchema,
  attachmentParamsSchema,
  channelAttachmentsQuerySchema,
} from "./messageAttachment.validation.js";

import {
  checkWorkspaceMembership,
  checkChannelMembership,
  checkChannelNotRemoved,
  checkChannelNotArchived,
} from "../chat.middleware.js";

import { checkPermission } from "@common/permission/permission.middleware.js";

const router = express.Router({ mergeParams: true });

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024,
    files: 1,
    fields: 0,
    parts: 1,
  },
});

const attachmentReadAccess = [
  checkWorkspaceMembership,
  checkChannelMembership,
  checkChannelNotRemoved,
];

const attachmentWriteAccess = [
  ...attachmentReadAccess,
  checkChannelNotArchived,
];

// Upload attachment
router.post(
  "/:messageId",
  ...attachmentWriteAccess,
  validate({
    params: uploadAttachmentParamsSchema,
  }),
  checkPermission("messages.send"),
  upload.single("file"),
  uploadAttachmentController,
);

// Get attachments belonging to a message
router.get(
  "/message/:messageId",
  ...attachmentReadAccess,
  validate({
    params: messageAttachmentParamsSchema,
  }),
  getMessageAttachmentsController,
);

// Get all attachments belonging to a channel
router.get(
  "/",
  ...attachmentReadAccess,
  validate({
    params: channelAttachmentParamsSchema,
    query: channelAttachmentsQuerySchema,
  }),
  getChannelAttachmentsController,
);

// Delete one attachment
router.delete(
  "/:attachmentId",
  ...attachmentWriteAccess,
  validate({
    params: attachmentParamsSchema,
  }),
  checkPermission(["attachments.deleteOwn", "attachments.deleteAll"]),
  deleteAttachmentController,
);

// Delete attachments belonging to a message
router.delete(
  "/message/:messageId",
  ...attachmentWriteAccess,
  validate({
    params: messageAttachmentParamsSchema,
  }),
  checkPermission(["attachments.deleteOwn", "attachments.deleteAll"]),
  deleteMessageAttachmentsController,
);

export default router;
