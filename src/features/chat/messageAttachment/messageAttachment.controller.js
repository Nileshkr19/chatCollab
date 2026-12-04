import asyncHandler from "@utils/asyncHandler.js";
import apiError from "@utils/apiError.js";
import apiResponse from "@utils/apiResponse.js";
import {
  uploadAttachmentService,
  getMessageAttachmentsService,
  getChannelAttachmentsService,
  deleteAttachmentService,
  deleteMessageAttachmentsService,
} from "./messageAttachment.service.js";

const canDeleteAllAttachments = (req) => {
  return (
    req.membership?.role === "OWNER" ||
    req.permission?.attachments?.deleteAll === true
  );
};

export const uploadAttachmentController = asyncHandler(async (req, res) => {
  const file = req.file;

  if (!file) {
    throw new apiError(400, "File is required");
  }

  const { channelId, messageId, workspaceId } = req.params;
  const uploadedBy = req.user.userId;

  const attachment = await uploadAttachmentService(
    file,
    channelId,
    messageId,
    workspaceId,
    uploadedBy,
  );

  return res
    .status(201)
    .json(new apiResponse(201, attachment, "Attachment uploaded successfully"));
});

export const getMessageAttachmentsController = asyncHandler(
  async (req, res) => {
    const { messageId, channelId, workspaceId } = req.params;

    const attachments = await getMessageAttachmentsService(
      messageId,
      channelId,
      workspaceId,
    );

    return res
      .status(200)
      .json(
        new apiResponse(
          200,
          attachments,
          "Message attachments retrieved successfully",
        ),
      );
  },
);

export const getChannelAttachmentsController = asyncHandler(
  async (req, res) => {
    const { channelId } = req.params;
    const { fileType, limit, cursor } = req.query;

    const attachments = await getChannelAttachmentsService(channelId, {
      fileType,
      limit,
      cursor,
    });

    return res
      .status(200)
      .json(
        new apiResponse(
          200,
          attachments,
          "Channel attachments retrieved successfully",
        ),
      );
  },
);

export const deleteAttachmentController = asyncHandler(async (req, res) => {
  const { attachmentId, channelId, workspaceId } = req.params;
  const deletedBy = req.user.userId;
  const canDeleteAll = canDeleteAllAttachments(req);

  const result = await deleteAttachmentService(
    attachmentId,
    deletedBy,
    channelId,
    workspaceId,
    canDeleteAll,
  );

  return res.status(200).json(new apiResponse(200, result, result.message));
});

export const deleteMessageAttachmentsController = asyncHandler(
  async (req, res) => {
    const { messageId, channelId, workspaceId } = req.params;
    const deletedBy = req.user.userId;
    const canDeleteAll = canDeleteAllAttachments(req);

    const result = await deleteMessageAttachmentsService(
      messageId,
      deletedBy,
      channelId,
      workspaceId,
      canDeleteAll,
    );

    return res.status(200).json(new apiResponse(200, result, result.message));
  },
);
