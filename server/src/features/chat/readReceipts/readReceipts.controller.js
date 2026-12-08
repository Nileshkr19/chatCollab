import asyncHandler from "@utils/asyncHandler.js";
import apiResponse from "@utils/apiResponse.js";
import {
  createReadReceipt,
  getReadReceipt,
  getUnreadCount,
  deleteReadReceipt,
  updateLastReadMessage,
  getChannelReadStatus,
} from "./readReceipts.service.js";
import {
  emitToChannel,
  SOCKET_EVENTS,
} from "../../../realtime/websocket.events.js";

export const createReadReceiptController = asyncHandler(async (req, res) => {
  const { channelId } = req.params;
  const userId = req.user.userId;

  const { readReceipt, created } = await createReadReceipt(channelId, userId);

  if (created) {
    emitToChannel(channelId, SOCKET_EVENTS.READ_RECEIPT_CREATED, {
      channelId,
      userId,
      lastReadMessageId: readReceipt.lastReadMessageId,
      lastReadAt: readReceipt.lastReadAt,
    });
  }

  return res
    .status(200)
    .json(
      new apiResponse(
        200,
        readReceipt,
        "Read receipt retrieved or created successfully",
      ),
    );
});

export const getReadReceiptController = asyncHandler(async (req, res) => {
  const { channelId } = req.params;
  const userId = req.user.userId;

  const readReceipt = await getReadReceipt(channelId, userId);

  if (!readReceipt) {
    return res
      .status(404)
      .json(new apiResponse(404, null, "Read receipt not found"));
  }

  return res
    .status(200)
    .json(
      new apiResponse(200, readReceipt, "Read receipt retrieved successfully"),
    );
});

export const getUnreadCountController = asyncHandler(async (req, res) => {
  const { channelId } = req.params;
  const userId = req.user.userId;

  const unreadCount = await getUnreadCount(channelId, userId);

  if (unreadCount === null) {
    return res
      .status(200)
      .json(
        new apiResponse(
          200,
          { unreadCount: 0 },
          "Unread count retrieved successfully",
        ),
      );
  }

  return res
    .status(200)
    .json(
      new apiResponse(
        200,
        { unreadCount },
        "Unread count retrieved successfully",
      ),
    );
});


export const updateLastReadMessageController = asyncHandler(
  async (req, res) => {
    const { channelId, messageId } = req.params;
    const userId = req.user.userId;

    const { readReceipt, updated } = await updateLastReadMessage(
      channelId,
      userId,
      messageId,
    );

    // Emit only when the read position actually advances.
    if (updated) {
      emitToChannel(channelId, SOCKET_EVENTS.READ_RECEIPT_UPDATED, {
        channelId,
        userId,
        lastReadMessageId: readReceipt.lastReadMessageId,
        lastReadAt: readReceipt.lastReadAt,
      });
    }

    return res
      .status(200)
      .json(
        new apiResponse(
          200,
          readReceipt,
          updated
            ? "Last read message updated successfully"
            : "Read position is already up to date",
        ),
      );
  },
);


export const deleteReadReceiptController = asyncHandler(async (req, res) => {
  const { channelId } = req.params;
  const userId = req.user.userId;

  const deletedReadReceipt = await deleteReadReceipt(channelId, userId);

  if (!deletedReadReceipt) {
    return res
      .status(404)
      .json(new apiResponse(404, null, "Read receipt not found"));
  }

  return res
    .status(200)
    .json(
      new apiResponse(
        200,
        deletedReadReceipt,
        "Read receipt deleted successfully",
      ),
    );
});

export const getChannelReadStatusController = asyncHandler(async (req, res) => {
  const { channelId } = req.params;

  const readStatus = await getChannelReadStatus(channelId);

  return res
    .status(200)
    .json(
      new apiResponse(
        200,
        readStatus,
        "Channel read status retrieved successfully",
      ),
    );
});
