import { prisma } from "../../db/prisma.js";
import { AppError } from "../auth/auth.service.js";
import { sendIncidentNotification } from "../notifications/notifications.service.js";
import { generateIncidentAnalysis } from "../ai/aiAnalysis.service.js";

const FAILURE_THRESHOLD = 3;
const RECOVERY_THRESHOLD = 2;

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

/**
 * Evaluates the most recent checks for a monitor after a new MonitorCheck is saved.
 * - Opens an Incident after 3 consecutive failures (if no active incident exists).
 * - Resolves the active Incident after 2 consecutive successes.
 */
export const evaluateMonitorIncident = async (
  monitorId: string,
  latestSuccess: boolean,
  errorCategory: string | null
): Promise<void> => {
  const activeIncident = await prisma.incident.findFirst({
    where: {
      monitorId,
      status: { in: ["OPEN", "ACKNOWLEDGED"] },
    },
    select: { id: true, status: true },
  });

  if (!latestSuccess && !activeIncident) {
    const recentChecks = await prisma.monitorCheck.findMany({
      where: { monitorId },
      orderBy: { checkedAt: "desc" },
      take: FAILURE_THRESHOLD,
      select: { success: true },
    });

    const hitFailureThreshold =
      recentChecks.length === FAILURE_THRESHOLD &&
      recentChecks.every((c) => !c.success);

    if (hitFailureThreshold) {
      let createdIncidentId: string | null = null;

      try {
        await prisma.$transaction(async (tx) => {
          const incident = await tx.incident.create({
            data: {
              monitorId,
              status: "OPEN",
            },
          });

          createdIncidentId = incident.id;

          await tx.incidentEvent.create({
            data: {
              incidentId: incident.id,
              eventType: "OPENED",
              metadata: {
                message: `Opened automatically after ${FAILURE_THRESHOLD} consecutive failed checks${
                  errorCategory ? ` (${errorCategory})` : ""
                }.`,
              },
            },
          });
        });

        console.log(
          `[incidents] OPENED incident for monitor ${monitorId} (${FAILURE_THRESHOLD} consecutive failures)`
        );

        if (createdIncidentId) {
          const monitorInfo = await prisma.monitor.findUnique({
            where: { id: monitorId },
            select: { url: true },
          });

          const recentCheck = await prisma.monitorCheck.findFirst({
            where: { monitorId },
            orderBy: { checkedAt: "desc" },
            select: { statusCode: true },
          });

          await sendIncidentNotification(
            createdIncidentId,
            "OPENED",
            "oncall@devpulse.local"
          );

          await generateIncidentAnalysis(
            createdIncidentId,
            monitorInfo?.url ?? "unknown",
            errorCategory,
            recentCheck?.statusCode ?? null
          );
        }
      } catch (err) {
        // If two concurrent worker jobs race, our partial unique index prevents duplicates.
        if (
          typeof err === "object" &&
          err !== null &&
          "code" in err &&
          err.code === "P2002"
        ) {
          return;
        }
        throw err;
      }
    }
    return;
  }

  if (latestSuccess && activeIncident) {
    const recentChecks = await prisma.monitorCheck.findMany({
      where: { monitorId },
      orderBy: { checkedAt: "desc" },
      take: RECOVERY_THRESHOLD,
      select: { success: true },
    });

    const hitRecoveryThreshold =
      recentChecks.length === RECOVERY_THRESHOLD &&
      recentChecks.every((c) => c.success);

    if (hitRecoveryThreshold) {
      await prisma.$transaction(async (tx) => {
        await tx.incident.update({
          where: { id: activeIncident.id },
          data: {
            status: "RESOLVED",
            resolvedAt: new Date(),
          },
        });

        await tx.incidentEvent.create({
          data: {
            incidentId: activeIncident.id,
            eventType: "RESOLVED",
            metadata: {
              message: `Resolved automatically after ${RECOVERY_THRESHOLD} consecutive successful checks.`,
            },
          },
        });
      });

      console.log(
        `[incidents] RESOLVED incident ${activeIncident.id} for monitor ${monitorId}`
      );

      await sendIncidentNotification(
        activeIncident.id,
        "RESOLVED",
        "oncall@devpulse.local"
      );
    }
  }
};

export const listIncidents = async (userId: string) => {
  const organizationId = await getPrimaryOrganizationId(userId);

  return prisma.incident.findMany({
    where: {
      monitor: { organizationId },
    },
    include: {
      monitor: {
        select: { id: true, name: true, url: true },
      },
    },
    orderBy: { createdAt: "desc" },
  });
};

export const getIncidentById = async (userId: string, incidentId: string) => {
  const organizationId = await getPrimaryOrganizationId(userId);

  const incident = await prisma.incident.findFirst({
    where: {
      id: incidentId,
      monitor: { organizationId },
    },
    include: {
      monitor: {
        select: { id: true, name: true, url: true },
      },
      events: {
        orderBy: { createdAt: "asc" },
      },
      aiAnalyses: {
        orderBy: { createdAt: "desc" },
      },
      notifications: {
        orderBy: { createdAt: "desc" },
      },
    },
  });

  if (!incident) {
    throw new AppError(404, "Incident not found");
  }

  return incident;
};

export const acknowledgeIncident = async (
  userId: string,
  incidentId: string
) => {
  const organizationId = await getPrimaryOrganizationId(userId);

  const existing = await prisma.incident.findFirst({
    where: {
      id: incidentId,
      monitor: { organizationId },
    },
    select: { id: true, status: true },
  });

  if (!existing) {
    throw new AppError(404, "Incident not found");
  }

  if (existing.status === "RESOLVED") {
    throw new AppError(409, "Cannot acknowledge a resolved incident");
  }

  return prisma.$transaction(async (tx) => {
    const updated = await tx.incident.update({
      where: { id: existing.id },
      data: {
        status: "ACKNOWLEDGED",
        acknowledgedAt: new Date(),
      },
    });

    await tx.incidentEvent.create({
      data: {
        incidentId: existing.id,
        eventType: "ACKNOWLEDGED",
        metadata: {
          message: "Incident acknowledged by user.",
        },
      },
    });

    return updated;
  });
};

export const resolveIncident = async (userId: string, incidentId: string) => {
  const organizationId = await getPrimaryOrganizationId(userId);

  const existing = await prisma.incident.findFirst({
    where: {
      id: incidentId,
      monitor: { organizationId },
    },
    select: { id: true, status: true },
  });

  if (!existing) {
    throw new AppError(404, "Incident not found");
  }

  if (existing.status === "RESOLVED") {
    throw new AppError(409, "Incident is already resolved");
  }

  return prisma.$transaction(async (tx) => {
    const updated = await tx.incident.update({
      where: { id: existing.id },
      data: {
        status: "RESOLVED",
        resolvedAt: new Date(),
      },
    });

    await tx.incidentEvent.create({
      data: {
        incidentId: existing.id,
        eventType: "RESOLVED",
        metadata: {
          message: "Incident resolved manually by user.",
        },
      },
    });

    return updated;
  });
};