import mongoose from "mongoose";
import Reaction from "./reaction.models.js";
import Message from "../message/message.models.js";
import logger from "@utils/logger";
import { getUsersByIds } from "../../auth/user-access.service.js";

export const addReactionService = async (
  channelId,
  messageId,
  userId,
  emoji,
) => {
  const users = await getUsersByIds([userId]);

  if (users.length === 0) {
    throw new Error("User not found");
  }

  const session = await mongoose.startSession();
  let reaction;

  try {
    await session.withTransaction(async () => {
      const message = await Message.findOne({
        _id: messageId,
        channelId,
        isDeleted: false,
      }).session(session);

      if (!message) {
        throw new Error("Message not found");
      }

      const [createdReaction] = await Reaction.create(
        [{ messageId, userId, emoji }],
        { session },
      );

      reaction = createdReaction;

      await Message.updateOne(
        { _id: messageId, channelId },
        { $inc: { reactionsCount: 1 } },
        { session },
      );
    });

    logger.info(`Reaction added for message ${messageId} by user ${userId}`);
    return reaction;
  } finally {
    await session.endSession();
  }
};

export const removeReactionService = async (
  channelId,
  messageId,
  userId,
  emoji,
) => {
  const session = await mongoose.startSession();
  let reaction;

  try {
    await session.withTransaction(async () => {
      const message = await Message.findOne({
        _id: messageId,
        channelId,
        isDeleted: false,
      }).session(session);

      if (!message) {
        throw new Error("Message not found");
      }

      reaction = await Reaction.findOneAndDelete(
        { messageId, userId, emoji },
        { session },
      );

      if (!reaction) {
        throw new Error("Reaction not found");
      }

      await Message.updateOne(
        { _id: messageId, channelId },
        [
          {
            $set: {
              reactionsCount: {
                $max: [
                  0,
                  {
                    $subtract: [{ $ifNull: ["$reactionsCount", 0] }, 1],
                  },
                ],
              },
            },
          },
        ],
        { session },
      );
    });

    logger.info(`Reaction removed for message ${messageId} by user ${userId}`);
    return reaction;
  } finally {
    await session.endSession();
  }
};

export const removeAllReactionsService = async (messageId) => {
  const session = await mongoose.startSession();
  let deletedCount = 0;

  try {
    await session.withTransaction(async () => {
      const message = await Message.findOne({
        _id: messageId,
        isDeleted: false,
      })
        .session(session)
        .select("_id");

      if (!message) {
        throw new Error("Message not found");
      }

      const result = await Reaction.deleteMany({ messageId }, { session });

      deletedCount = result.deletedCount;

      if (deletedCount > 0) {
        await Message.updateOne(
          { _id: messageId },
          [
            {
              $set: {
                reactionsCount: {
                  $max: [
                    0,
                    {
                      $subtract: [
                        { $ifNull: ["$reactionsCount", 0] },
                        deletedCount,
                      ],
                    },
                  ],
                },
              },
            },
          ],
          { session },
        );
      }
    });

    logger.info(`${deletedCount} reactions removed from message ${messageId}`);

    return { deletedCount };
  } finally {
    await session.endSession();
  }
};

export const getReactionsForMessageService = async (channelId, messageId) => {
  const message = await Message.findOne({
    _id: messageId,
    channelId,
    isDeleted: false,
  })
    .select("_id")
    .lean();

  if (!message) {
    throw new Error("Message not found");
  }
  const groupedReactions = await Reaction.aggregate([
    {
      $match: { messageId: new mongoose.Types.ObjectId(messageId) },
    },
    {
      $group: {
        _id: "$emoji",
        count: { $sum: 1 },
        users: { $push: "$userId" },
      },
    },
    {
      $project: {
        _id: 0,
        emoji: "$_id",
        count: 1,
        users: 1,
      },
    },
  ]);

  const result = groupedReactions.reduce((acc, item) => {
    acc[item.emoji] = {
      count: item.count,
      users: item.users,
    };
    return acc;
  }, {});

  logger.info(`Fetched reactions for message ${messageId}`);
  return result;
};

export const getReactionsByEmojiService = async (channelId, messageId, emoji) => {
  const message = await Message.findOne({
    _id: messageId,
    channelId,
    isDeleted: false,
  })
    .select("_id")
    .lean();

  if (!message) {
    throw new Error("Message not found");
  }

  const reactions = await Reaction.find({
    messageId,
    emoji,
  }).lean();

  const userIds = reactions.map((reaction) => reaction.userId);

  const user = await getUsersByIds(userIds);

  if (user.length === 0) {
    logger.warn(
      `No users found who reacted with ${emoji} for message ${messageId}`,
    );
    throw new Error("No users found for the given emoji reaction");
  }

  logger.info(
    `Fetched users who reacted with ${emoji} for message ${messageId}`,
  );
  return user;
};
