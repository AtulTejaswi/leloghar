import { describe, expect, it } from "vitest";
import { listingDraftSchema, publishProblems } from "@/server/listings/schema";

const complete = {
  transactionType: "BUY" as const,
  propertyTypeId: "type_1",
  cityId: "city_1",
  localityId: "loc_1",
  title: "3 BHK apartment in Baner with parking",
  description: "Close to the market and the school. Covered parking, lift, 24x7 water and a small garden.",
  price: 12500000,
  pricePeriod: null,
  areaValue: 1240,
  areaType: "CARPET" as const,
  areaUnit: "SQ_FT" as const,
  photoCount: 5,
  isPlot: false,
  status: "DRAFT" as const,
};

describe("draft validation", () => {
  it("accepts an almost empty draft", () => {
    const result = listingDraftSchema.safeParse({ transactionType: "BUY" });
    expect(result.success).toBe(true);
  });

  it("turns blank strings into empty values", () => {
    const result = listingDraftSchema.safeParse({ price: "", bedrooms: "", title: "  " });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.price).toBeUndefined();
      expect(result.data.bedrooms).toBeUndefined();
      // Text is trimmed, so spaces alone become an empty string, not a value.
      expect(result.data.title).toBe("");
    }
  });

  it("rejects a price that is not a whole number", () => {
    expect(listingDraftSchema.safeParse({ price: "12.5" }).success).toBe(false);
  });

  it("rejects an area above the allowed range", () => {
    expect(listingDraftSchema.safeParse({ areaValue: "2000000" }).success).toBe(false);
  });

  it("rejects an unknown area type", () => {
    expect(listingDraftSchema.safeParse({ areaType: "GARDEN" }).success).toBe(false);
  });

  it("accepts a date in the browser format", () => {
    const result = listingDraftSchema.safeParse({ availableFrom: "2027-01-15" });
    expect(result.success).toBe(true);
  });
});

describe("submit checks", () => {
  it("passes a complete listing", () => {
    expect(publishProblems(complete)).toEqual([]);
  });

  it("asks for a rent period only for rent", () => {
    const rent = { ...complete, transactionType: "RENT" as const, pricePeriod: null };
    expect(publishProblems(rent)).toContain("Choose whether the rent is per month or per year.");
    expect(publishProblems({ ...rent, pricePeriod: "MONTH" })).toEqual([]);
  });

  it("needs at least one photo", () => {
    expect(publishProblems({ ...complete, photoCount: 0 })).toContain("Add at least one photo.");
  });

  it("needs a longer title and description", () => {
    const problems = publishProblems({ ...complete, title: "Flat", description: "Nice" });
    expect(problems).toContain("Write a title of at least 10 characters.");
    expect(problems).toContain("Write a description of at least 40 characters.");
  });

  it("keeps plots on plot area", () => {
    const plot = { ...complete, isPlot: true, areaType: "CARPET" as const };
    expect(publishProblems(plot)).toContain("A plot should use plot area.");
    expect(publishProblems({ ...plot, areaType: "PLOT" as const })).toEqual([]);
  });

  it("does not let a flat claim plot area", () => {
    expect(publishProblems({ ...complete, areaType: "PLOT" as const })).toContain(
      "Plot area is only for plots.",
    );
  });

  it("needs a price above zero", () => {
    expect(publishProblems({ ...complete, price: 0 })).toContain("Enter a price above zero.");
  });

  it("lists every missing piece at once", () => {
    const empty = {
      transactionType: null,
      propertyTypeId: null,
      cityId: null,
      localityId: null,
      title: "",
      description: "",
      price: null,
      pricePeriod: null,
      areaValue: null,
      areaType: null,
      areaUnit: null,
      photoCount: 0,
      isPlot: false,
      status: "DRAFT" as const,
    };
    expect(publishProblems(empty).length).toBeGreaterThanOrEqual(6);
  });
});
