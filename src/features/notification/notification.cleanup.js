import logger from "@utils/logger.js";
import { cleanupExpiredNotificationsService } from "./notification.service.js";

const CLEANUP_INTERVAL_MS = 60 * 60 * 1000; // 1 hour

export const startNotificationCleanupWorker = () => {
  let isRunning = false;
  let isStopped = false;
  let activePromise = null;

  const runCleanup = async () => {
    if (isRunning || isStopped) return;

    isRunning = true;

    activePromise = (async () => {
      try {
        const deletedCount = await cleanupExpiredNotificationsService();
        if (deletedCount > 0) {
          logger.info(
            `Notification cleanup worker deleted ${deletedCount} expired notifications`,
          );
        }
      } catch (error) {
        logger.error(
          `Notification cleanup worker failed: ${error.message}`,
        );
      } finally {
        isRunning = false;
      }
    })();

    await activePromise;
  };

  runCleanup().catch((error) => {
    logger.error(`Initial notification cleanup failed: ${error.message}`);
  });

  const intervalId = setInterval(() => {
    runCleanup().catch((error) => {
      logger.error(`Scheduled notification cleanup failed: ${error.message}`);
    });
  }, CLEANUP_INTERVAL_MS);

  intervalId.unref?.();

  return async () => {
    isStopped = true;
    clearInterval(intervalId);

    if (activePromise) {
      await activePromise;
    }
  };
};
