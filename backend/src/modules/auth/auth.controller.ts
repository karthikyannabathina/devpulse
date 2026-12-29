import type { Request, Response, NextFunction } from "express";
import { ZodError } from "zod";
import { env } from "../../config/env.js";
import { registerSchema, loginSchema } from "./auth.schema.js";
import {
  AppError,
  registerUser,
  loginUser,
  refreshSession,
  logoutUser,
  getUserProfile,
} from "./auth.service.js";
import type { AuthenticatedRequest } from "../../middleware/requireAuth.js";

const REFRESH_COOKIE_NAME = "devpulse_refresh_token";
const REFRESH_COOKIE_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

const setRefreshCookie = (res: Response, token: string): void => {
  res.cookie(REFRESH_COOKIE_NAME, token, {
    httpOnly: true,
    secure: env.nodeEnv === "production",
    sameSite: "lax",
    path: "/api/v1/auth",
    maxAge: REFRESH_COOKIE_MAX_AGE_MS,
  });
};

const clearRefreshCookie = (res: Response): void => {
  res.clearCookie(REFRESH_COOKIE_NAME, {
    httpOnly: true,
    secure: env.nodeEnv === "production",
    sameSite: "lax",
    path: "/api/v1/auth",
  });
};

const handleAuthError = (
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

export const register = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const input = registerSchema.parse(req.body);
    const { user, accessToken, refreshToken } = await registerUser(input);

    setRefreshCookie(res, refreshToken);
    res.status(201).json({ user, accessToken });
  } catch (error) {
    handleAuthError(error, res, next);
  }
};

export const login = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const input = loginSchema.parse(req.body);
    const { user, accessToken, refreshToken } = await loginUser(input);

    setRefreshCookie(res, refreshToken);
    res.status(200).json({ user, accessToken });
  } catch (error) {
    handleAuthError(error, res, next);
  }
};

export const refresh = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const rawToken = req.cookies?.[REFRESH_COOKIE_NAME] as string | undefined;
    if (!rawToken) {
      res.status(401).json({ error: "Refresh token cookie is missing" });
      return;
    }

    const { accessToken, refreshToken } = await refreshSession(rawToken);
    setRefreshCookie(res, refreshToken);
    res.status(200).json({ accessToken });
  } catch (error) {
    clearRefreshCookie(res);
    handleAuthError(error, res, next);
  }
};

export const logout = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const rawToken = req.cookies?.[REFRESH_COOKIE_NAME] as string | undefined;
    await logoutUser(rawToken);
    clearRefreshCookie(res);
    res.status(204).send();
  } catch (error) {
    next(error);
  }
};

export const me = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }

    const profile = await getUserProfile(req.user.id);
    res.status(200).json({ user: profile });
  } catch (error) {
    handleAuthError(error, res, next);
  }
};