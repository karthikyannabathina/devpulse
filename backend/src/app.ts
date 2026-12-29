import express from "express";
import { prisma } from "./db/prisma.js";
import { requestLogger } from "./middleware/requestLogger.js";
import { notFoundHandler, errorHandler } from "./middleware/errorHandler.js";

const app = express();

// Parse incoming JSON request bodies
app.use(express.json());

// Log every request
app.use(requestLogger);

// Health liveness endpoint (is the process alive?)
app.get("/health/live", (_req, res) => {
  res.status(200).json({
    status: "ok",
    service: "devpulse-api",
  });
});

// Health readiness endpoint (can the API reach PostgreSQL?)
app.get("/health/ready", async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.status(200).json({
      status: "ok",
      service: "devpulse-api",
      database: "connected",
    });
  } catch (error) {
    console.error("[READINESS ERROR]", error);
    res.status(503).json({
      status: "error",
      service: "devpulse-api",
      database: "disconnected",
    });
  }
});

// 404 handler for unknown routes
app.use(notFoundHandler);

// Centralized error handler (must be last)
app.use(errorHandler);

export default app;