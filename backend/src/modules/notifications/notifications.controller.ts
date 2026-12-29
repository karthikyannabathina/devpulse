import type { Response, NextFunction } from "express";
import { AppError } from "../auth/auth.service.js";
import type { AuthenticatedRequest } from "../../middleware/requireAuth.js";
import { listNotifications } from "./notifications.service.js";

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

    const notifications = await listNotifications(req.user.id);
    res.status(200).json({ notifications });
  } catch (error) {
    if (error instanceof AppError) {
      res.status(error.statusCode).json({ error: error.message });
      return;
    }
    next(error);
  }
};