import { db } from "@/server/db";

export type RateLimitResult = {
  allowed: boolean;
  /** Hits left in the current window. */
  remaining: number;
  /** Whole seconds until the oldest hit leaves the window. */
  retryAfterSeconds: number;
};

/**
 * Sliding-window rate limit backed by a table.
 * Every allowed hit writes one row. A request is blocked when the window
 * already holds `limit` rows. Old rows are deleted so the table stays small.
 */
export async function consumeRateLimit(
  bucket: string,
  limit: number,
  windowMs: number,
  now: Date = new Date(),
): Promise<RateLimitResult> {
  const windowStart = new Date(now.getTime() - windowMs);

  // Housekeeping: drop rows that can no longer affect any window.
  await db.rateLimitHit.deleteMany({
    where: { bucket, createdAt: { lt: new Date(now.getTime() - 24 * 60 * 60 * 1000) } },
  });

  const hits = await db.rateLimitHit.findMany({
    where: { bucket, createdAt: { gte: windowStart } },
    orderBy: { createdAt: "asc" },
    select: { createdAt: true },
  });

  if (hits.length >= limit) {
    const oldest = hits[0].createdAt.getTime();
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds: Math.max(1, Math.ceil((oldest + windowMs - now.getTime()) / 1000)),
    };
  }

  // createdAt is written explicitly so a passed-in `now` (used by tests) is honoured.
  await db.rateLimitHit.create({ data: { bucket, createdAt: now } });

  return {
    allowed: true,
    remaining: Math.max(0, limit - hits.length - 1),
    retryAfterSeconds: 0,
  };
}

/** Counts hits without writing one. Use for "how many failures so far". */
export async function countRateLimit(
  bucket: string,
  limit: number,
  windowMs: number,
  now: Date = new Date(),
): Promise<RateLimitResult> {
  const windowStart = new Date(now.getTime() - windowMs);
  const hits = await db.rateLimitHit.findMany({
    where: { bucket, createdAt: { gte: windowStart } },
    orderBy: { createdAt: "asc" },
    select: { createdAt: true },
  });
  const free = Math.max(0, limit - hits.length);
  return {
    allowed: free > 0,
    remaining: free,
    retryAfterSeconds:
      hits.length === 0
        ? 0
        : Math.max(1, Math.ceil((hits[hits.length - 1].createdAt.getTime() + windowMs - now.getTime()) / 1000)),
  };
}

export function minutesUntil(seconds: number): number {
  return Math.max(1, Math.ceil(seconds / 60));
}
