import { Queue } from "bullmq";
import { Redis } from "ioredis";
import { env } from "../config/env.js";

export const redisConnection = new Redis(env.redisUrl, {
  maxRetriesPerRequest: null, // Required by BullMQ
});

export interface MonitorCheckJobData {
  monitorId: string;
}

export const MONITOR_QUEUE_NAME = "monitor-checks";

export const monitorQueue = new Queue<MonitorCheckJobData>(MONITOR_QUEUE_NAME, {
  connection: redisConnection,
  defaultJobOptions: {
    attempts: 2,
    backoff: {
      type: "fixed",
      delay: 3000,
    },
    removeOnComplete: 100,
    removeOnFail: 200,
  },
});