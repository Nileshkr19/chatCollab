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
  limits: { fileSize: 10 * 1024 * 1024 },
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

router.post(
  "/:messageId",
  upload.single("file"),
  ...attachmentWriteAccess,
  checkPermission("message.send"),
  validate({
    params: uploadAttachmentParamsSchema,
  }),
  uploadAttachmentController,
);

router.get(
  "/message/:messageId",
  ...attachmentReadAccess,
  validate({
    params: messageAttachmentParamsSchema,
  }),
  getMessageAttachmentsController,
);

router.get(
  "/",
  ...attachmentReadAccess,
  validate({
    params: channelAttachmentParamsSchema,
    query: channelAttachmentsQuerySchema,
  }),
  getChannelAttachmentsController,
);

router.delete(
  "/:attachmentId",
  ...attachmentWriteAccess,
  checkPermission(["attachments.deleteOwn", "attachments.deleteAll"]),
  validate({
    params: attachmentParamsSchema,
  }),
  deleteAttachmentController,
);

router.delete(
  "/message/:messageId",
  ...attachmentWriteAccess,
  checkPermission(["attachments.deleteOwn", "attachments.deleteAll"]),
  validate({
    params: messageAttachmentParamsSchema,
  }),
  deleteMessageAttachmentsController,
);

export default router;
