import { describe, expect, it } from "vitest";
import { buildWhere, hasFilters, parseSearchParams } from "@/server/listings/search";

/** Search input comes from a URL, so every rule here is a security rule too. */
describe("search params", () => {
  it("defaults to buying in Pune, newest first, page 1", () => {
    const query = parseSearchParams({});
    expect(query.type).toBe("BUY");
    expect(query.sort).toBe("newest");
    expect(query.page).toBe(1);
    expect(query.type === "BUY" ? "BUY" : "").toBe("BUY");
  });

  it("reads rent and a locality slug", () => {
    const query = parseSearchParams({ type: "rent", locality: "baner" });
    expect(query.type).toBe("RENT");
    expect(query.locality).toBe("baner");
  });

  it("ignores junk numbers and out-of-range pages", () => {
    const query = parseSearchParams({ minPrice: "abc", bedrooms: "99", page: "0" });
    expect(query.minPrice).toBeUndefined();
    expect(query.bedrooms).toBeUndefined();
    expect(query.page).toBe(1);
  });

  it("swaps a reversed price range instead of returning nothing", () => {
    const query = parseSearchParams({ minPrice: "9000000", maxPrice: "1000000" });
    expect(query.minPrice).toBe(1000000);
    expect(query.maxPrice).toBe(9000000);
  });

  it("accepts only known sort keys and furnishing values", () => {
    expect(parseSearchParams({ sort: "drop table" }).sort).toBe("newest");
    expect(parseSearchParams({ furnishing: "GOLD" }).furnishing).toBeUndefined();
    expect(parseSearchParams({ furnishing: "FURNISHED" }).furnishing).toBe("FURNISHED");
  });

  it("takes the first value when a param repeats", () => {
    expect(parseSearchParams({ locality: ["kothrud", "baner"] }).locality).toBe("kothrud");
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

  it("knows when a filter is set", () => {
    expect(hasFilters(parseSearchParams({}))).toBe(false);
    expect(hasFilters(parseSearchParams({ bedrooms: "2" }))).toBe(true);
  });
});
