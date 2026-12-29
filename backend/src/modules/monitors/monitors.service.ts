import { prisma } from "../../db/prisma.js";
import { AppError } from "../auth/auth.service.js";
import type {
  CreateMonitorInput,
  UpdateMonitorInput,
} from "./monitors.schema.js";

const getPrimaryOrganizationId = async (userId: string): Promise<string> => {
  const membership = await prisma.organizationMember.findFirst({
    where: { userId },
    orderBy: { createdAt: "asc" },
    select: { organizationId: true },
  });

  if (!membership) {
    throw new AppError(404, "No organization found for this user");
  }

  return membership.organizationId;
};

export const createMonitor = async (
  userId: string,
  input: CreateMonitorInput
) => {
  const organizationId = await getPrimaryOrganizationId(userId);

  return prisma.monitor.create({
    data: {
      organizationId,
      name: input.name,
      url: input.url,
      method: "GET",
      intervalSeconds: input.intervalSeconds,
      timeoutMs: input.timeoutMs,
      expectedStatusCode: input.expectedStatusCode,
      isActive: input.isActive,
    },
  });
};

export const listMonitors = async (userId: string) => {
  const organizationId = await getPrimaryOrganizationId(userId);

  return prisma.monitor.findMany({
    where: { organizationId },
    orderBy: { createdAt: "desc" },
  });
};

export const getMonitorById = async (userId: string, monitorId: string) => {
  const organizationId = await getPrimaryOrganizationId(userId);

  const monitor = await prisma.monitor.findFirst({
    where: {
      id: monitorId,
      organizationId,
    },
  });

  if (!monitor) {
    throw new AppError(404, "Monitor not found");
  }

  return monitor;
};

export const updateMonitor = async (
  userId: string,
  monitorId: string,
  input: UpdateMonitorInput
) => {
  const organizationId = await getPrimaryOrganizationId(userId);

  const existing = await prisma.monitor.findFirst({
    where: { id: monitorId, organizationId },
    select: { id: true },
  });

  if (!existing) {
    throw new AppError(404, "Monitor not found");
  }

  return prisma.monitor.update({
    where: { id: existing.id },
    data: input,
  });
};

export const deleteMonitor = async (userId: string, monitorId: string) => {
  const organizationId = await getPrimaryOrganizationId(userId);

  const existing = await prisma.monitor.findFirst({
    where: { id: monitorId, organizationId },
    select: { id: true },
  });

  if (!existing) {
    throw new AppError(404, "Monitor not found");
  }

  await prisma.monitor.delete({ where: { id: existing.id } });
};