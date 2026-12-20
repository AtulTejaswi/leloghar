import "dotenv/config";
import { afterAll } from "vitest";
import { db } from "@/server/db";
import { hashPassword } from "@/server/auth/password";

/** Every test user gets a unique suffix so runs never collide. */
export function unique(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export const TEST_PASSWORD = "correct-horse-42";

/** Default amenities used by listing-creation tests. */
export const DEFAULT_AMENITIES = [
  { name: "Lift", category: "building" },
  { name: "Covered parking", category: "building" },
  { name: "Open parking", category: "building" },
  { name: "24x7 security", category: "building" },
  { name: "CCTV", category: "building" },
  { name: "Power backup", category: "building" },
  { name: "Water supply 24x7", category: "building" },
  { name: "Gas pipeline", category: "building" },
  { name: "Fire safety", category: "building" },
  { name: "Visitor parking", category: "building" },
  { name: "Gym", category: "society" },
  { name: "Swimming pool", category: "society" },
  { name: "Clubhouse", category: "society" },
  { name: "Children's play area", category: "society" },
  { name: "Garden", category: "society" },
  { name: "Jogging track", category: "society" },
  { name: "Community hall", category: "society" },
  { name: "Rain water harvesting", category: "society" },
  { name: "Sewage treatment plant", category: "society" },
  { name: "Intercom", category: "society" },
  { name: "Lift for goods", category: "building" },
  { name: "Vaastu compliant", category: "flat" },
  { name: "Modular kitchen", category: "flat" },
  { name: "Wardrobes", category: "flat" },
  { name: "Air conditioning", category: "flat" },
  { name: "Geysers", category: "flat" },
  { name: "Balcony", category: "flat" },
  { name: "Servant room", category: "flat" },
  { name: "Study room", category: "flat" },
  { name: "Pooja room", category: "flat" }
];

let amenitiesCreated = false;
/** Creates the default amenity rows once per test run. */
export async function createTestAmenities() {
  if (amenitiesCreated) return;
  for (const a of DEFAULT_AMENITIES) {
    const exists = await db.amenity.findFirst({
      where: { name: a.name, category: a.category },
    });
    if (!exists) {
      await db.amenity.create({
        data: { name: a.name, category: a.category, slug: a.name.toLowerCase().replace(/[^a-z0-9]+/g, "-") },
      });
    }
  }
  amenitiesCreated = true;
}

/** Creates a test user with a unique email and optional role. */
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
  // Enquiry rows point at users with required foreign keys, so delete those first.
  const testUsers = await db.user.findMany({
    where: { OR: [{ email: { startsWith: "test-" } }, { name: { startsWith: "Test " } }] },
    select: { id: true },
  });
  const ids = testUsers.map((user) => user.id);
  if (ids.length > 0) {
    await db.leadNote.deleteMany({
      where: {
        OR: [
          { authorId: { in: ids } },
          { enquiry: { OR: [{ seekerId: { in: ids } }, { providerId: { in: ids } }] } },
        ],
      },
    });
    await db.enquiry.deleteMany({
      where: { OR: [{ seekerId: { in: ids } }, { providerId: { in: ids } }] },
    });
    await db.listing.deleteMany({ where: { ownerId: { in: ids } } });
  }
  await db.auditEvent.deleteMany({
    where: { OR: [{ actorEmail: { startsWith: "test-" } }, { actor: { name: { startsWith: "Test " } } }] },
  });
  await db.emailOutbox.deleteMany({
    where: {
      OR: [
        { toEmail: { startsWith: "test-" } },
        ...(ids.length > 0 ? [{ userId: { in: ids } }] : []),
      ],
    },
  });
  await db.paymentWebhookEvent.deleteMany({ where: { eventId: { startsWith: "test-" } } });
  if (ids.length > 0) await db.user.deleteMany({ where: { id: { in: ids } } });
  await db.rateLimitHit.deleteMany({});
  await db.$disconnect();
});
