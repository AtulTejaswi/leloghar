import "dotenv/config";
import { afterAll } from "vitest";
import { db } from "@/server/db";
import { hashPassword } from "@/server/auth/password";

/** Every test user gets a unique suffix so runs never collide. */
export function unique(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export const TEST_PASSWORD = "correct-horse-42";

export async function createTestUser(
  overrides: { email?: string | null; phone?: string | null; role?: "SEEKER" | "OWNER" | "AGENT" | "ADMIN" } = {},
) {
  return db.user.create({
    data: {
      name: "Test User",
      email: overrides.email === null ? null : (overrides.email ?? `${unique("test")}@example.com`),
      phone: overrides.phone ?? null,
      passwordHash: await hashPassword(TEST_PASSWORD),
      role: overrides.role ?? "SEEKER",
    },
  });
}

afterAll(async () => {
  // Remove every row these tests made. Test data never outlives a run.
  // Audit rows are append only in the product, so the test database cleans them here.
  await db.auditEvent.deleteMany({ where: { OR: [{ actorEmail: { startsWith: "test-" } }, { actor: { name: "Test User" } }] } });
  await db.user.deleteMany({ where: { email: { startsWith: "test-" } } });
  await db.user.deleteMany({ where: { name: "Test User" } });
  await db.rateLimitHit.deleteMany({});
  await db.$disconnect();
});
