import express from "express";
import cookieParser from "cookie-parser";
import { prisma } from "./db/prisma.js";
import { requestLogger } from "./middleware/requestLogger.js";
import { notFoundHandler, errorHandler } from "./middleware/errorHandler.js";
import { requireAuth } from "./middleware/requireAuth.js";
import authRouter from "./modules/auth/auth.routes.js";
import { me } from "./modules/auth/auth.controller.js";
import monitorsRouter from "./modules/monitors/monitors.routes.js";
import incidentsRouter from "./modules/incidents/incidents.routes.js";
import notificationsRouter from "./modules/notifications/notifications.routes.js";

const app = express();

// Parse incoming JSON bodies and cookies
app.use(express.json());
app.use(cookieParser());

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

// Auth & User routes
app.use("/api/v1/auth", authRouter);
app.get("/api/v1/users/me", requireAuth, me);
app.use("/api/v1/monitors", monitorsRouter);
app.use("/api/v1/incidents", incidentsRouter);
app.use("/api/v1/notifications", notificationsRouter);

// 404 handler for unknown routes
app.use(notFoundHandler);

// Centralized error handler (must be last)
app.use(errorHandler);

export default app;