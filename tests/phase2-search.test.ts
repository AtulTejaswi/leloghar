import { describe, expect, it } from "vitest";
import { db } from "@/server/db";
import { createTestUser, unique } from "./setup";
import { areaToSqFt, pricePerSqFtValue } from "@/lib/area";
import { listingMapPoint } from "@/lib/geo";
import { pricePerSqft } from "@/lib/format";
import { parseSearchParams, searchListings, buildWhere } from "@/server/listings/search";
import { GET as suggest } from "@/app/api/search/suggest/route";

describe("Phase 2: search parity", () => {
  it("converts area units and formats price per sq ft", () => {
    expect(areaToSqFt(1, "SQ_FT")).toBe(1);
    expect(areaToSqFt(1, "SQ_M")).toBeCloseTo(10.7639, 3);
    expect(areaToSqFt(1, "SQ_YD")).toBe(9);
    expect(areaToSqFt(1, "GUNTHA")).toBe(1089);
    expect(areaToSqFt(1, "ACRE")).toBe(43560);
    expect(areaToSqFt(1, "HECTARE")).toBeCloseTo(107639.1, 1);
    expect(areaToSqFt(100, null)).toBeNull();
    expect(pricePerSqFtValue(1_000_000, 100, "SQ_M")).toBeCloseTo(929.03, 1);
    expect(pricePerSqft(1_000_000, 100, "SQ_M")).toMatch(/^₹929 \/ sq ft$/);
    expect(pricePerSqft(1_000_000, 1, "GUNTHA")).toMatch(/\/ sq ft$/);
  });

  it("fuzzes map pins near the locality deterministically", () => {
    const locality = { lat: 18.559, lng: 73.7868 };
    const first = listingMapPoint({ id: "listing-a", locality });
    const second = listingMapPoint({ id: "listing-a", locality });
    const other = listingMapPoint({ id: "listing-b", locality });
    expect(first).toEqual(second);
    expect(first).not.toEqual(other);
    expect(first).not.toBeNull();
    expect(Math.abs(first!.lat - locality.lat)).toBeLessThanOrEqual(0.0051);
    expect(Math.abs(first!.lng - locality.lng)).toBeLessThanOrEqual(0.0051);
    // Rounded to 4 decimal places.
    expect(first!.lat * 10_000).toBeCloseTo(Math.round(first!.lat * 10_000), 6);
    expect(listingMapPoint({ id: "no-coords", locality: {} })).toBeNull();
  });

  it("searches, filters, sorts and suggests against real published rows", async () => {
    const stamp = unique("p2");
    const owner = await createTestUser({ role: "OWNER" });
    let city = await db.city.findUnique({ where: { name: "Pune" } });
    let createdCity = false;
    if (!city) {
      city = await db.city.create({ data: { name: "Pune", slug: "pune", state: "Maharashtra" } });
      createdCity = true;
    }
    const locality = await db.locality.create({
      data: {
        cityId: city.id,
        name: `Phase2 Locality ${stamp}`,
        slug: `p2-loc-${stamp}`,
        lat: 18.559,
        lng: 73.7868,
      },
    });
    const apartment = await db.propertyType.create({
      data: { name: `P2 Apartment ${stamp}`, slug: `p2-apartment-${stamp}`, category: "RESIDENTIAL" },
    });
    const office = await db.propertyType.create({
      data: { name: `P2 Office ${stamp}`, slug: `p2-office-${stamp}`, category: "COMMERCIAL", residential: false },
    });
    const plot = await db.propertyType.create({
      data: { name: `P2 Plot ${stamp}`, slug: `p2-plot-${stamp}`, category: "PLOT" },
    });
    const amenity = await db.amenity.create({
      data: { name: `P2 Amenity ${stamp}`, slug: `p2-amenity-${stamp}`, category: "building" },
    });

    const base = {
      ownerId: owner.id,
      cityId: city.id,
      localityId: locality.id,
      status: "PUBLISHED" as const,
      publishedAt: new Date(),
      transactionType: "BUY" as const,
    };
    const aptA = await db.listing.create({
      data: {
        ...base,
        propertyTypeId: apartment.id,
        title: `${stamp} sunny 2 BHK home`,
        description: `${stamp} bright corner flat near the metro`,
        society: `Sunrise Society ${stamp}`,
        price: 8_000_000,
        areaValue: 1000,
        areaUnit: "SQ_FT",
        bedrooms: 2,
        bathrooms: 2,
        floor: 3,
        facing: "EAST",
        furnishing: "FURNISHED",
        ageYears: 2,
        possessionStatus: "READY",
        photos: { create: [{ storageKey: `test/${stamp}.jpg`, width: 1200, height: 900, sizeBytes: 1024 }] },
      },
    });
    const aptB = await db.listing.create({
      data: {
        ...base,
        propertyTypeId: apartment.id,
        title: `${stamp} quiet 3 BHK sea view`,
        description: `${stamp} spacious flat with a balcony`,
        society: `Harbour Society ${stamp}`,
        price: 12_000_000,
        areaValue: 2000,
        areaUnit: "SQ_FT",
        bedrooms: 3,
        bathrooms: 1,
        floor: 5,
        facing: "WEST",
        furnishing: "SEMI_FURNISHED",
        ageYears: 10,
        possessionStatus: "UNDER_CONSTRUCTION",
        possessionYear: 2027,
        amenities: { create: [{ amenityId: amenity.id }] },
      },
    });
    const officeC = await db.listing.create({
      data: {
        ...base,
        propertyTypeId: office.id,
        title: `${stamp} office floor`,
        description: `${stamp} commercial office space`,
        price: 20_000_000,
        areaValue: 1000,
        areaUnit: "SQ_FT",
        bathrooms: 2,
      },
    });
    const plotD = await db.listing.create({
      data: {
        ...base,
        propertyTypeId: plot.id,
        title: `${stamp} corner plot`,
        description: `${stamp} land parcel with road access`,
        price: 10_900_000,
        areaValue: 1,
        areaUnit: "GUNTHA",
      },
    });
    const draftE = await db.listing.create({
      data: {
        ...base,
        status: "DRAFT",
        propertyTypeId: apartment.id,
        title: `${stamp} secret draft`,
        description: `${stamp} should never be found`,
      },
    });

    const ids = async (params: Record<string, string>) => {
      const result = await searchListings(parseSearchParams(params));
      return { ids: result.rows.map((row) => row.id), total: result.total, rows: result.rows };
    };

    try {
      // Free text token search and BHK extraction.
      const text = await ids({ q: `${stamp} sunny 2BHK` });
      expect(text.ids).toEqual([aptA.id]);

      // Residential category hides commercial and plots; drafts are never returned.
      const residential = await ids({ q: stamp });
      expect(residential.ids.sort()).toEqual([aptA.id, aptB.id].sort());
      expect(residential.ids).not.toContain(officeC.id);
      expect(residential.ids).not.toContain(draftE.id);

      // Commercial and plot switches.
      expect((await ids({ q: stamp, category: "commercial" })).ids).toEqual([officeC.id]);
      const plots = await ids({ q: stamp, category: "plot" });
      expect(plots.ids).toEqual([plotD.id]);

      // Multi-select BHK and exact semantics (2 is not 2+ by itself beyond exact).
      const multiBhk = await ids({ q: stamp, bedrooms: "2,3" });
      expect(multiBhk.ids.sort()).toEqual([aptA.id, aptB.id].sort());

      // Sorts.
      expect((await ids({ q: stamp, sort: "psf_asc" })).ids).toEqual([aptB.id, aptA.id]);
      expect((await ids({ q: stamp, sort: "area_desc" })).ids).toEqual([aptB.id, aptA.id]);
      expect((await ids({ q: stamp, sort: "price_asc" })).ids).toEqual([aptA.id, aptB.id]);

      // Photo and amenity filters.
      expect((await ids({ q: stamp, withPhotos: "1" })).ids).toEqual([aptA.id]);
      expect((await ids({ q: stamp, amenity: amenity.slug })).ids).toEqual([aptB.id]);

      // Facing, bathrooms, floor, age and possession-by.
      expect((await ids({ q: stamp, facing: "EAST" })).ids).toEqual([aptA.id]);
      expect((await ids({ q: stamp, bathroomsMin: "2" })).ids).toEqual([aptA.id]);
      expect((await ids({ q: stamp, floorMin: "4" })).ids).toEqual([aptB.id]);
      expect((await ids({ q: stamp, maxAge: "5" })).ids).toEqual([aptA.id]);
      expect((await ids({ q: stamp, possessionBy: "2026" })).ids).toEqual([aptA.id]);

      // Area filter with the new guntha unit.
      const guntha = await ids({ q: stamp, category: "plot", areaUnit: "GUNTHA", areaMin: "1", areaMax: "2" });
      expect(guntha.ids).toEqual([plotD.id]);

      // Map coordinates fall back to the locality centre.
      expect(listingMapPoint({ id: aptA.id, locality })).not.toBeNull();

      // Multi-value chips and URL helpers keep both values in the query string.
      const multiWhere = buildWhere(parseSearchParams({ localities: `${locality.slug}`, bedrooms: "2" }));
      expect(multiWhere.locality).toEqual({ slug: locality.slug });

      // Autosuggest: locality by name and society by published listing.
      const localityResponse = await suggest(
        new Request(`http://localhost/api/search/suggest?q=${encodeURIComponent(locality.name)}&type=buy`),
      );
      const localityJson = (await localityResponse.json()) as {
        suggestions: { type: string; label: string; href: string }[];
      };
      expect(localityJson.suggestions.some((s) => s.type === "locality" && s.label === locality.name)).toBe(true);

      const societyResponse = await suggest(
        new Request(`http://localhost/api/search/suggest?q=${encodeURIComponent(`Sunrise Society ${stamp}`)}&type=rent`),
      );
      const societyJson = (await societyResponse.json()) as {
        suggestions: { type: string; label: string; href: string }[];
      };
      const society = societyJson.suggestions.find((s) => s.label === `Sunrise Society ${stamp}`);
      expect(society?.type).toBe("society");
      expect(society?.href).toContain("type=rent");
      expect(society?.href).not.toContain(draftE.id);
    } finally {
      await db.listing.deleteMany({
        where: { id: { in: [aptA.id, aptB.id, officeC.id, plotD.id, draftE.id] } },
      });
      await db.amenity.deleteMany({ where: { id: amenity.id } });
      await db.locality.deleteMany({ where: { id: locality.id } });
      await db.propertyType.deleteMany({ where: { id: { in: [apartment.id, office.id, plot.id] } } });
      if (createdCity) await db.city.deleteMany({ where: { id: city.id } });
      await db.user.delete({ where: { id: owner.id } });
    }
  });
});
