import { randomUUID } from "crypto";
import MessageAttachment from "./messageAttachment.models.js";
import { storageProvider } from "@config/storage.js";
import logger from "@utils/logger.js";

const BATCH_SIZE = 50;
const CLEANUP_INTERVAL_MS = 60 * 1000;
const CLEANUP_LEASE_MS = 5 * 60 * 1000;

export const startAttachmentCleanupWorker = () => {
  const workerId = randomUUID();

  let isRunning = false;
  let isStopped = false;
  let activePromise = null;

  const processPendingAttachments = async () => {
    if (isRunning || isStopped) return;

    isRunning = true;

    activePromise = (async () => {
      try {
        const now = new Date();

        // Recover uploads whose process crashed or exceeded its lease.
        await MessageAttachment.updateMany(
          {
            uploadStatus: "UPLOADING",
            uploadLeaseExpiresAt: { $lte: now },
          },
          {
            $set: {
              isDeleted: true,
              uploadStatus: "FAILED",
              uploadLeaseExpiresAt: null,
              storageCleanupStatus: "PENDING",
              cleanupLastError: "Upload reservation expired",
            },
          },
        );

        const claimedAttachments = [];

        // Each claim is atomic. Multiple server instances can safely
        // compete for pending jobs without processing the same lease.
        for (let i = 0; i < BATCH_SIZE; i += 1) {
          const attachment = await MessageAttachment.findOneAndUpdate(
            {
              isDeleted: true,
              $or: [
                { storageCleanupStatus: "PENDING" },
                {
                  storageCleanupStatus: "PROCESSING",
                  cleanupLeaseExpiresAt: { $lte: new Date() },
                },
              ],
            },
            {
              $set: {
                storageCleanupStatus: "PROCESSING",
                cleanupClaimedBy: workerId,
                cleanupLeaseExpiresAt: new Date(Date.now() + CLEANUP_LEASE_MS),
                cleanupLastError: null,
              },
              $inc: {
                cleanupAttempts: 1,
              },
            },
            {
              returnDocument: "after",
              sort: { createdAt: 1 },
            },
          )
            .select("_id key")
            .lean();

          if (!attachment) break;

          claimedAttachments.push(attachment);
        }

        if (claimedAttachments.length === 0) return;

        const attachmentIds = claimedAttachments.map(({ _id }) => _id);
        const keys = claimedAttachments.map(({ key }) => key);

        try {
          await storageProvider.deleteMany(keys);

          const result = await MessageAttachment.updateMany(
            {
              _id: { $in: attachmentIds },
              storageCleanupStatus: "PROCESSING",
              cleanupClaimedBy: workerId,
            },
            {
              $set: {
                storageCleanupStatus: "COMPLETED",
                cleanupClaimedBy: null,
                cleanupLeaseExpiresAt: null,
                cleanupLastError: null,
              },
            },
          );

          logger.info(
            `Attachment cleanup worker completed ${result.modifiedCount} of ${claimedAttachments.length} attachments`,
          );
        } catch (error) {
          logger.error(
            `Attachment cleanup failed for ${claimedAttachments.length} attachments: ${error.message}`,
          );

          // Return only jobs still owned by this worker to PENDING.
          // If this update fails, their leases will eventually expire.
          try {
            await MessageAttachment.updateMany(
              {
                _id: { $in: attachmentIds },
                storageCleanupStatus: "PROCESSING",
                cleanupClaimedBy: workerId,
              },
              {
                $set: {
                  storageCleanupStatus: "PENDING",
                  cleanupClaimedBy: null,
                  cleanupLeaseExpiresAt: null,
                  cleanupLastError: error.message.slice(0, 1000),
                },
              },
            );
          } catch (updateError) {
            logger.error(
              `Failed to release attachment cleanup claims: ${updateError.message}`,
            );
          }
        }
      } catch (error) {
        logger.error(`Attachment cleanup worker failed: ${error.message}`);
      }
    })();

    try {
      await activePromise;
    } finally {
      isRunning = false;
      activePromise = null;
    }
  };

  // Attempt cleanup immediately after startup.
  void processPendingAttachments();

  const interval = setInterval(() => {
    void processPendingAttachments();
  }, CLEANUP_INTERVAL_MS);

  interval.unref();

  logger.info(`Attachment cleanup worker started: ${workerId}`);

  return async () => {
    isStopped = true;
    clearInterval(interval);

    if (activePromise) {
      await activePromise;
    }

    logger.info("Attachment cleanup worker stopped");
  };
};
