import crypto from "crypto";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { prisma } from "../../db/prisma.js";
import { env } from "../../config/env.js";
import type { RegisterInput, LoginInput } from "./auth.schema.js";

const SALT_ROUNDS = 10;
const REFRESH_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

export class AppError extends Error {
  constructor(
    public statusCode: number,
    message: string
  ) {
    super(message);
    this.name = "AppError";
  }
}

const hashToken = (token: string): string => {
  return crypto.createHash("sha256").update(token).digest("hex");
};

const signAccessToken = (userId: string, email: string): string => {
  return jwt.sign({ sub: userId, email }, env.jwtAccessSecret, {
    expiresIn: env.jwtAccessExpiresIn as jwt.SignOptions["expiresIn"],
  });
};

const signRefreshToken = (userId: string): string => {
  return jwt.sign(
    { sub: userId, jti: crypto.randomUUID() },
    env.jwtRefreshSecret,
    { expiresIn: env.jwtRefreshExpiresIn as jwt.SignOptions["expiresIn"] }
  );
};

const issueTokenPair = async (userId: string, email: string) => {
  const accessToken = signAccessToken(userId, email);
  const refreshToken = signRefreshToken(userId);
  const tokenHash = hashToken(refreshToken);

  await prisma.refreshToken.create({
    data: {
      userId,
      tokenHash,
      expiresAt: new Date(Date.now() + REFRESH_TTL_MS),
    },
  });

  return { accessToken, refreshToken };
};

export const registerUser = async (input: RegisterInput) => {
  const existing = await prisma.user.findUnique({
    where: { email: input.email },
  });

  if (existing) {
    throw new AppError(409, "An account with this email already exists");
  }

  const passwordHash = await bcrypt.hash(input.password, SALT_ROUNDS);
  const orgName = input.organizationName ?? `${input.name}'s Workspace`;

  const user = await prisma.$transaction(async (tx) => {
    const createdUser = await tx.user.create({
      data: {
        name: input.name,
        email: input.email,
        passwordHash,
      },
      select: {
        id: true,
        name: true,
        email: true,
        createdAt: true,
      },
    });

    const org = await tx.organization.create({
      data: {
        name: orgName,
        ownerId: createdUser.id,
      },
    });

    await tx.organizationMember.create({
      data: {
        organizationId: org.id,
        userId: createdUser.id,
        role: "OWNER",
      },
    });

    return { ...createdUser, defaultOrganizationId: org.id };
  });

  const tokens = await issueTokenPair(user.id, user.email);
  return { user, ...tokens };
};

export const loginUser = async (input: LoginInput) => {
  const user = await prisma.user.findUnique({
    where: { email: input.email },
    select: {
      id: true,
      name: true,
      email: true,
      passwordHash: true,
      createdAt: true,
    },
  });

  if (!user) {
    throw new AppError(401, "Invalid email or password");
  }

  const isMatch = await bcrypt.compare(input.password, user.passwordHash);
  if (!isMatch) {
    throw new AppError(401, "Invalid email or password");
  }

  const tokens = await issueTokenPair(user.id, user.email);
  return {
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      createdAt: user.createdAt,
    },
    ...tokens,
  };
};

export const refreshSession = async (rawRefreshToken: string) => {
  let payload: { sub: string };
  try {
    payload = jwt.verify(rawRefreshToken, env.jwtRefreshSecret) as {
      sub: string;
    };
  } catch {
    throw new AppError(401, "Invalid or expired refresh token");
  }

  const tokenHash = hashToken(rawRefreshToken);
  const stored = await prisma.refreshToken.findUnique({
    where: { tokenHash },
    include: { user: { select: { id: true, email: true } } },
  });

  if (!stored || stored.revokedAt || stored.expiresAt < new Date()) {
    throw new AppError(401, "Refresh token is revoked or expired");
  }

  if (stored.userId !== payload.sub) {
    throw new AppError(401, "Invalid refresh token");
  }

  // Rotate: revoke the old refresh token and issue a fresh pair
  await prisma.refreshToken.update({
    where: { id: stored.id },
    data: { revokedAt: new Date() },
  });

  return issueTokenPair(stored.user.id, stored.user.email);
};

export const logoutUser = async (rawRefreshToken: string | undefined) => {
  if (!rawRefreshToken) return;

  const tokenHash = hashToken(rawRefreshToken);
  await prisma.refreshToken.updateMany({
    where: { tokenHash, revokedAt: null },
    data: { revokedAt: new Date() },
  });
};

export const getUserProfile = async (userId: string) => {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      name: true,
      email: true,
      createdAt: true,
      memberships: {
        select: {
          role: true,
          organization: {
            select: { id: true, name: true },
          },
        },
      },
    },
  });

  if (!user) {
    throw new AppError(404, "User not found");
  }

  return user;
};