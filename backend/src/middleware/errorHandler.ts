import type { Request, Response, NextFunction } from "express";
import { env } from "../config/env.js";

export function notFoundHandler(req: Request, res: Response): void {
  res.status(404).json({
    error: "Not Found",
    message: `Route ${req.method} ${req.originalUrl} does not exist`,
  });
}

export function errorHandler(
  err: Error,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  console.error("[ERROR]", err);

  res.status(500).json({
    error: "Internal Server Error",
    message:
      env.nodeEnv === "production"
        ? "Something went wrong"
        : err.message,
  });
}