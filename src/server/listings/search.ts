import type { AreaType, Furnishing, Prisma, TransactionType } from "@prisma/client";
import { site } from "@/config/site";
import { db } from "@/server/db";

/**
 * Public search (SRCH-01 to SRCH-06).
 *
 * The URL is the only input. Every value is parsed and clamped here, so a
 * hand-written query string can never build a strange database query.
 * Only PUBLISHED listings are ever returned.
 */

export const SEARCH_PAGE_SIZE = 24;

export const SORT_KEYS = ["newest", "price_asc", "price_desc"] as const;
export type SortKey = (typeof SORT_KEYS)[number];

export const FURNISHINGS = ["UNFURNISHED", "SEMI_FURNISHED", "FURNISHED"] as const;
export const AREA_UNITS = ["SQ_FT", "SQ_M", "SQ_YD"] as const;

export type SearchQuery = {
  type: TransactionType;
  locality?: string;
  propertyType?: string;
  minPrice?: number;
  maxPrice?: number;
  bedrooms?: number;
  furnishing?: Furnishing;
  areaMin?: number;
  areaMax?: number;
  areaUnit: (typeof AREA_UNITS)[number];
  areaType?: AreaType;
  /** Rent: available now. Buy: ready to move. */
  ready: boolean;
  postedBy?: "owner" | "agent";
  sort: SortKey;
  page: number;
};

type RawParams = Record<string, string | string[] | undefined>;

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

/** A whole number inside a range, or undefined. Empty and junk are ignored. */
function whole(value: string | undefined, min: number, max: number): number | undefined {
  if (!value) return undefined;
  const number = Number(value);
  if (!Number.isInteger(number) || number < min || number > max) return undefined;
  return number;
}

function oneOf<T extends string>(value: string | undefined, allowed: readonly T[]): T | undefined {
  return allowed.includes(value as T) ? (value as T) : undefined;
}

export function parseSearchParams(params: RawParams): SearchQuery {
  const minPrice = whole(first(params.minPrice), 0, 100_000_000_000);
  const maxPrice = whole(first(params.maxPrice), 0, 100_000_000_000);
  const areaMin = whole(first(params.areaMin), 1, 1_000_000);
  const areaMax = whole(first(params.areaMax), 1, 1_000_000);
  const page = whole(first(params.page), 1, 500) ?? 1;

  return {
    type: first(params.type) === "rent" ? "RENT" : "BUY",
    // Slugs are checked against the database when the query runs.
    locality: first(params.locality)?.slice(0, 80) || undefined,
    propertyType: first(params.propertyType)?.slice(0, 80) || undefined,
    // A reversed range is swapped, not silently empty.
    minPrice: minPrice !== undefined && maxPrice !== undefined && minPrice > maxPrice ? maxPrice : minPrice,
    maxPrice: minPrice !== undefined && maxPrice !== undefined && minPrice > maxPrice ? minPrice : maxPrice,
    bedrooms: whole(first(params.bedrooms), 1, 10),
    furnishing: oneOf(first(params.furnishing), FURNISHINGS),
    areaMin: areaMin !== undefined && areaMax !== undefined && areaMin > areaMax ? areaMax : areaMin,
    areaMax: areaMin !== undefined && areaMax !== undefined && areaMin > areaMax ? areaMin : areaMax,
    areaUnit: oneOf(first(params.areaUnit), AREA_UNITS) ?? "SQ_FT",
    areaType: oneOf(first(params.areaType), [ "CARPET", "BUILT_UP", "SUPER_BUILT_UP", "PLOT" ] as const),
    ready: first(params.ready) === "1",
    postedBy: oneOf(first(params.postedBy), ["owner", "agent"] as const),
    sort: oneOf(first(params.sort), SORT_KEYS) ?? "newest",
    page,
  };
}

export function hasFilters(query: SearchQuery): boolean {
  return Boolean(
    query.locality ||
      query.propertyType ||
      query.minPrice !== undefined ||
      query.maxPrice !== undefined ||
      query.bedrooms ||
      query.furnishing ||
      query.areaMin !== undefined ||
      query.areaMax !== undefined ||
      query.ready ||
      query.postedBy,
  );
}

/** A filter counts as "tight" when removing it could bring more results back. */
export function filterHrefs(query: SearchQuery): { label: string; href: string }[] {
  const base = new URLSearchParams();
  base.set("type", query.type === "RENT" ? "rent" : "buy");

  const without = (drop: string[]) => {
    const copy = new URLSearchParams(base);
    const keys: [string, string | undefined][] = [
      ["locality", query.locality],
      ["propertyType", query.propertyType],
      ["minPrice", query.minPrice === undefined ? undefined : String(query.minPrice)],
      ["maxPrice", query.maxPrice === undefined ? undefined : String(query.maxPrice)],
      ["bedrooms", query.bedrooms === undefined ? undefined : String(query.bedrooms)],
      ["furnishing", query.furnishing],
      ["areaMin", query.areaMin === undefined ? undefined : String(query.areaMin)],
      ["areaMax", query.areaMax === undefined ? undefined : String(query.areaMax)],
      ["areaUnit", query.areaUnit],
      ["postedBy", query.postedBy],
      ["ready", query.ready ? "1" : undefined],
    ];
    for (const [key, value] of keys) {
      if (value && !drop.includes(key)) copy.set(key, value);
    }
    return `/search?${copy.toString()}`;
  };

  const ways: { label: string; href: string }[] = [];
  if (query.locality) ways.push({ label: `Search all of ${site.city}`, href: without(["locality"]) });
  if (query.minPrice !== undefined || query.maxPrice !== undefined)
    ways.push({ label: "Any budget", href: without(["minPrice", "maxPrice"]) });
  if (query.bedrooms) ways.push({ label: "Any number of bedrooms", href: without(["bedrooms"]) });
  if (query.propertyType) ways.push({ label: "Any property type", href: without(["propertyType"]) });
  if (query.furnishing) ways.push({ label: "Any furnishing", href: without(["furnishing"]) });
  if (query.areaMin !== undefined || query.areaMax !== undefined)
    ways.push({ label: "Any area", href: without(["areaMin", "areaMax", "areaType", "areaUnit"]) });
  if (query.postedBy) ways.push({ label: "Owners and agents", href: without(["postedBy"]) });
  if (query.ready) ways.push({ label: "Any availability", href: without(["ready"]) });

  // Always offer the widest way back to the full market.
  ways.push({
    label: query.type === "RENT" ? "All homes for rent" : "All homes for sale",
    href: `/search?type=${query.type === "RENT" ? "rent" : "buy"}`,
  });
  return ways;
}

export const searchInclude = {
  photos: { orderBy: { sortOrder: "asc" }, take: 1 },
  locality: true,
  propertyType: true,
  owner: { select: { name: true, role: true, agencyName: true } },
} as const;

function orderFor(sort: SortKey): Prisma.ListingOrderByWithRelationInput[] {
  if (sort === "price_asc") {
    // Rows with no price go last, never first.
    return [{ price: { sort: "asc", nulls: "last" } }, { publishedAt: "desc" }];
  }
  if (sort === "price_desc") {
    return [{ price: { sort: "desc", nulls: "last" } }, { publishedAt: "desc" }];
  }
  return [{ publishedAt: "desc" }, { createdAt: "desc" }];
}

export function buildWhere(query: SearchQuery): Prisma.ListingWhereInput {
  const where: Prisma.ListingWhereInput = {
    status: "PUBLISHED",
    transactionType: query.type,
    city: { name: site.city },
  };

  if (query.locality) where.locality = { slug: query.locality };
  if (query.propertyType) where.propertyType = { slug: query.propertyType };
  if (query.bedrooms) where.bedrooms = { gte: query.bedrooms };
  if (query.furnishing) where.furnishing = query.furnishing;
  if (query.postedBy) where.owner = { role: query.postedBy === "agent" ? "AGENT" : "OWNER" };

  if (query.minPrice !== undefined || query.maxPrice !== undefined) {
    where.price = {
      ...(query.minPrice !== undefined ? { gte: query.minPrice } : {}),
      ...(query.maxPrice !== undefined ? { lte: query.maxPrice } : {}),
    };
  }

  if (query.areaMin !== undefined || query.areaMax !== undefined) {
    // SRS 5: never compare areas across types. The filter only looks at listings
    // that store their area in the same unit AND type the seeker chose.
    where.areaUnit = query.areaUnit;
    if (query.areaType) where.areaType = query.areaType;
    where.areaValue = {
      ...(query.areaMin !== undefined ? { gte: query.areaMin } : {}),
      ...(query.areaMax !== undefined ? { lte: query.areaMax } : {}),
    };
  }

  if (query.ready) {
    if (query.type === "RENT") {
      where.OR = [{ availableFrom: null }, { availableFrom: { lte: new Date() } }];
    } else {
      where.possessionStatus = "READY";
    }
  }

  return where;
}

export async function searchListings(query: SearchQuery) {
  const where = buildWhere(query);
  const [rows, total] = await Promise.all([
    db.listing.findMany({
      where,
      orderBy: orderFor(query.sort),
      skip: (query.page - 1) * SEARCH_PAGE_SIZE,
      take: SEARCH_PAGE_SIZE,
      include: searchInclude,
    }),
    db.listing.count({ where }),
  ]);

  return {
    rows,
    total,
    totalPages: Math.max(1, Math.ceil(total / SEARCH_PAGE_SIZE)),
  };
}

/** The choices the filter form offers. Hidden rows never appear here. */
export async function searchOptions() {
  const [localities, propertyTypes] = await Promise.all([
    db.locality.findMany({
      where: { isActive: true, city: { name: site.city } },
      orderBy: { name: "asc" },
      select: { name: true, slug: true },
    }),
    db.propertyType.findMany({
      where: { residential: true },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      select: { name: true, slug: true },
    }),
  ]);
  return { localities, propertyTypes };
}
