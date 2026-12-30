import "dotenv/config";

function readNumber(value: string | undefined, fallback: number): number {
  if (!value) return fallback;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

export const env = {
  nodeEnv: process.env.NODE_ENV ?? "development",
  port: readNumber(process.env.PORT, 4000),
  databaseUrl: process.env.DATABASE_URL ?? "",
  sessionTtlDays: readNumber(process.env.SESSION_TTL_DAYS, 30),
  corsOrigin: process.env.CORS_ORIGIN ?? "*",
} as const;

export function requireDatabaseUrl(): string {
  if (!env.databaseUrl) {
    throw new Error(
      "DATABASE_URL is required. Copy apps/api/.env.example to apps/api/.env and configure PostgreSQL.",
    );
  }
  return env.databaseUrl;
}
