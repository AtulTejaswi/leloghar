import { z } from "zod";
import type { AreaType, AreaUnit, ListingStatus } from "@prisma/client";
import { reraNumberSchema } from "@/lib/rera";

/**
 * One set of field rules, used by the form, the autosave route and the submit action.
 * Drafts are lenient: you may save step 1 and stop. Submit runs the strict checks below.
 */

const empty = (value: unknown) => (value === "" || value === null || value === undefined ? undefined : value);

const int = (min: number, max: number, message?: string) =>
  z.preprocess(
    empty,
    z.coerce
      .number({ message: message ?? "Enter a number" })
      .int(message ?? "Enter a whole number")
      .min(min, message ?? `Must be at least ${min}`)
      .max(max, message ?? `Must be at most ${max}`)
      .optional(),
  );

const text = (max: number) =>
  z.preprocess(empty, z.string().trim().max(max, `Keep it under ${max} characters`).optional());

const date = z.preprocess(empty, z.coerce.date().optional());

export const listingDraftSchema = z.object({
  transactionType: z.preprocess(empty, z.enum(["BUY", "RENT"]).optional()),
  propertyTypeId: text(40),
  cityId: text(40),
  localityId: text(40),
  society: text(120),
  title: text(120),
  description: text(4000),
  reraNumber: reraNumberSchema,

  price: int(0, 100_000_000_000, "Enter a price in rupees"),
  pricePeriod: z.preprocess(empty, z.enum(["MONTH", "YEAR"]).optional()),
  deposit: int(0, 100_000_000_000),
  maintenance: int(0, 10_000_000),
  maintenanceIncluded: z.coerce.boolean().optional().default(false),
  negotiable: z.coerce.boolean().optional().default(false),

  areaValue: int(1, 1_000_000, "Enter the area"),
  areaType: z.preprocess(empty, z.enum(["CARPET", "BUILT_UP", "SUPER_BUILT_UP", "PLOT"]).optional()),
  areaUnit: z.preprocess(empty, z.enum(["SQ_FT", "SQ_M", "SQ_YD", "GUNTHA", "ACRE", "HECTARE"]).optional()),

  bedrooms: int(0, 20),
  bathrooms: int(0, 20),
  balconies: int(0, 10),
  floor: int(0, 200),
  totalFloors: int(1, 200),

  furnishing: z.preprocess(empty, z.enum(["UNFURNISHED", "SEMI_FURNISHED", "FURNISHED"]).optional()),
  availableFrom: date,
  possessionStatus: z.preprocess(empty, z.enum(["READY", "UNDER_CONSTRUCTION"]).optional()),
  possessionYear: int(2000, 2100),
  ageYears: int(0, 100),
  facing: z.preprocess(
    empty,
    z
      .enum(["EAST", "WEST", "NORTH", "SOUTH", "NORTH_EAST", "NORTH_WEST", "SOUTH_EAST", "SOUTH_WEST"])
      .optional(),
  ),

  // Phase 4: property depth
  ownership: z.preprocess(empty, z.enum(["FREEHOLD", "COOPERATIVE", "LEASEHOLD"]).optional()),
  saleType: z.preprocess(empty, z.enum(["RESALE", "NEW_BOOKING"]).optional()),
  parking: z.preprocess(empty, z.enum(["NONE", "OPEN", "COVERED", "BOTH"]).optional()),
  waterSource: z.preprocess(empty, z.enum(["MUNICIPAL", "BOREWELL", "BOTH"]).optional()),
  flooring: z.preprocess(empty, z.enum(["MARBLE", "VITRIFIED", "TILES", "WOODEN", "GRANITE", "CEMENT"]).optional()),
  overlooking: z
    .preprocess(
      empty,
      z.array(z.enum(["ROAD", "GARDEN", "PARK", "POOL", "CLUBHOUSE"])).optional(),
    )
    .default([]),
  gatedSociety: z.preprocess(
    (value) => (value === "true" ? true : value === "false" ? false : empty(value)),
    z.boolean().optional(),
  ),
  preferredTenant: z.preprocess(empty, z.enum(["ANY", "FAMILY", "BACHELOR", "COMPANY"]).optional()),
  petsAllowed: z.preprocess(
    (value) => (value === "true" ? true : value === "false" ? false : empty(value)),
    z.boolean().optional(),
  ),
  nonVegAllowed: z.preprocess(
    (value) => (value === "true" ? true : value === "false" ? false : empty(value)),
    z.boolean().optional(),
  ),
  lockInMonths: int(0, 60),
  brokerage: int(0, 100_000_000),
  whatsappOptIn: z.coerce.boolean().optional().default(false),

  amenityIds: z.array(z.string()).optional().default([]),
});

export type ListingDraftInput = z.infer<typeof listingDraftSchema>;

export type PublishableListing = {
  transactionType: "BUY" | "RENT" | null;
  propertyTypeId: string | null;
  cityId: string | null;
  localityId: string | null;
  title: string;
  description: string;
  price: number | null;
  pricePeriod: "MONTH" | "YEAR" | null;
  areaValue: number | null;
  areaType: AreaType | null;
  areaUnit: AreaUnit | null;
  photoCount: number;
  isPlot: boolean;
  status: ListingStatus;
};

/**
 * Everything a listing needs before an owner may submit it (LIST-03).
 * Returns plain messages, so the review step can list them next to the fields.
 */
export function publishProblems(listing: PublishableListing): string[] {
  const problems: string[] = [];

  if (!listing.transactionType) problems.push("Choose sale or rent.");
  if (!listing.propertyTypeId) problems.push("Choose a property type.");
  if (!listing.cityId || !listing.localityId) problems.push("Choose the city and locality.");
  if (listing.title.trim().length < 10) problems.push("Write a title of at least 10 characters.");
  if (listing.description.trim().length < 40)
    problems.push("Write a description of at least 40 characters.");
  if (!listing.price || listing.price <= 0) problems.push("Enter a price above zero.");
  if (listing.transactionType === "RENT" && !listing.pricePeriod)
    problems.push("Choose whether the rent is per month or per year.");
  if (!listing.areaValue || listing.areaValue <= 0) problems.push("Enter the area.");
  if (!listing.areaType) problems.push("Choose the area type: carpet, built-up, super built-up or plot.");
  if (!listing.areaUnit) problems.push("Choose an area unit: sq ft, sq m, sq yd, guntha, acre or hectare.");
  if (listing.photoCount === 0) problems.push("Add at least one photo.");
  if (listing.isPlot && listing.areaType && listing.areaType !== "PLOT")
    problems.push("A plot should use plot area.");
  if (!listing.isPlot && listing.areaType === "PLOT")
    problems.push("Plot area is only for plots.");

  return problems;
}

/** Fields the public page may show. Empty values are hidden, never shown as 0 (SRCH-08). */
export function cleanValue<T>(value: T | null | undefined): T | null {
  return value === null || value === undefined || value === "" ? null : value;
}
