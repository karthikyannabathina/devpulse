import { prisma } from "../../db/prisma.js";

const buildSummary = (
  errorCategory: string | null,
  statusCode: number | null,
  url: string
): { summary: string; rootCause: string; recommendation: string } => {
  switch (errorCategory) {
    case "TIMEOUT":
      return {
        summary: `Target ${url} stopped responding before the configured timeout.`,
        rootCause: "Server overload, slow database query, or upstream network stall.",
        recommendation:
          "Check server CPU/memory, slow query logs, and any recent deployments affecting request latency.",
      };
    case "DNS_ERROR":
      return {
        summary: `DNS lookup failed for ${url}.`,
        rootCause: "Expired domain, misconfigured DNS record, or resolver outage.",
        recommendation:
          "Verify A/CNAME records, domain expiration status, and DNS propagation.",
      };
    case "CONNECTION_REFUSED":
      return {
        summary: `Connection was refused by ${url}.`,
        rootCause: "Application process crashed, container stopped, or firewall blocked the port.",
        recommendation:
          "Inspect service/container health, restart logs, and reverse-proxy routing rules.",
      };
    case "UNEXPECTED_STATUS":
      return {
        summary: `Target ${url} returned unexpected HTTP status ${statusCode ?? "unknown"}.`,
        rootCause:
          statusCode && statusCode >= 500
            ? "Application-level 5xx error or failing downstream dependency."
            : "Route mismatch, authentication change, or redirect configuration issue.",
        recommendation:
          "Review application error logs around the incident start time and verify expected status code settings.",
      };
    default:
      return {
        summary: `Monitor checks failed for ${url}.`,
        rootCause: "Unclassified network or origin error.",
        recommendation:
          "Inspect recent MonitorCheck records and test the endpoint directly with curl.",
      };
  }
};

export const generateIncidentAnalysis = async (
  incidentId: string,
  monitorUrl: string,
  errorCategory: string | null,
  statusCode: number | null
): Promise<void> => {
  const { summary, rootCause, recommendation } = buildSummary(
    errorCategory,
    statusCode,
    monitorUrl
  );

  await prisma.aIAnalysis.create({
    data: {
      incidentId,
      status: "COMPLETED",
      summary,
      possibleCauses: [rootCause],
      recommendedChecks: [recommendation],
      confidence: "MEDIUM",
      evidence: {
        url: monitorUrl,
        errorCategory,
        statusCode,
      },
      provider: "devpulse-heuristic",
      model: "devpulse-heuristic-v1",
      promptVersion: "1.0",
    },
  });

  console.log(`[ai] Generated root-cause analysis for incident ${incidentId}`);
};