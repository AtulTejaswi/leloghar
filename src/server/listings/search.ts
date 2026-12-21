import type {
  AreaType,
  Facing,
  Furnishing,
  Prisma,
  PropertyCategory,
  TransactionType,
} from "@prisma/client";
import { site } from "@/config/site";
import { db } from "@/server/db";
import { formatShortPrice } from "@/lib/format";
import { AREA_UNIT_KEYS, areaToSqFt, pricePerSqFtValue, type AreaUnitKey } from "@/lib/area";
import { isFeaturedActive } from "@/lib/featured";
import { areaUnitLabel, facingLabel, furnishingLabel } from "@/server/listings/labels";
import { physicalVerificationWhere, publicVerificationInclude } from "./verification";

/**
 * Public search (SRCH-01 to SRCH-06, Phase 2 parity).
 *
 * The URL is the only input. Every value is parsed and clamped here, so a
 * hand-written query string can never build a strange database query.
 * Only PUBLISHED listings are ever returned.
 */

export const SEARCH_PAGE_SIZE = 24;

export const SORT_KEYS = [
  "newest",
  "relevance",
  "price_asc",
  "price_desc",
  "area_asc",
  "area_desc",
  "psf_asc",
  "psf_desc",
  "updated",
] as const;
export type SortKey = (typeof SORT_KEYS)[number];

export const FURNISHINGS = ["UNFURNISHED", "SEMI_FURNISHED", "FURNISHED"] as const;
export const FACINGS = [
  "EAST",
  "WEST",
  "NORTH",
  "SOUTH",
  "NORTH_EAST",
  "NORTH_WEST",
  "SOUTH_EAST",
  "SOUTH_WEST",
] as const;
export const AREA_UNITS = AREA_UNIT_KEYS;
export const CATEGORIES = ["RESIDENTIAL", "COMMERCIAL", "PLOT"] as const;

const CATEGORY_URL: Record<PropertyCategory, string | undefined> = {
  RESIDENTIAL: undefined,
  COMMERCIAL: "commercial",
  PLOT: "plot",
};

export type SearchQuery = {
  type: TransactionType;
  /** Free text: locality, society, project or keyword. BHK tokens are lifted out. */
  q?: string;
  category: PropertyCategory;
  localities: string[];
  propertyTypes: string[];
  minPrice?: number;
  maxPrice?: number;
  /** Exact BHK values. 5 means "5 or more". */
  bedrooms: number[];
  furnishings: Furnishing[];
  areaMin?: number;
  areaMax?: number;
  areaUnit: AreaUnitKey;
  areaType?: AreaType;
  /** Rent: available now. Buy: ready to move. */
  ready: boolean;
  postedBy?: "owner" | "agent";
  withPhotos: boolean;
  withVideo: boolean;
  verifiedOnly: boolean;
  facings: Facing[];
  bathroomsMin?: number;
  floorMin?: number;
  floorMax?: number;
  maxAgeYears?: number;
  possessionBy?: number;
  amenities: string[];
  sort: SortKey;
  /** Results layout. List is the default. */
  view: "list" | "grid" | "map";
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

function rawList(value: string | string[] | undefined): string[] {
  if (value === undefined) return [];
  const list = Array.isArray(value) ? value : [value];
  return list.flatMap((item) => item.split(",")).map((item) => item.trim()).filter(Boolean);
}

function unique<T>(items: T[]): T[] {
  return Array.from(new Set(items));
}

function slugList(value: string | string[] | undefined, max = 20): string[] {
  return unique(
    rawList(value)
      .map((item) => item.slice(0, 80))
      .filter((item) => /^[a-z0-9][a-z0-9-]*$/i.test(item)),
  ).slice(0, max);
}

function cleanText(value: string | undefined, max = 120): string | undefined {
  if (!value) return undefined;
  const cleaned = value
    .replace(/[\u0000-\u001f\u007f]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);
  return cleaned || undefined;
}

function parseCategory(value: string | undefined): PropertyCategory {
  if (value === "commercial") return "COMMERCIAL";
  if (value === "plot") return "PLOT";
  return "RESIDENTIAL";
}

/** Lift "2 BHK", "3bhk" and similar tokens out of free text. */
function extractBhk(text: string): { q?: string; bedrooms: number[] } {
  const bedrooms: number[] = [];
  const rest = text.replace(/(?:^|\s)([1-5])\s*\+?\s*bhk(?=\s|$)/gi, (match, digits: string) => {
    bedrooms.push(Number(digits));
    return " ";
  });
  return { q: cleanText(rest), bedrooms: unique(bedrooms) };
}

export function defaultSort(query: Pick<SearchQuery, "q">): SortKey {
  return query.q ? "relevance" : "newest";
}

export function parseSearchParams(params: RawParams): SearchQuery {
  const minPrice = whole(first(params.minPrice), 0, 100_000_000_000);
  const maxPrice = whole(first(params.maxPrice), 0, 100_000_000_000);
  const areaMin = whole(first(params.areaMin), 1, 1_000_000);
  const areaMax = whole(first(params.areaMax), 1, 1_000_000);
  const floorMin = whole(first(params.floorMin), 0, 300);
  const floorMax = whole(first(params.floorMax), 0, 300);
  const page = whole(first(params.page), 1, 500) ?? 1;

  const rawQ = cleanText(first(params.q));
  const fromText = rawQ ? extractBhk(rawQ) : { q: undefined, bedrooms: [] };
  const bedroomTokens = rawList(params.bedrooms)
    .map((token) => whole(token, 1, 5))
    .filter((value): value is number => value !== undefined);
  const bedrooms = unique([...fromText.bedrooms, ...bedroomTokens]).sort((a, b) => a - b);
  const q = fromText.q;

  const explicitSort = oneOf(first(params.sort), SORT_KEYS);
  const sort =
    explicitSort ??
    (q
      ? "relevance"
      : "newest");

  const category = parseCategory(first(params.category));

  return {
    type: first(params.type) === "rent" ? "RENT" : "BUY",
    q,
    category,
    // Slugs are checked against the database when the query runs.
    localities: slugList(params.locality ?? params.localities),
    propertyTypes: slugList(params.propertyType ?? params.propertyTypes),
    // A reversed range is swapped, not silently empty.
    minPrice: minPrice !== undefined && maxPrice !== undefined && minPrice > maxPrice ? maxPrice : minPrice,
    maxPrice: minPrice !== undefined && maxPrice !== undefined && minPrice > maxPrice ? minPrice : maxPrice,
    bedrooms,
    furnishings: unique(
      rawList(params.furnishing ?? params.furnishings)
        .map((value) => oneOf(value, FURNISHINGS))
        .filter((value): value is Furnishing => value !== undefined),
    ),
    areaMin: areaMin !== undefined && areaMax !== undefined && areaMin > areaMax ? areaMax : areaMin,
    areaMax: areaMin !== undefined && areaMax !== undefined && areaMin > areaMax ? areaMin : areaMax,
    areaUnit: oneOf(first(params.areaUnit), AREA_UNITS) ?? "SQ_FT",
    areaType: oneOf(first(params.areaType), ["CARPET", "BUILT_UP", "SUPER_BUILT_UP", "PLOT"] as const),
    ready: first(params.ready) === "1",
    postedBy: oneOf(first(params.postedBy), ["owner", "agent"] as const),
    withPhotos: first(params.withPhotos) === "1",
    withVideo: first(params.withVideo) === "1",
    verifiedOnly: first(params.verifiedOnly) === "1",
    facings: unique(
      rawList(params.facing ?? params.facings)
        .map((value) => oneOf(value, FACINGS))
        .filter((value): value is Facing => value !== undefined),
    ),
    bathroomsMin: whole(first(params.bathroomsMin), 1, 20),
    floorMin: floorMin !== undefined && floorMax !== undefined && floorMin > floorMax ? floorMax : floorMin,
    floorMax: floorMin !== undefined && floorMax !== undefined && floorMin > floorMax ? floorMin : floorMax,
    maxAgeYears: whole(first(params.maxAge), 0, 100),
    possessionBy: whole(first(params.possessionBy), 2000, 2100),
    amenities: slugList(params.amenity ?? params.amenities, 20),
    sort,
    view: first(params.view) === "grid" ? "grid" : first(params.view) === "map" ? "map" : "list",
    page,
  };
}

export function hasFilters(query: SearchQuery): boolean {
  return Boolean(
    query.q ||
      query.category !== "RESIDENTIAL" ||
      query.localities.length > 0 ||
      query.propertyTypes.length > 0 ||
      query.minPrice !== undefined ||
      query.maxPrice !== undefined ||
      query.bedrooms.length > 0 ||
      query.furnishings.length > 0 ||
      query.areaMin !== undefined ||
      query.areaMax !== undefined ||
      query.ready ||
      query.postedBy ||
      query.withPhotos ||
      query.withVideo ||
      query.verifiedOnly ||
      query.facings.length > 0 ||
      query.bathroomsMin !== undefined ||
      query.floorMin !== undefined ||
      query.floorMax !== undefined ||
      query.maxAgeYears !== undefined ||
      query.possessionBy !== undefined ||
      query.amenities.length > 0,
  );
}

/** The query as URL params, without pagination. */
export function searchQueryToParams(query: SearchQuery): URLSearchParams {
  const params = new URLSearchParams();
  params.set("type", query.type === "RENT" ? "rent" : "buy");
  if (query.q) params.set("q", query.q);
  const categoryUrl = CATEGORY_URL[query.category];
  if (categoryUrl) params.set("category", categoryUrl);
  if (query.localities.length) params.set("locality", query.localities.join(","));
  if (query.propertyTypes.length) params.set("propertyType", query.propertyTypes.join(","));
  if (query.minPrice !== undefined) params.set("minPrice", String(query.minPrice));
  if (query.maxPrice !== undefined) params.set("maxPrice", String(query.maxPrice));
  if (query.bedrooms.length) params.set("bedrooms", query.bedrooms.join(","));
  if (query.furnishings.length) params.set("furnishing", query.furnishings.join(","));
  if (query.areaMin !== undefined) params.set("areaMin", String(query.areaMin));
  if (query.areaMax !== undefined) params.set("areaMax", String(query.areaMax));
  if (query.areaMin !== undefined || query.areaMax !== undefined) params.set("areaUnit", query.areaUnit);
  if (query.areaType) params.set("areaType", query.areaType);
  if (query.ready) params.set("ready", "1");
  if (query.postedBy) params.set("postedBy", query.postedBy);
  if (query.withPhotos) params.set("withPhotos", "1");
  if (query.withVideo) params.set("withVideo", "1");
  if (query.verifiedOnly) params.set("verifiedOnly", "1");
  if (query.facings.length) params.set("facing", query.facings.join(","));
  if (query.bathroomsMin !== undefined) params.set("bathroomsMin", String(query.bathroomsMin));
  if (query.floorMin !== undefined) params.set("floorMin", String(query.floorMin));
  if (query.floorMax !== undefined) params.set("floorMax", String(query.floorMax));
  if (query.maxAgeYears !== undefined) params.set("maxAge", String(query.maxAgeYears));
  if (query.possessionBy !== undefined) params.set("possessionBy", String(query.possessionBy));
  if (query.amenities.length) params.set("amenity", query.amenities.join(","));
  if (query.sort !== defaultSort(query)) params.set("sort", query.sort);
  if (query.view !== "list") params.set("view", query.view);
  return params;
}

/** Search URL with some filters removed (undefined) or set. Keeps sort and view. */
export function hrefWith(
  query: SearchQuery,
  changes: Record<string, string | undefined>,
  page?: number,
): string {
  const params = searchQueryToParams(query);
  for (const [key, value] of Object.entries(changes)) {
    if (value === undefined || value === "") params.delete(key);
    else params.set(key, value);
  }
  if (page && page > 1) params.set("page", String(page));
  return `/search?${params.toString()}`;
}

export function searchHref(query: SearchQuery, page?: number): string {
  return hrefWith(query, {}, page);
}

export const ALL_FILTER_CHANGES: Record<string, undefined> = {
  q: undefined,
  category: undefined,
  locality: undefined,
  propertyType: undefined,
  minPrice: undefined,
  maxPrice: undefined,
  bedrooms: undefined,
  furnishing: undefined,
  areaMin: undefined,
  areaMax: undefined,
  areaUnit: undefined,
  areaType: undefined,
  ready: undefined,
  postedBy: undefined,
  withPhotos: undefined,
  withVideo: undefined,
  verifiedOnly: undefined,
  facing: undefined,
  bathroomsMin: undefined,
  floorMin: undefined,
  floorMax: undefined,
  maxAge: undefined,
  possessionBy: undefined,
  amenity: undefined,
};

/** Ways to loosen the search, shown in the empty state. */
export function filterHrefs(query: SearchQuery): { label: string; href: string }[] {
  const ways: { label: string; href: string }[] = [];
  if (query.q) ways.push({ label: "Any keyword", href: hrefWith(query, { q: undefined }) });
  if (query.localities.length > 0)
    ways.push({ label: `Search all of ${site.city}`, href: hrefWith(query, { locality: undefined }) });
  if (query.minPrice !== undefined || query.maxPrice !== undefined)
    ways.push({ label: "Any budget", href: hrefWith(query, { minPrice: undefined, maxPrice: undefined }) });
  if (query.bedrooms.length > 0)
    ways.push({ label: "Any number of bedrooms", href: hrefWith(query, { bedrooms: undefined }) });
  if (query.propertyTypes.length > 0 || query.category !== "RESIDENTIAL")
    ways.push({
      label: "All property types",
      href: hrefWith(query, { propertyType: undefined, category: undefined }),
    });
  if (query.furnishings.length > 0)
    ways.push({ label: "Any furnishing", href: hrefWith(query, { furnishing: undefined }) });
  if (query.areaMin !== undefined || query.areaMax !== undefined)
    ways.push({
      label: "Any area",
      href: hrefWith(query, { areaMin: undefined, areaMax: undefined, areaType: undefined }),
    });
  if (query.postedBy) ways.push({ label: "Owners and agents", href: hrefWith(query, { postedBy: undefined }) });
  if (query.ready) ways.push({ label: "Any availability", href: hrefWith(query, { ready: undefined }) });
  if (query.withPhotos) ways.push({ label: "Any photos", href: hrefWith(query, { withPhotos: undefined }) });

  // Always offer the widest way back to the full market.
  ways.push({
    label: query.type === "RENT" ? "All homes for rent" : "All homes for sale",
    href: hrefWith(query, ALL_FILTER_CHANGES),
  });
  return ways;
}

type ChipOptions = {
  localities: { slug: string; name: string }[];
  propertyTypes: { slug: string; name: string }[];
  amenities?: { slug: string; name: string }[];
};

function listWithout<T>(items: T[], value: T): T[] {
  return items.filter((item) => item !== value);
}

/** Removable chips for the active-filters bar, each with a link that drops that filter. */
export function activeFilterChips(query: SearchQuery, options: ChipOptions): { label: string; href: string }[] {
  const chips: { label: string; href: string }[] = [];

  if (query.q) chips.push({ label: `“${query.q}”`, href: hrefWith(query, { q: undefined }) });

  if (query.category !== "RESIDENTIAL") {
    chips.push({
      label: query.category === "COMMERCIAL" ? "Commercial" : "Plots and land",
      href: hrefWith(query, { category: undefined, propertyType: undefined }),
    });
  }

  for (const slug of query.localities) {
    const next = listWithout(query.localities, slug);
    const name = options.localities.find((locality) => locality.slug === slug)?.name ?? slug;
    chips.push({
      label: name,
      href: hrefWith(query, { locality: next.length ? next.join(",") : undefined }),
    });
  }

  for (const slug of query.propertyTypes) {
    const next = listWithout(query.propertyTypes, slug);
    const name = options.propertyTypes.find((type) => type.slug === slug)?.name ?? slug;
    chips.push({
      label: name,
      href: hrefWith(query, { propertyType: next.length ? next.join(",") : undefined }),
    });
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

  for (const count of query.bedrooms) {
    const next = listWithout(query.bedrooms, count);
    chips.push({
      label: count >= 5 ? "5+ BHK" : `${count} BHK`,
      href: hrefWith(query, { bedrooms: next.length ? next.join(",") : undefined }),
    });
  }

  for (const furnishing of query.furnishings) {
    const next = listWithout(query.furnishings, furnishing);
    chips.push({
      label: furnishingLabel[furnishing],
      href: hrefWith(query, { furnishing: next.length ? next.join(",") : undefined }),
    });
  }

  if (query.areaMin !== undefined || query.areaMax !== undefined) {
    const unit = areaUnitLabel[query.areaUnit];
    const min = query.areaMin?.toLocaleString("en-IN");
    const max = query.areaMax?.toLocaleString("en-IN");
    const label = min && max ? `${min}–${max} ${unit}` : max ? `Up to ${max} ${unit}` : `${min}+ ${unit}`;
    chips.push({ label, href: hrefWith(query, { areaMin: undefined, areaMax: undefined, areaType: undefined }) });
  }

  if (query.ready) {
    chips.push({
      label: query.type === "RENT" ? "Available now" : "Ready to move",
      href: hrefWith(query, { ready: undefined }),
    });
  }

  if (query.postedBy) {
    chips.push({ label: query.postedBy === "agent" ? "Agent" : "Owner", href: hrefWith(query, { postedBy: undefined }) });
  }

  if (query.withPhotos) chips.push({ label: "With photos", href: hrefWith(query, { withPhotos: undefined }) });
  if (query.withVideo) chips.push({ label: "With video", href: hrefWith(query, { withVideo: undefined }) });
  if (query.verifiedOnly)
    chips.push({ label: "Physically verified", href: hrefWith(query, { verifiedOnly: undefined }) });

  for (const facing of query.facings) {
    const next = listWithout(query.facings, facing);
    chips.push({
      label: `${facingLabel[facing]} facing`,
      href: hrefWith(query, { facing: next.length ? next.join(",") : undefined }),
    });
  }

  if (query.bathroomsMin !== undefined) {
    chips.push({ label: `${query.bathroomsMin}+ bathrooms`, href: hrefWith(query, { bathroomsMin: undefined }) });
  }

  if (query.floorMin !== undefined || query.floorMax !== undefined) {
    const label =
      query.floorMin !== undefined && query.floorMax !== undefined
        ? `Floor ${query.floorMin}–${query.floorMax}`
        : query.floorMin !== undefined
          ? `Floor ${query.floorMin}+`
          : `Up to floor ${query.floorMax}`;
    chips.push({ label, href: hrefWith(query, { floorMin: undefined, floorMax: undefined }) });
  }

  if (query.maxAgeYears !== undefined) {
    chips.push({
      label: query.maxAgeYears === 0 ? "New construction" : `Up to ${query.maxAgeYears} years old`,
      href: hrefWith(query, { maxAge: undefined }),
    });
  }

  if (query.possessionBy !== undefined) {
    chips.push({ label: `Possession by ${query.possessionBy}`, href: hrefWith(query, { possessionBy: undefined }) });
  }

  for (const slug of query.amenities) {
    const next = listWithout(query.amenities, slug);
    const name = options.amenities?.find((amenity) => amenity.slug === slug)?.name ?? slug;
    chips.push({
      label: name,
      href: hrefWith(query, { amenity: next.length ? next.join(",") : undefined }),
    });
  }

  return chips;
}

export const searchInclude = {
  // Photo cards show uploaded photos only; floor plans and video links stay on the detail page.
  photos: { where: { kind: "PHOTO" as const }, orderBy: { sortOrder: "asc" as const }, take: 4 },
  _count: { select: { photos: { where: { kind: "PHOTO" as const } } } },
  locality: true,
  propertyType: true,
  owner: { select: { name: true, role: true, agencyName: true } },
  verifications: publicVerificationInclude,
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

/** A few more live homes from the same poster (Phase 4.7). */
export async function otherListingsByPoster(
  listing: { id: string; ownerId: string },
  take = 3,
) {
  return db.listing.findMany({
    where: {
      status: "PUBLISHED",
      ownerId: listing.ownerId,
      id: { not: listing.id },
    },
    orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }],
    take,
    include: searchInclude,
  });
}

export type NearbyLocalityRow = {
  id: string;
  name: string;
  slug: string;
  lat: number | null;
  lng: number | null;
  listingCount: number;
  distanceKm: number | null;
};

/** Active localities in the same city that have at least one live listing. */
export async function nearbyLocalities(
  listing: {
    cityId: string | null;
    localityId: string | null;
    locality?: { lat: number | null; lng: number | null } | null;
  },
  take = 4,
): Promise<NearbyLocalityRow[]> {
  if (!listing.cityId) return [];
  const rows = await db.locality.findMany({
    where: {
      cityId: listing.cityId,
      isActive: true,
      ...(listing.localityId ? { id: { not: listing.localityId } } : {}),
      listings: { some: { status: "PUBLISHED" } },
    },
    select: {
      id: true,
      name: true,
      slug: true,
      lat: true,
      lng: true,
      _count: { select: { listings: { where: { status: "PUBLISHED" } } } },
    },
  });

  const origin =
    typeof listing.locality?.lat === "number" && typeof listing.locality?.lng === "number"
      ? { lat: listing.locality.lat, lng: listing.locality.lng }
      : null;
  const withDistance: NearbyLocalityRow[] = rows.map((row) => ({
    id: row.id,
    name: row.name,
    slug: row.slug,
    lat: row.lat,
    lng: row.lng,
    listingCount: row._count.listings,
    distanceKm:
      origin && typeof row.lat === "number" && typeof row.lng === "number"
        ? haversineDistance(origin, { lat: row.lat, lng: row.lng })
        : null,
  }));

  withDistance.sort((a, b) => {
    if (a.distanceKm !== null && b.distanceKm !== null) return a.distanceKm - b.distanceKm;
    if (a.distanceKm === null && b.distanceKm !== null) return 1;
    if (a.distanceKm !== null && b.distanceKm === null) return -1;
    return a.name.localeCompare(b.name);
  });
  return withDistance.slice(0, take);
}

function haversineDistance(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const toRad = (degrees: number) => (degrees * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

/** Rows whose paid Sponsored placement is still in the future. */
export function activeFeaturedWhere(now = new Date()): Prisma.ListingWhereInput {
  return { featured: true, featuredUntil: { gt: now } };
}

/**
 * The saved-search filter map for a query, without pagination or layout.
 * Stored as JSON so it can be read back without guessing string formats.
 */
export function searchFiltersObject(query: SearchQuery): Record<string, string> {
  const params = searchQueryToParams(query);
  params.delete("view");
  return Object.fromEntries(params);
}

/** Reads a stored JSON filter value back into a plain string map. */
export function readStoredFilters(raw: unknown): Record<string, string> {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    if (typeof value === "string" && value) out[key] = value;
    else if (Array.isArray(value) && value.every((item) => typeof item === "string")) {
      out[key] = value.join(",");
    } else if (typeof value === "boolean" && value) {
      out[key] = "1";
    }
  }
  return out;
}

function searchTokens(q: string | undefined): string[] {
  if (!q) return [];
  return unique(
    q
      .toLowerCase()
      .split(/\s+/)
      .map((token) => token.replace(/[^\p{L}\p{N}-]/gu, "").slice(0, 40))
      .filter((token) => token.length >= 1),
  ).slice(0, 5);
}

export function buildWhere(query: SearchQuery): Prisma.ListingWhereInput {
  const where: Prisma.ListingWhereInput = {
    status: "PUBLISHED",
    transactionType: query.type,
    city: { name: site.city },
  };
  const and: Prisma.ListingWhereInput[] = [];

  if (query.localities.length === 1) where.locality = { slug: query.localities[0] };
  else if (query.localities.length > 1) where.locality = { slug: { in: query.localities } };

  if (query.propertyTypes.length > 0 || query.category !== "RESIDENTIAL") {
    where.propertyType = {
      ...(query.propertyTypes.length === 1
        ? { slug: query.propertyTypes[0] }
        : query.propertyTypes.length > 1
          ? { slug: { in: query.propertyTypes } }
          : {}),
      category: query.category,
    };
  } else {
    // Default view is residential; legacy rows without a type stay visible until reviewed.
    and.push({ OR: [{ propertyType: { category: "RESIDENTIAL" } }, { propertyTypeId: null }] });
  }

  const tokens = searchTokens(query.q);
  for (const token of tokens) {
    and.push({
      OR: [
        { title: { contains: token, mode: "insensitive" } },
        { description: { contains: token, mode: "insensitive" } },
        { society: { contains: token, mode: "insensitive" } },
        { locality: { name: { contains: token, mode: "insensitive" } } },
        { propertyType: { name: { contains: token, mode: "insensitive" } } },
      ],
    });
  }

  if (query.bedrooms.length === 1) {
    const count = query.bedrooms[0];
    where.bedrooms = count >= 5 ? { gte: 5 } : count;
  } else if (query.bedrooms.length > 1) {
    and.push({
      OR: query.bedrooms.map((count) => ({ bedrooms: count >= 5 ? { gte: 5 } : count })),
    });
  }

  if (query.furnishings.length === 1) where.furnishing = query.furnishings[0];
  else if (query.furnishings.length > 1) where.furnishing = { in: query.furnishings };

  if (query.facings.length === 1) where.facing = query.facings[0];
  else if (query.facings.length > 1) where.facing = { in: query.facings };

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

  if (query.withPhotos) and.push({ photos: { some: { kind: "PHOTO" } } });
  if (query.withVideo) and.push({ photos: { some: { kind: "VIDEO" } } });
  if (query.verifiedOnly) and.push(physicalVerificationWhere());
  if (query.bathroomsMin !== undefined) where.bathrooms = { gte: query.bathroomsMin };
  if (query.floorMin !== undefined || query.floorMax !== undefined) {
    where.floor = {
      ...(query.floorMin !== undefined ? { gte: query.floorMin } : {}),
      ...(query.floorMax !== undefined ? { lte: query.floorMax } : {}),
    };
  }
  if (query.maxAgeYears !== undefined) where.ageYears = { lte: query.maxAgeYears };
  if (query.possessionBy !== undefined) {
    and.push({
      OR: [{ possessionYear: { lte: query.possessionBy } }, { possessionStatus: "READY" }],
    });
  }
  for (const slug of query.amenities) {
    and.push({ amenities: { some: { amenity: { slug } } } });
  }

  if (and.length > 0) where.AND = and;
  return where;
}

type CandidateRow = {
  id: string;
  title: string;
  description: string;
  society: string | null;
  price: number | null;
  areaValue: number | null;
  areaUnit: AreaUnitKey | null;
  featured: boolean;
  featuredUntil: Date | null;
  publishedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  locality: { name: string } | null;
};

function compareNullable(a: number | null, b: number | null, direction: 1 | -1): number {
  if (a === null && b === null) return 0;
  if (a === null) return 1;
  if (b === null) return -1;
  return (a - b) * direction;
}

function byNewest(a: CandidateRow, b: CandidateRow): number {
  const aDate = (a.publishedAt ?? a.createdAt).getTime();
  const bDate = (b.publishedAt ?? b.createdAt).getTime();
  return bDate - aDate;
}

/**
 * Search with multi-select filters, free text and the Phase 2 sort keys.
 *
 * Sorting over computed values (price per sq ft across units, relevance) is
 * done over the filtered candidate rows; the page's full rows are then loaded
 * once by id. Search performance is measured and slow queries are logged;
 * keyset pagination / cached counts are added only if the p95 budget is exceeded.
 */
export async function searchListings(query: SearchQuery) {
  const startedAt = performance.now();
  const now = new Date();
  const where = buildWhere(query);
  const tokens = searchTokens(query.q);

  const candidates: CandidateRow[] = await db.listing.findMany({
    where,
    select: {
      id: true,
      title: true,
      description: true,
      society: true,
      price: true,
      areaValue: true,
      areaUnit: true,
      featured: true,
      featuredUntil: true,
      publishedAt: true,
      createdAt: true,
      updatedAt: true,
      locality: { select: { name: true } },
    },
  });

  const areaCache = new Map<string, number | null>();
  const areaOf = (row: CandidateRow): number | null => {
    if (!areaCache.has(row.id)) {
      areaCache.set(row.id, areaToSqFt(row.areaValue, row.areaUnit));
    }
    return areaCache.get(row.id) ?? null;
  };

  const scoreOf = (row: CandidateRow): number => {
    if (tokens.length === 0) return 0;
    const title = row.title.toLowerCase();
    const description = row.description.toLowerCase();
    const society = (row.society ?? "").toLowerCase();
    const locality = (row.locality?.name ?? "").toLowerCase();
    let score = 0;
    for (const token of tokens) {
      if (title.includes(token)) score += 6;
      if (society.includes(token)) score += 4;
      if (locality.includes(token)) score += 4;
      if (description.includes(token)) score += 1;
    }
    return score;
  };

  const sortKey: SortKey = query.sort === "relevance" && tokens.length === 0 ? "newest" : query.sort;
  candidates.sort((a, b) => {
    const featuredDiff =
      Number(isFeaturedActive(b, now)) - Number(isFeaturedActive(a, now));
    if (featuredDiff !== 0) return featuredDiff;

    switch (sortKey) {
      case "price_asc":
        return compareNullable(a.price, b.price, 1) || byNewest(a, b);
      case "price_desc":
        return compareNullable(a.price, b.price, -1) || byNewest(a, b);
      case "area_asc":
        return compareNullable(areaOf(a), areaOf(b), 1) || byNewest(a, b);
      case "area_desc":
        return compareNullable(areaOf(a), areaOf(b), -1) || byNewest(a, b);
      case "psf_asc":
        return (
          compareNullable(
            pricePerSqFtValue(a.price, a.areaValue, a.areaUnit),
            pricePerSqFtValue(b.price, b.areaValue, b.areaUnit),
            1,
          ) || byNewest(a, b)
        );
      case "psf_desc":
        return (
          compareNullable(
            pricePerSqFtValue(a.price, a.areaValue, a.areaUnit),
            pricePerSqFtValue(b.price, b.areaValue, b.areaUnit),
            -1,
          ) || byNewest(a, b)
        );
      case "updated": {
        const diff = b.updatedAt.getTime() - a.updatedAt.getTime();
        return diff !== 0 ? diff : byNewest(a, b);
      }
      case "relevance": {
        const diff = scoreOf(b) - scoreOf(a);
        return diff !== 0 ? diff : byNewest(a, b);
      }
      case "newest":
      default:
        return byNewest(a, b);
    }
  });

  const total = candidates.length;
  const skip = (query.page - 1) * SEARCH_PAGE_SIZE;
  const pageIds = candidates.slice(skip, skip + SEARCH_PAGE_SIZE).map((row) => row.id);

  type SearchRow = Prisma.ListingGetPayload<{ include: typeof searchInclude }>;
  let rows: SearchRow[] = [];
  if (pageIds.length > 0) {
    const fullRows = await db.listing.findMany({
      where: { id: { in: pageIds } },
      include: searchInclude,
    });
    const byId = new Map(fullRows.map((row) => [row.id, row]));
    rows = pageIds
      .map((id) => byId.get(id))
      .filter((row): row is SearchRow => row !== undefined);
  }

  const durationMs = performance.now() - startedAt;
  if (durationMs > 500) {
    console.warn(
      JSON.stringify({
        level: "warn",
        type: "search.slow",
        durationMs: Math.round(durationMs),
        candidates: total,
        page: query.page,
      }),
    );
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
  const [localities, propertyTypes, amenities] = await Promise.all([
    db.locality.findMany({
      where: { isActive: true, city: { name: site.city } },
      orderBy: { name: "asc" },
      select: { name: true, slug: true },
    }),
    db.propertyType.findMany({
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      select: { name: true, slug: true, category: true },
    }),
    db.amenity.findMany({
      where: { isActive: true },
      orderBy: [{ category: "asc" }, { sortOrder: "asc" }],
      select: { name: true, slug: true, category: true },
    }),
  ]);
  return { localities, propertyTypes, amenities };
}
