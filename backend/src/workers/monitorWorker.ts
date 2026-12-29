import "dotenv/config";
import { Worker } from "bullmq";
import { prisma } from "../db/prisma.js";
import {
  MONITOR_QUEUE_NAME,
  monitorQueue,
  redisConnection,
  type MonitorCheckJobData,
} from "../queues/monitorQueue.js";
import { evaluateMonitorIncident } from "../modules/incidents/incidents.service.js";

const categorizeError = (err: unknown): string => {
  if (err instanceof Error) {
    if (err.name === "AbortError") return "TIMEOUT";
    const msg = err.message.toLowerCase();
    if (msg.includes("enotfound") || msg.includes("dns")) return "DNS_ERROR";
    if (msg.includes("econnrefused")) return "CONNECTION_REFUSED";
  }
  return "NETWORK_ERROR";
};

const runHttpCheck = async (monitorId: string): Promise<void> => {
  const monitor = await prisma.monitor.findUnique({
    where: { id: monitorId },
  });

  if (!monitor || !monitor.isActive) {
    return;
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), monitor.timeoutMs);
  const start = Date.now();

  let success = false;
  let statusCode: number | null = null;
  let errorCategory: string | null = null;

  try {
    const response = await fetch(monitor.url, {
      method: monitor.method,
      signal: controller.signal,
      redirect: "follow",
    });

    statusCode = response.status;
    success = statusCode === monitor.expectedStatusCode;
    if (!success) {
      errorCategory = "UNEXPECTED_STATUS";
    }
  } catch (err) {
    errorCategory = categorizeError(err);
  } finally {
    clearTimeout(timeout);
  }

  const responseTimeMs = Date.now() - start;

  await prisma.monitorCheck.create({
    data: {
      monitorId: monitor.id,
      success,
      statusCode,
      responseTimeMs,
      errorCategory,
    },
  });

  await evaluateMonitorIncident(monitor.id, success, errorCategory);

  console.log(
    `[worker] ${monitor.name} (${monitor.url}) -> ${
      success ? "UP" : `DOWN (${errorCategory})`
    } status=${statusCode ?? "N/A"} time=${responseTimeMs}ms`
  );
};

const scheduleActiveMonitors = async (): Promise<void> => {
  const monitors = await prisma.monitor.findMany({
    where: { isActive: true },
    select: { id: true, name: true },
  });

  for (const m of monitors) {
    await monitorQueue.add(
      "check",
      { monitorId: m.id },
      { jobId: `check-${m.id}-${Math.floor(Date.now() / 60000)}` }
    );
  }

  if (monitors.length > 0) {
    console.log(`[scheduler] Enqueued ${monitors.length} monitor check(s).`);
  }
};

const worker = new Worker<MonitorCheckJobData>(
  MONITOR_QUEUE_NAME,
  async (job) => {
    await runHttpCheck(job.data.monitorId);
  },
  {
    connection: redisConnection,
    concurrency: 5,
  }
);

worker.on("failed", (job, err) => {
  console.error(`[worker] Job ${job?.id} failed:`, err.message);
});

console.log("[devpulse-worker] Listening for monitor check jobs...");

// Schedule immediately on startup, then every 60 seconds
void scheduleActiveMonitors();
setInterval(() => {
  void scheduleActiveMonitors();
}, 60_000);