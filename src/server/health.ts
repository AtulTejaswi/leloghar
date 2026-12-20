import { db } from "@/server/db";

export const HEALTH_TIMEOUT_MS = 2500;

export type DatabaseCheck = {
  status: "ok" | "fail";
  latencyMs: number;
};

export type HealthBody = {
  status: "ok" | "error";
  service: "leloghar";
  time: string;
  uptimeSeconds: number;
  checks: {
    database: DatabaseCheck;
  };
};

/** Runs one small query with a hard timeout. Never exposes the database error text. */
export async function checkDatabase(
  query: () => Promise<unknown> = () => db.$queryRaw`SELECT 1`,
  timeoutMs = HEALTH_TIMEOUT_MS,
): Promise<DatabaseCheck> {
  const started = Date.now();
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    await Promise.race([
      query(),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error("health check timed out")), timeoutMs);
      }),
    ]);
    return { status: "ok", latencyMs: Date.now() - started };
  } catch {
    return { status: "fail", latencyMs: Date.now() - started };
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export function buildHealth(database: DatabaseCheck): { statusCode: number; body: HealthBody } {
  const ok = database.status === "ok";
  return {
    statusCode: ok ? 200 : 503,
    body: {
      status: ok ? "ok" : "error",
      service: "leloghar",
      time: new Date().toISOString(),
      uptimeSeconds: Math.round(process.uptime()),
      checks: { database },
    },
  };
}

export async function getHealth(): Promise<{ statusCode: number; body: HealthBody }> {
  return buildHealth(await checkDatabase());
}
