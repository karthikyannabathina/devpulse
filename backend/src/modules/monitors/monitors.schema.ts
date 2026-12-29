import { z } from "zod";
import net from "node:net";

const BLOCKED_HOSTNAMES = new Set([
  "localhost",
  "127.0.0.1",
  "0.0.0.0",
  "::1",
  "metadata.google.internal",
]);

const isPrivateIPv4 = (ip: string): boolean => {
  const parts = ip.split(".").map(Number);
  if (parts.length !== 4 || parts.some((p) => Number.isNaN(p))) return false;
  const [a, b] = parts;

  if (a === 10) return true; // 10.0.0.0/8
  if (a === 127) return true; // 127.0.0.0/8 loopback
  if (a === 0) return true; // 0.0.0.0/8
  if (a === 169 && b === 254) return true; // 169.254.0.0/16 link-local / cloud metadata
  if (a === 172 && b !== undefined && b >= 16 && b <= 31) return true; // 172.16.0.0/12
  if (a === 192 && b === 168) return true; // 192.168.0.0/16
  return false;
};

const isSafePublicUrl = (rawUrl: string): boolean => {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return false;
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    return false;
  }

  const hostname = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, "");

  if (BLOCKED_HOSTNAMES.has(hostname) || hostname.endsWith(".local")) {
    return false;
  }

  if (net.isIPv4(hostname) && isPrivateIPv4(hostname)) {
    return false;
  }

  if (net.isIPv6(hostname)) {
    if (
      hostname === "::1" ||
      hostname.startsWith("fc") ||
      hostname.startsWith("fd") ||
      hostname.startsWith("fe80")
    ) {
      return false;
    }
  }

  return true;
};

const safeUrlSchema = z
  .string()
  .trim()
  .url("Must be a valid URL")
  .max(2048)
  .refine(isSafePublicUrl, {
    message:
      "URL must be a public http:// or https:// address (private/local addresses are blocked)",
  });

export const createMonitorSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(100),
  url: safeUrlSchema,
  intervalSeconds: z
    .number()
    .int()
    .min(30, "Minimum interval is 30 seconds")
    .max(3600, "Maximum interval is 3600 seconds")
    .default(60),
  timeoutMs: z
    .number()
    .int()
    .min(1000, "Minimum timeout is 1000ms")
    .max(30000, "Maximum timeout is 30000ms")
    .default(5000),
  expectedStatusCode: z.number().int().min(100).max(599).default(200),
  isActive: z.boolean().default(true),
});

export const updateMonitorSchema = createMonitorSchema.partial();

export type CreateMonitorInput = z.infer<typeof createMonitorSchema>;
export type UpdateMonitorInput = z.infer<typeof updateMonitorSchema>;