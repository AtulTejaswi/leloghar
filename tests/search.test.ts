import { describe, expect, it } from "vitest";
import { buildWhere, hasFilters, parseSearchParams, searchFiltersObject, activeFilterChips } from "@/server/listings/search";

/** Search input comes from a URL, so every rule here is a security rule too. */
describe("search params", () => {
  it("defaults to buying in Pune, newest first, page 1", () => {
    const query = parseSearchParams({});
    expect(query.type).toBe("BUY");
    expect(query.sort).toBe("newest");
    expect(query.page).toBe(1);
    expect(query.category).toBe("RESIDENTIAL");
    expect(query.type === "BUY" ? "BUY" : "").toBe("BUY");
  });

  it("reads rent and a locality slug into a list", () => {
    const query = parseSearchParams({ type: "rent", locality: "baner" });
    expect(query.type).toBe("RENT");
    expect(query.localities).toEqual(["baner"]);
  });

  it("reads repeated and comma-separated multi-select values", () => {
    const query = parseSearchParams({
      locality: ["kothrud", "baner"],
      propertyType: "apartment,villa",
      bedrooms: ["2", "3"],
      furnishing: "FURNISHED,SEMI_FURNISHED",
    });
    expect(query.localities).toEqual(["kothrud", "baner"]);
    expect(query.propertyTypes).toEqual(["apartment", "villa"]);
    expect(query.bedrooms).toEqual([2, 3]);
    expect(query.furnishings).toEqual(["FURNISHED", "SEMI_FURNISHED"]);
  });

  it("lifts BHK out of free text and defaults to relevance", () => {
    const query = parseSearchParams({ q: "baner 2bhk" });
    expect(query.q).toBe("baner");
    expect(query.bedrooms).toEqual([2]);
    expect(query.sort).toBe("relevance");
  });

  it("reads Phase 2 filters", () => {
    const query = parseSearchParams({
      category: "commercial",
      facing: "EAST, NORTH",
      bathroomsMin: "2",
      floorMin: "10",
      floorMax: "3",
      maxAge: "5",
      possessionBy: "2027",
      withPhotos: "1",
      amenity: "lift,power-backup",
      areaUnit: "GUNTHA",
    });
    expect(query.category).toBe("COMMERCIAL");
    expect(query.facings).toEqual(["EAST", "NORTH"]);
    expect(query.bathroomsMin).toBe(2);
    expect(query.floorMin).toBe(3); // reversed range is swapped
    expect(query.floorMax).toBe(10);
    expect(query.maxAgeYears).toBe(5);
    expect(query.possessionBy).toBe(2027);
    expect(query.withPhotos).toBe(true);
    expect(query.amenities).toEqual(["lift", "power-backup"]);
    expect(query.areaUnit).toBe("GUNTHA");
  });

  it("ignores junk numbers and out-of-range pages", () => {
    const query = parseSearchParams({ minPrice: "abc", bedrooms: "99", page: "0" });
    expect(query.minPrice).toBeUndefined();
    expect(query.bedrooms).toEqual([]);
    expect(query.page).toBe(1);
  });

  it("swaps a reversed price range instead of returning nothing", () => {
    const query = parseSearchParams({ minPrice: "9000000", maxPrice: "1000000" });
    expect(query.minPrice).toBe(1000000);
    expect(query.maxPrice).toBe(9000000);
  });

  it("accepts only known sort keys and furnishing values", () => {
    expect(parseSearchParams({ sort: "drop table" }).sort).toBe("newest");
    expect(parseSearchParams({ furnishing: "GOLD" }).furnishings).toEqual([]);
    expect(parseSearchParams({ furnishing: "FURNISHED" }).furnishings).toEqual(["FURNISHED"]);
    for (const key of ["psf_asc", "psf_desc", "area_asc", "area_desc", "updated", "relevance"]) {
      expect(parseSearchParams({ sort: key }).sort).toBe(key);
    }
  });

  it("round-trips a filter set through the saved-search map", () => {
    const original = parseSearchParams({
      type: "rent",
      q: "baner",
      locality: "baner,aundh",
      bedrooms: "2,3",
      facing: "EAST",
      withPhotos: "1",
      amenity: "lift",
    });
    const restored = parseSearchParams(searchFiltersObject(original));
    expect(restored.q).toBe(original.q);
    expect(restored.localities).toEqual(original.localities);
    expect(restored.bedrooms).toEqual(original.bedrooms);
    expect(restored.facings).toEqual(original.facings);
    expect(restored.withPhotos).toBe(true);
    expect(restored.amenities).toEqual(original.amenities);
  });
});

describe("search filter", () => {
  it("always limits to published listings in the launch city", () => {
    const where = buildWhere(parseSearchParams({ type: "rent" }));
    expect(where.status).toBe("PUBLISHED");
    expect(where.transactionType).toBe("RENT");
    expect(where.city).toEqual({ name: "Pune" });
  });

  it("only compares areas in the chosen unit", () => {
    const where = buildWhere(parseSearchParams({ areaMin: "500", areaMax: "900", areaUnit: "SQ_M" }));
    expect(where.areaUnit).toBe("SQ_M");
    expect(where.areaValue).toEqual({ gte: 500, lte: 900 });
  });

  it("leaves area alone when no area filter is given", () => {
    const where = buildWhere(parseSearchParams({}));
    expect(where.areaUnit).toBeUndefined();
    expect(where.areaValue).toBeUndefined();
  });

  it("filters posted-by without trusting the browser", () => {
    expect(buildWhere(parseSearchParams({ postedBy: "agent" })).owner).toEqual({ role: "AGENT" });
    expect(buildWhere(parseSearchParams({ postedBy: "owner" })).owner).toEqual({ role: "OWNER" });
  });

  it("reads ready-to-move differently for rent and buy", () => {
    const rent = buildWhere(parseSearchParams({ type: "rent", ready: "1" }));
    expect(rent.possessionStatus).toBeUndefined();
    expect(rent.OR).toBeDefined();

    const buy = buildWhere(parseSearchParams({ type: "buy", ready: "1" }));
    expect(buy.possessionStatus).toBe("READY");
  });

  it("uses exact BHK, with 5 meaning 5 or more", () => {
    expect(buildWhere(parseSearchParams({ bedrooms: "2" })).bedrooms).toBe(2);
    expect(buildWhere(parseSearchParams({ bedrooms: "5" })).bedrooms).toEqual({ gte: 5 });
    const multi = buildWhere(parseSearchParams({ bedrooms: "2,3" }));
    expect(multi.AND).toEqual(
      expect.arrayContaining([{ OR: [{ bedrooms: 2 }, { bedrooms: 3 }] }]),
    );
  });

  it("filters multiple localities and property categories", () => {
    const where = buildWhere(
      parseSearchParams({ localities: "baner,aundh", propertyType: "office,shop", category: "commercial" }),
    );
    expect(where.locality).toEqual({ slug: { in: ["baner", "aundh"] } });
    expect(where.propertyType).toEqual({
      slug: { in: ["office", "shop"] },
      category: "COMMERCIAL",
    });
  });

  it("tokenises free text across title, description, society, locality and type", () => {
    const where = buildWhere(parseSearchParams({ q: "baner 2 BHK" }));
    expect(where.bedrooms).toBe(2);
    expect(where.AND).toEqual(
      expect.arrayContaining([
        {
          OR: expect.arrayContaining([{ locality: { name: { contains: "baner", mode: "insensitive" } } }]),
        },
      ]),
    );
  });

  it("requires every selected amenity and supports Phase 2 filters", () => {
    const where = buildWhere(
      parseSearchParams({
        withPhotos: "1",
        amenity: "lift,power-backup",
        bathroomsMin: "2",
        facing: "EAST",
        maxAge: "5",
        possessionBy: "2027",
      }),
    );
    expect(where.bathrooms).toEqual({ gte: 2 });
    expect(where.facing).toBe("EAST");
    expect(where.ageYears).toEqual({ lte: 5 });
    expect(where.AND).toEqual(
      expect.arrayContaining([
        { photos: { some: { kind: "PHOTO" } } },
        { amenities: { some: { amenity: { slug: "lift" } } } },
        { amenities: { some: { amenity: { slug: "power-backup" } } } },
        {
          OR: [{ possessionYear: { lte: 2027 } }, { possessionStatus: "READY" }],
        },
      ]),
    );
  });

  it("knows when a filter is set", () => {
    expect(hasFilters(parseSearchParams({}))).toBe(false);
    expect(hasFilters(parseSearchParams({ bedrooms: "2" }))).toBe(true);
    expect(hasFilters(parseSearchParams({ q: "baner" }))).toBe(true);
    expect(hasFilters(parseSearchParams({ category: "plot" }))).toBe(true);
  });

  it("builds a removable chip for each selected value", () => {
    const query = parseSearchParams({ locality: "baner,aundh", bedrooms: "2,3" });
    const chips = activeFilterChips(query, {
      localities: [
        { slug: "baner", name: "Baner" },
        { slug: "aundh", name: "Aundh" },
      ],
      propertyTypes: [],
    });
    expect(chips.map((chip) => chip.label)).toEqual(["Baner", "Aundh", "2 BHK", "3 BHK"]);
    expect(chips[0].href).toContain("locality=aundh");
    expect(chips[0].href).not.toContain("baner");
  });
});
