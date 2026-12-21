import type { AreaType, Furnishing, Prisma, TransactionType } from "@prisma/client";
import { site } from "@/config/site";
import { db } from "@/server/db";
import { formatShortPrice } from "@/lib/format";
import { areaUnitLabel, furnishingLabel } from "@/server/listings/labels";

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
  /** Results layout. List is the default. */
  view: "list" | "grid";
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
    view: first(params.view) === "grid" ? "grid" : "list",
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

/** Search URL with some filters removed (undefined) or set. Keeps sort and view. */
function hrefWith(query: SearchQuery, changes: Record<string, string | undefined>): string {
  const params = new URLSearchParams();
  params.set("type", query.type === "RENT" ? "rent" : "buy");
  const current: [string, string | undefined][] = [
    ["locality", query.locality],
    ["propertyType", query.propertyType],
    ["minPrice", query.minPrice === undefined ? undefined : String(query.minPrice)],
    ["maxPrice", query.maxPrice === undefined ? undefined : String(query.maxPrice)],
    ["bedrooms", query.bedrooms === undefined ? undefined : String(query.bedrooms)],
    ["furnishing", query.furnishing],
    ["areaMin", query.areaMin === undefined ? undefined : String(query.areaMin)],
    ["areaMax", query.areaMax === undefined ? undefined : String(query.areaMax)],
    ["areaType", query.areaType],
    ["areaUnit", query.areaUnit],
    ["ready", query.ready ? "1" : undefined],
    ["postedBy", query.postedBy],
    ["sort", query.sort === "newest" ? undefined : query.sort],
    ["view", query.view === "grid" ? "grid" : undefined],
  ];
  for (const [key, value] of current) {
    if (value) params.set(key, value);
  }
  for (const [key, value] of Object.entries(changes)) {
    if (value === undefined) params.delete(key);
    else params.set(key, value);
  }
  return `/search?${params.toString()}`;
}

/** Ways to loosen the search, shown in the empty state. */
export function filterHrefs(query: SearchQuery): { label: string; href: string }[] {
  const ways: { label: string; href: string }[] = [];
  if (query.locality) ways.push({ label: `Search all of ${site.city}`, href: hrefWith(query, { locality: undefined }) });
  if (query.minPrice !== undefined || query.maxPrice !== undefined)
    ways.push({ label: "Any budget", href: hrefWith(query, { minPrice: undefined, maxPrice: undefined }) });
  if (query.bedrooms) ways.push({ label: "Any number of bedrooms", href: hrefWith(query, { bedrooms: undefined }) });
  if (query.propertyType) ways.push({ label: "Any property type", href: hrefWith(query, { propertyType: undefined }) });
  if (query.furnishing) ways.push({ label: "Any furnishing", href: hrefWith(query, { furnishing: undefined }) });
  if (query.areaMin !== undefined || query.areaMax !== undefined)
    ways.push({
      label: "Any area",
      href: hrefWith(query, { areaMin: undefined, areaMax: undefined, areaType: undefined }),
    });
  if (query.postedBy) ways.push({ label: "Owners and agents", href: hrefWith(query, { postedBy: undefined }) });
  if (query.ready) ways.push({ label: "Any availability", href: hrefWith(query, { ready: undefined }) });

  // Always offer the widest way back to the full market.
  ways.push({
    label: query.type === "RENT" ? "All homes for rent" : "All homes for sale",
    href: hrefWith(query, {
      locality: undefined,
      propertyType: undefined,
      minPrice: undefined,
      maxPrice: undefined,
      bedrooms: undefined,
      furnishing: undefined,
      areaMin: undefined,
      areaMax: undefined,
      areaType: undefined,
      areaUnit: undefined,
      ready: undefined,
      postedBy: undefined,
    }),
  });
  return ways;
}

/** Removable chips for the active-filters bar, each with a link that drops that filter. */
export function activeFilterChips(
  query: SearchQuery,
  options: { localities: { slug: string; name: string }[]; propertyTypes: { slug: string; name: string }[] },
): { label: string; href: string }[] {
  const chips: { label: string; href: string }[] = [];

  if (query.locality) {
    const name = options.localities.find((locality) => locality.slug === query.locality)?.name ?? query.locality;
    chips.push({ label: name, href: hrefWith(query, { locality: undefined }) });
  }
  if (query.minPrice !== undefined || query.maxPrice !== undefined) {
    const label =
      query.minPrice !== undefined && query.maxPrice !== undefined
        ? `${formatShortPrice(query.minPrice)} – ${formatShortPrice(query.maxPrice)}`
        : query.maxPrice !== undefined
          ? `Under ${formatShortPrice(query.maxPrice)}`
          : `${formatShortPrice(query.minPrice ?? 0)}+`;
    chips.push({ label, href: hrefWith(query, { minPrice: undefined, maxPrice: undefined }) });
  }
  if (query.bedrooms) {
    chips.push({ label: `${query.bedrooms}+ BHK`, href: hrefWith(query, { bedrooms: undefined }) });
  }
  if (query.propertyType) {
    const name = options.propertyTypes.find((type) => type.slug === query.propertyType)?.name ?? query.propertyType;
    chips.push({ label: name, href: hrefWith(query, { propertyType: undefined }) });
  }
  if (query.furnishing) {
    chips.push({ label: furnishingLabel[query.furnishing], href: hrefWith(query, { furnishing: undefined }) });
  }
  if (query.areaMin !== undefined || query.areaMax !== undefined) {
    const unit = areaUnitLabel[query.areaUnit];
    const min = query.areaMin?.toLocaleString("en-IN");
    const max = query.areaMax?.toLocaleString("en-IN");
    const label =
      min && max ? `${min}–${max} ${unit}` : max ? `Up to ${max} ${unit}` : `${min}+ ${unit}`;
    chips.push({ label, href: hrefWith(query, { areaMin: undefined, areaMax: undefined, areaType: undefined }) });
  }
  if (query.ready) {
    chips.push({ label: query.type === "RENT" ? "Available now" : "Ready to move", href: hrefWith(query, { ready: undefined }) });
  }
  if (query.postedBy) {
    chips.push({ label: query.postedBy === "agent" ? "Agent" : "Owner", href: hrefWith(query, { postedBy: undefined }) });
  }
  return chips;
}

export const searchInclude = {
  photos: { orderBy: { sortOrder: "asc" }, take: 1 },
  _count: { select: { photos: true } },
  locality: true,
  propertyType: true,
  owner: { select: { name: true, role: true, agencyName: true } },
} as const;

/** A few live homes in the same locality and deal type, never the listing itself (SRCH-09). */
export async function similarListings(
  listing: {
    id: string;
    transactionType: TransactionType | null;
    localityId: string | null;
    propertyTypeId: string | null;
  },
  take = 3,
) {
  if (!listing.localityId) return [];
  return db.listing.findMany({
    where: {
      status: "PUBLISHED",
      transactionType: listing.transactionType ?? "BUY",
      localityId: listing.localityId,
      ...(listing.propertyTypeId ? { propertyTypeId: listing.propertyTypeId } : {}),
      id: { not: listing.id },
    },
    orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }],
    take,
    include: searchInclude,
  });
}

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

/** Rows whose paid Sponsored placement is still in the future. */
export function activeFeaturedWhere(now = new Date()): Prisma.ListingWhereInput {
  return { featured: true, featuredUntil: { gt: now } };
}

/**
 * The saved-search filter map for a query, without pagination.
 * Stored as JSON so it can be read back without guessing string formats.
 */
export function searchFiltersObject(query: SearchQuery): Record<string, string> {
  const params = new URLSearchParams();
  params.set("type", query.type === "RENT" ? "rent" : "buy");
  if (query.locality) params.set("locality", query.locality);
  if (query.propertyType) params.set("propertyType", query.propertyType);
  if (query.minPrice !== undefined) params.set("minPrice", String(query.minPrice));
  if (query.maxPrice !== undefined) params.set("maxPrice", String(query.maxPrice));
  if (query.bedrooms) params.set("bedrooms", String(query.bedrooms));
  if (query.furnishing) params.set("furnishing", query.furnishing);
  if (query.areaMin !== undefined) params.set("areaMin", String(query.areaMin));
  if (query.areaMax !== undefined) params.set("areaMax", String(query.areaMax));
  if (query.areaMin !== undefined || query.areaMax !== undefined) params.set("areaUnit", query.areaUnit);
  if (query.areaType) params.set("areaType", query.areaType);
  if (query.ready) params.set("ready", "1");
  if (query.postedBy) params.set("postedBy", query.postedBy);
  if (query.sort !== "newest") params.set("sort", query.sort);
  return Object.fromEntries(params);
}

/** Reads a stored JSON filter value back into a plain string map. */
export function readStoredFilters(raw: unknown): Record<string, string> {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    if (typeof value === "string" && value) out[key] = value;
  }
  return out;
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
  // Paid placements are ordered by a read-time date check. Expired flags are
  // cleared by the background job, never on this read path.
  const where = buildWhere(query);
  const now = new Date();
  const featuredWhere: Prisma.ListingWhereInput = { AND: [where, activeFeaturedWhere(now)] };
  const organicWhere: Prisma.ListingWhereInput = { AND: [where, { NOT: activeFeaturedWhere(now) }] };
  const order = orderFor(query.sort);
  const skip = (query.page - 1) * SEARCH_PAGE_SIZE;

  const [featuredCount, total] = await Promise.all([
    db.listing.count({ where: featuredWhere }),
    db.listing.count({ where }),
  ]);

  type SearchRow = Prisma.ListingGetPayload<{ include: typeof searchInclude }>;
  let rows: SearchRow[];
  if (skip >= featuredCount) {
    rows = await db.listing.findMany({
      where: organicWhere,
      orderBy: order,
      skip: skip - featuredCount,
      take: SEARCH_PAGE_SIZE,
      include: searchInclude,
    });
  } else {
    const featured = await db.listing.findMany({
      where: featuredWhere,
      orderBy: order,
      skip,
      take: Math.min(SEARCH_PAGE_SIZE, featuredCount - skip),
      include: searchInclude,
    });
    const remaining = SEARCH_PAGE_SIZE - featured.length;
    const organic =
      remaining > 0
        ? await db.listing.findMany({
            where: organicWhere,
            orderBy: order,
            take: remaining,
            include: searchInclude,
          })
        : [];
    rows = [...featured, ...organic];
  }

  return {
    rows,
    total,
    totalPages: Math.max(1, Math.ceil(total / SEARCH_PAGE_SIZE)),
  };
}

/** Newest published rows for the home page, active paid placements first. */
export async function latestPublishedListings(where: Prisma.ListingWhereInput, take: number) {
  const now = new Date();
  const featured = await db.listing.findMany({
    where: { AND: [where, activeFeaturedWhere(now)] },
    orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }],
    take,
    include: searchInclude,
  });
  if (featured.length >= take) return featured;
  const organic = await db.listing.findMany({
    where: { AND: [where, { NOT: activeFeaturedWhere(now) }] },
    orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }],
    take: take - featured.length,
    include: searchInclude,
  });
  return [...featured, ...organic];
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
