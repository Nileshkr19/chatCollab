import MessageAttachment from "./messageAttachment.models.js";
import { storageProvider } from "@config/storage.js";
import logger from "@utils/logger.js";

const BATCH_SIZE = 50;
const CLEANUP_INTERVAL_MS = 60 * 1000;

export const startAttachmentCleanupWorker = () => {
  let isRunning = false;

  const processPendingAttachments = async () => {
    if (isRunning) return;

    isRunning = true;

    try {
      const attachments = await MessageAttachment.find({
        isDeleted: true,
        storageCleanupStatus: "PENDING",
      })
        .select("_id key")
        .sort({ createdAt: 1 })
        .limit(BATCH_SIZE)
        .lean();

      if (attachments.length === 0) return;

      const keys = attachments.map(({ key }) => key);
      const attachmentIds = attachments.map(({ _id }) => _id);

      await storageProvider.deleteMany(keys);

      await MessageAttachment.updateMany(
        {
          _id: { $in: attachmentIds },
          storageCleanupStatus: "PENDING",
        },
        {
          $set: {
            storageCleanupStatus: "COMPLETED",
          },
        },
      );

      logger.info(
        `Attachment cleanup worker completed ${attachments.length} attachments`,
      );
    } catch (error) {
      logger.error(`Attachment cleanup worker failed: ${error.message}`);
    } finally {
      isRunning = false;
    }
  };

  // Attempt cleanup immediately after startup.
  void processPendingAttachments();

  // Retry pending records periodically.
  const interval = setInterval(processPendingAttachments, CLEANUP_INTERVAL_MS);

  interval.unref();

  logger.info("Attachment cleanup worker started");

  // Return a shutdown function.
  return () => {
    clearInterval(interval);
    logger.info("Attachment cleanup worker stopped");
  };
};
