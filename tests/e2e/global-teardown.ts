import "dotenv/config";
import { existsSync, readFileSync, rmSync } from "node:fs";
import path from "node:path";
import { PrismaClient } from "@prisma/client";

/** Removes the browser-test rows and the fixture file. */
export default async function globalTeardown() {
  const file = path.join(process.cwd(), "tests", "e2e", ".fixtures.json");
  if (!existsSync(file)) return;

  const data = JSON.parse(readFileSync(file, "utf8")) as { listingId: string; userId: string };
  const db = new PrismaClient();
  try {
    await db.listing.deleteMany({ where: { id: data.listingId } });
    await db.user.deleteMany({ where: { id: data.userId } });
    await db.rateLimitHit.deleteMany({ where: { bucket: { startsWith: "login-ip:127.0.0.1" } } });
  } finally {
    await db.$disconnect();
    rmSync(file, { force: true });
  }
}
