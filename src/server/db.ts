import { PrismaClient } from "@prisma/client";

/**
 * Next.js reloads modules during development. Without the global cache,
 * every reload would open a new connection pool until Postgres refuses.
 */
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const db =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
  });

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = db;
