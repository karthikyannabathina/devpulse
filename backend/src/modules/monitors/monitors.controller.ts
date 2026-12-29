import type { Response, NextFunction } from "express";
import { ZodError } from "zod";
import { AppError } from "../auth/auth.service.js";
import type { AuthenticatedRequest } from "../../middleware/requireAuth.js";
import {
  createMonitorSchema,
  updateMonitorSchema,
} from "./monitors.schema.js";
import {
  createMonitor,
  listMonitors,
  getMonitorById,
  updateMonitor,
  deleteMonitor,
} from "./monitors.service.js";

const handleMonitorError = (
  error: unknown,
  res: Response,
  next: NextFunction
): void => {
  if (error instanceof ZodError) {
    res.status(400).json({
      error: "Validation failed",
      details: error.flatten().fieldErrors,
    });
    return;
  }

  if (error instanceof AppError) {
    res.status(error.statusCode).json({ error: error.message });
    return;
  }

  next(error);
};

export const create = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }

    const input = createMonitorSchema.parse(req.body);
    const monitor = await createMonitor(req.user.id, input);
    res.status(201).json({ monitor });
  } catch (error) {
    handleMonitorError(error, res, next);
  }
};

export const list = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }

    const monitors = await listMonitors(req.user.id);
    res.status(200).json({ monitors });
  } catch (error) {
    handleMonitorError(error, res, next);
  }
};

export const getOne = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }

    const monitorId = req.params.id as string;
    const monitor = await getMonitorById(req.user.id, monitorId);
    res.status(200).json({ monitor });
  } catch (error) {
    handleMonitorError(error, res, next);
  }
};

export const update = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }

    const monitorId = req.params.id as string;
    const input = updateMonitorSchema.parse(req.body);
    const monitor = await updateMonitor(req.user.id, monitorId, input);
    res.status(200).json({ monitor });
  } catch (error) {
    handleMonitorError(error, res, next);
  }
};

export const remove = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }

    const monitorId = req.params.id as string;
    await deleteMonitor(req.user.id, monitorId);
    res.status(204).send();
  } catch (error) {
    handleMonitorError(error, res, next);
  }
};