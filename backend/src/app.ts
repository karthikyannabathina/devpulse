import express from "express";
import { requestLogger } from "./middleware/requestLogger.js";
import { notFoundHandler, errorHandler } from "./middleware/errorHandler.js";

const app = express();

// Parse incoming JSON request bodies
app.use(express.json());

// Log every request
app.use(requestLogger);

// Health liveness endpoint
app.get("/health/live", (_req, res) => {
  res.status(200).json({
    status: "ok",
    service: "devpulse-api",
  });
});

// 404 handler for unknown routes
app.use(notFoundHandler);

// Centralized error handler (must be last)
app.use(errorHandler);

export default app;