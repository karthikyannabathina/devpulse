import dotenv from "dotenv";

dotenv.config();

const parsePort = (value: string | undefined): number => {
  const port = Number(value ?? 4000);
  if (!Number.isInteger(port) || port <= 0 || port > 65535) {
    throw new Error(`Invalid PORT environment variable: ${value}`);
  }
  return port;
};

export const env = {
  nodeEnv: process.env.NODE_ENV ?? "development",
  port: parsePort(process.env.PORT),
  databaseUrl: process.env.DATABASE_URL ?? "postgresql://devpulse:devpulse_dev_password@localhost:5432/devpulse?schema=public",
  redisUrl: process.env.REDIS_URL ?? "redis://localhost:6379",
} as const;