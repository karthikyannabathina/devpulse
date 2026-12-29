import type { Response, NextFunction } from "express";
import { AppError } from "../auth/auth.service.js";
import type { AuthenticatedRequest } from "../../middleware/requireAuth.js";
import {
  listIncidents,
  getIncidentById,
  acknowledgeIncident,
  resolveIncident,
} from "./incidents.service.js";

const handleIncidentError = (
  error: unknown,
  res: Response,
  next: NextFunction
): void => {
  if (error instanceof AppError) {
    res.status(error.statusCode).json({ error: error.message });
    return;
  }

  next(error);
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

    const incidents = await listIncidents(req.user.id);
    res.status(200).json({ incidents });
  } catch (error) {
    handleIncidentError(error, res, next);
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

    const incidentId = req.params.id as string;
    const incident = await getIncidentById(req.user.id, incidentId);
    res.status(200).json({ incident });
  } catch (error) {
    handleIncidentError(error, res, next);
  }
};

export const acknowledge = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }

    const incidentId = req.params.id as string;
    const incident = await acknowledgeIncident(req.user.id, incidentId);
    res.status(200).json({ incident });
  } catch (error) {
    handleIncidentError(error, res, next);
  }
};

export const resolve = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }

    const incidentId = req.params.id as string;
    const incident = await resolveIncident(req.user.id, incidentId);
    res.status(200).json({ incident });
  } catch (error) {
    handleIncidentError(error, res, next);
  }
};