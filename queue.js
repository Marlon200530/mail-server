import { Queue } from 'bullmq';

export const EMAIL_QUEUE_NAME = 'ademo-email-queue';

export function getRedisConnection({ worker = false } = {}) {
  if (!process.env.REDIS_URL) {
    return null;
  }

  return {
    url: process.env.REDIS_URL,
    maxRetriesPerRequest: null,
    connectTimeout: Number(process.env.REDIS_CONNECT_TIMEOUT_MS || 10_000),
  };
}

export function createEmailQueue() {
  const connection = getRedisConnection();

  if (!connection) {
    return null;
  }

  return new Queue(EMAIL_QUEUE_NAME, {
    connection,
    defaultJobOptions: {
      attempts: Number(process.env.EMAIL_QUEUE_ATTEMPTS || 3),
      backoff: {
        type: 'exponential',
        delay: Number(process.env.EMAIL_QUEUE_BACKOFF_MS || 5_000),
      },
      removeOnComplete: {
        age: 86_400,
        count: 1_000,
      },
      removeOnFail: {
        age: 604_800,
        count: 5_000,
      },
    },
  });
}
