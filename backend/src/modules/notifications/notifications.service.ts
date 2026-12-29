import { prisma } from "../../db/prisma.js";
import { AppError } from "../auth/auth.service.js";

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
 * Records a notification in PostgreSQL and logs the alert dispatch.
 * Safe to extend with Resend/SMTP/Slack webhooks later.
 */
export const sendIncidentNotification = async (
  incidentId: string,
  eventType: "OPENED" | "RESOLVED" | "ACKNOWLEDGED",
  recipient: string
): Promise<void> => {
  const notification = await prisma.notification.create({
    data: {
      incidentId,
      eventType,
      channel: "EMAIL",
      recipient,
      status: "SENT",
      sentAt: new Date(),
    },
  });

  console.log(
    `[notifications] SENT (${eventType}) to ${recipient} for incident ${incidentId} [id=${notification.id}]`
  );
};

export const listNotifications = async (userId: string) => {
  const organizationId = await getPrimaryOrganizationId(userId);

  return prisma.notification.findMany({
    where: {
      incident: {
        monitor: { organizationId },
      },
    },
    include: {
      incident: {
        select: {
          id: true,
          status: true,
          monitor: {
            select: { id: true, name: true, url: true },
          },
        },
      },
    },
    orderBy: { createdAt: "desc" },
    take: 50,
  });
};