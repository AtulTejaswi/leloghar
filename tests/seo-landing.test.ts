import { describe, expect, it } from "vitest";
import { db } from "@/server/db";
import { createTestUser, unique } from "./setup";
import {
  LANDING_MIN_LISTINGS,
  footerLandingLinks,
  getLandingInventory,
  resolveLanding,
} from "@/server/listings/landing";
import sitemap from "@/app/sitemap";
import robots from "@/app/robots";

describe("Phase 1: SEO landing pages", () => {
  it("resolves city, locality, BHK, budget and property-type landings", async () => {
    const stamp = unique("landing");
    const owner = await createTestUser({ role: "OWNER" });
    let city = await db.city.findUnique({ where: { name: "Pune" } });
    let createdCity = false;
    if (!city) {
      city = await db.city.create({ data: { name: "Pune", slug: "pune", state: "Maharashtra" } });
      createdCity = true;
    }
    const locality = await db.locality.create({
      data: { cityId: city.id, name: `Test Locality ${stamp}`, slug: `test-locality-${stamp}`, about: "A quiet test neighbourhood." },
    });
    const propertyType = await db.propertyType.create({
      data: { name: `Test Type ${stamp}`, slug: `test-type-${stamp}`, residential: true },
    });

    const published = await db.listing.create({
      data: {
        ownerId: owner.id,
        cityId: city.id,
        localityId: locality.id,
        propertyTypeId: propertyType.id,
        title: `Test landing listing ${stamp}`,
        status: "PUBLISHED",
        transactionType: "RENT",
        bedrooms: 2,
        price: 25_000,
        pricePeriod: "MONTH",
        publishedAt: new Date(),
      },
    });
    const draft = await db.listing.create({
      data: {
        ownerId: owner.id,
        cityId: city.id,
        localityId: locality.id,
        propertyTypeId: propertyType.id,
        title: `Test draft landing listing ${stamp}`,
        status: "DRAFT",
        transactionType: "RENT",
        bedrooms: 2,
      },
    });

    try {
      const cityLanding = await resolveLanding("pune", ["flats-for-sale"]);
      expect(cityLanding?.kind).toBe("city");
      expect(cityLanding?.deal).toBe("BUY");
      expect(cityLanding?.query.type).toBe("BUY");

      const localityLanding = await resolveLanding("pune", [locality.slug, "flats-for-rent"]);
      expect(localityLanding?.kind).toBe("locality");
      expect(localityLanding?.deal).toBe("RENT");
      expect(localityLanding?.intro).toBe("A quiet test neighbourhood.");
      expect(localityLanding?.query.localities).toEqual([locality.slug]);

      const bhk = await resolveLanding("pune", [locality.slug, "2-bhk-flats-for-rent"]);
      expect(bhk?.kind).toBe("locality-bhk");
      expect(bhk?.bedrooms).toBe(2);
      expect(bhk?.query.bedrooms).toEqual([2]);
      expect(bhk?.canonicalPath).toBe(`/pune/${locality.slug}/2-bhk-flats-for-rent`);

      const budget = await resolveLanding("pune", ["under-50-lakh-flats-for-sale"]);
      expect(budget?.kind).toBe("budget");
      expect(budget?.query.maxPrice).toBe(5_000_000);

      const typeLanding = await resolveLanding("pune", [`${propertyType.slug}-for-sale`]);
      expect(typeLanding?.kind).toBe("property-type");
      expect(typeLanding?.query.propertyTypes).toEqual([propertyType.slug]);

      expect(await resolveLanding("pune", ["does-not-exist"])).toBeNull();
      expect(await resolveLanding("mumbai", ["flats-for-sale"])).toBeNull();

      const inventory = await getLandingInventory();
      const row = inventory.localities.find((item) => item.slug === locality.slug);
      expect(row?.rent).toBe(1); // draft is not counted
      expect(row?.bhk.RENT[2]).toBe(1);
      expect(inventory.totals.RENT).toBeGreaterThanOrEqual(1);
      expect(LANDING_MIN_LISTINGS).toBeGreaterThanOrEqual(1);

      const links = await footerLandingLinks();
      expect(links.cityLinks.some((link) => link.href === "/pune/flats-for-rent")).toBe(true);
      expect(links.localityLinks.length).toBeGreaterThan(0);

      const entries = await sitemap();
      const urls = entries.map((entry) => entry.url);
      expect(urls.some((url) => url.endsWith(`/property/${published.id}`))).toBe(true);
      expect(urls.some((url) => url.endsWith(`/property/${draft.id}`))).toBe(false);
      expect(urls.some((url) => url.endsWith(`/${locality.slug}/2-bhk-flats-for-rent`))).toBe(true);

      const robotsRules = robots();
      const rules = Array.isArray(robotsRules.rules) ? robotsRules.rules : [robotsRules.rules];
      const disallow = Array.isArray(rules[0].disallow) ? rules[0].disallow : [rules[0].disallow];
      expect(disallow).toContain("/dashboard/");
      expect(String(robotsRules.sitemap)).toMatch(/\/sitemap\.xml$/);
    } finally {
      await db.listing.deleteMany({ where: { id: { in: [published.id, draft.id] } } });
      await db.locality.deleteMany({ where: { id: locality.id } });
      await db.propertyType.deleteMany({ where: { id: propertyType.id } });
      if (createdCity) await db.city.deleteMany({ where: { id: city.id } });
      await db.user.delete({ where: { id: owner.id } });
    }
  });
});
