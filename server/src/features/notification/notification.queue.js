import { Queue, Worker } from "bullmq";
import { createBullRedisConnection } from "@config/connectRedis.js";
import logger from "@utils/logger.js";

export const NOTIFICATION_QUEUE_NAME = "notifications";

export const NOTIFICATION_JOBS = {
  DISPATCH: "dispatch-notification",
  SEND_EMAIL: "send-email",
};

const DEFAULT_JOB_OPTIONS = {
  attempts: 5,
  backoff: {
    type: "exponential",
    delay: 5000,
  },
  removeOnComplete: {
    count: 1000,
  },
  removeOnFail: {
    count: 500,
  },
};

let notificationQueue = null;
let queueConnection = null;

export const initNotificationQueue = () => {
  if (notificationQueue) {
    return notificationQueue;
  }

  queueConnection = createBullRedisConnection();
  notificationQueue = new Queue(NOTIFICATION_QUEUE_NAME, {
    connection: queueConnection,
    defaultJobOptions: DEFAULT_JOB_OPTIONS,
  });

  notificationQueue.on("error", (error) => {
    logger.error(`Notification queue error: ${error.message}`);
  });

  return notificationQueue;
};

export const isNotificationQueueReady = () => Boolean(notificationQueue);

export const enqueueNotificationDispatch = async (payload) => {
  if (!notificationQueue) {
    return null;
  }

  const jobId = payload.notificationId
    ? `dispatch-${payload.notificationId}`
    : undefined;

  return notificationQueue.add(
    NOTIFICATION_JOBS.DISPATCH,
    payload,
    jobId ? { jobId } : undefined,
  );
};

export const enqueueNotificationEmail = async (
  { notificationId, userId },
  { delayMs = 0 } = {},
) => {
  if (!notificationQueue) {
    return null;
  }

  const options = {
    jobId: `email-${notificationId}`,
    ...(delayMs > 0 ? { delay: delayMs } : {}),
  };

  return notificationQueue.add(
    NOTIFICATION_JOBS.SEND_EMAIL,
    { notificationId, userId },
    options,
  );
};

export const startNotificationWorker = ({
  handleDispatch,
  handleSendEmail,
}) => {
  if (
    typeof handleDispatch !== "function" ||
    typeof handleSendEmail !== "function"
  ) {
    throw new Error(
      "startNotificationWorker requires handleDispatch and handleSendEmail",
    );
  }

  const workerConnection = createBullRedisConnection();

  const worker = new Worker(
    NOTIFICATION_QUEUE_NAME,
    async (job) => {
      if (job.name === NOTIFICATION_JOBS.DISPATCH) {
        return handleDispatch(job.data);
      }

      if (job.name === NOTIFICATION_JOBS.SEND_EMAIL) {
        return handleSendEmail(job.data);
      }

      logger.warn(`Unknown notification job name: ${job.name}`);
      return null;
    },
    {
      connection: workerConnection,
      concurrency: 5,
    },
  );

  worker.on("failed", (job, error) => {
    logger.error(
      `Notification job ${job?.name} (${job?.id}) failed on attempt ${job?.attemptsMade}: ${error.message}`,
    );
  });

  worker.on("error", (error) => {
    logger.error(`Notification worker error: ${error.message}`);
  });

  return async () => {
    await worker.close();

    if (notificationQueue) {
      await notificationQueue.close();
      notificationQueue = null;
    }

    await workerConnection.quit().catch(() => workerConnection.disconnect());

    if (queueConnection) {
      await queueConnection.quit().catch(() => queueConnection.disconnect());
      queueConnection = null;
    }
  };
};
