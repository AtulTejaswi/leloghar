import { describe, expect, it } from "vitest";
import { db } from "@/server/db";
import { parseSearchParams, searchListings } from "@/server/listings/search";
import { clearExpiredFeatures } from "@/server/payments/featured";
import { createTestUser, unique } from "./setup";

/** Phase 0: the database invariants that later phases build on. */
describe("Phase 0 foundations", () => {
  it("deletes a user who has enquiries without a foreign-key error", async () => {
    const stamp = unique("fk");
    const owner = await createTestUser({ role: "OWNER" });
    const seeker = await createTestUser({ role: "SEEKER" });
    const listing = await db.listing.create({
      data: {
        ownerId: owner.id,
        title: `Test FK listing ${stamp}`,
        status: "PUBLISHED",
        transactionType: "BUY",
        publishedAt: new Date(),
      },
    });
    const enquiry = await db.enquiry.create({
      data: {
        listingId: listing.id,
        seekerId: seeker.id,
        providerId: owner.id,
        name: "Test Seeker",
        phone: "9876543210",
        message: "Is this still available?",
        consent: true,
      },
    });

    await db.user.delete({ where: { id: seeker.id } });

    const after = await db.enquiry.findUniqueOrThrow({ where: { id: enquiry.id } });
    expect(after.seekerId).toBeNull();
    expect(after.status).toBe("NEW");
  });

  it("allows several entitlements for one user", async () => {
    const stamp = unique("ent");
    const user = await createTestUser({ role: "OWNER" });
    const planA = await db.plan.create({
      data: { name: `Test Ent A ${stamp}`, pricePaise: 10000, quota: 5 },
    });
    const planB = await db.plan.create({
      data: { name: `Test Ent B ${stamp}`, pricePaise: 20000, quota: 3 },
    });

    try {
      await db.entitlement.create({ data: { userId: user.id, planId: planA.id, quota: 5 } });
      await db.entitlement.create({ data: { userId: user.id, planId: planB.id, quota: 3 } });
      const rows = await db.entitlement.findMany({ where: { userId: user.id } });
      expect(rows).toHaveLength(2);
      expect(rows.map((row) => row.used)).toEqual([0, 0]);
    } finally {
      await db.entitlement.deleteMany({ where: { userId: user.id } });
      await db.plan.deleteMany({ where: { id: { in: [planA.id, planB.id] } } });
    }
  });

  it("stores saved-search filters as JSON and reads them back", async () => {
    const stamp = unique("filters");
    const user = await createTestUser();
    const search = await db.savedSearch.create({
      data: { userId: user.id, name: `Test filters ${stamp}`, filters: { type: "rent", bedrooms: "2" } },
    });
    const after = await db.savedSearch.findUniqueOrThrow({ where: { id: search.id } });
    expect(after.filters).toEqual({ type: "rent", bedrooms: "2" });
    await db.user.delete({ where: { id: user.id } });
  });

  it("does not write to listings during search, and keeps active paid placements first", async () => {
    const stamp = unique("readonly");
    const owner = await createTestUser({ role: "OWNER" });
    let city = await db.city.findUnique({ where: { name: "Pune" } });
    let createdCity = false;
    if (!city) {
      city = await db.city.create({ data: { name: "Pune", slug: "pune", state: "Maharashtra" } });
      createdCity = true;
    }
    const expired = await db.listing.create({
      data: {
        ownerId: owner.id,
        cityId: city.id,
        title: `Test expired feature ${stamp}`,
        status: "PUBLISHED",
        transactionType: "RENT",
        publishedAt: new Date(Date.now() - 1000),
        featured: true,
        featuredUntil: new Date(Date.now() - 500),
      },
    });
    const active = await db.listing.create({
      data: {
        ownerId: owner.id,
        cityId: city.id,
        title: `Test active feature ${stamp}`,
        status: "PUBLISHED",
        transactionType: "RENT",
        publishedAt: new Date(Date.now() - 3000),
        featured: true,
        featuredUntil: new Date(Date.now() + 24 * 60 * 60 * 1000),
      },
    });
    const organic = await db.listing.create({
      data: {
        ownerId: owner.id,
        cityId: city.id,
        title: `Test organic ${stamp}`,
        status: "PUBLISHED",
        transactionType: "RENT",
        publishedAt: new Date(Date.now() - 2000),
      },
    });

    try {
      const result = await searchListings(parseSearchParams({ type: "rent" }));
      const ids = result.rows.map((row) => row.id);
      expect(ids.indexOf(active.id)).toBeGreaterThanOrEqual(0);
      expect(ids.indexOf(active.id)).toBeLessThan(ids.indexOf(organic.id));

      // The read path must not clear expired flags; the cleanup job does that.
      const expiredAfterRead = await db.listing.findUniqueOrThrow({ where: { id: expired.id } });
      expect(expiredAfterRead.featured).toBe(true);

      await clearExpiredFeatures();
      const expiredAfterJob = await db.listing.findUniqueOrThrow({ where: { id: expired.id } });
      expect(expiredAfterJob.featured).toBe(false);
    } finally {
      await db.listing.deleteMany({ where: { id: { in: [expired.id, active.id, organic.id] } } });
      if (createdCity) await db.city.deleteMany({ where: { id: city.id } });
      await db.user.delete({ where: { id: owner.id } });
    }
  });
});
