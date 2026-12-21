import type { Prisma } from "@prisma/client";
import { site } from "@/config/site";
import { db } from "@/server/db";
import { parseSearchParams, type SearchQuery } from "@/server/listings/search";

/**
 * Curated landing pages for organic search.
 *
 * Only pages backed by real listings are published and linked. The page copy is
 * written per page (and per locality, from Locality.about), never auto-generated
 * filler, so we do not create thin doorway pages.
 */

export const LANDING_MIN_LISTINGS = 1;

export type Deal = "BUY" | "RENT";

export type BudgetLanding = {
  slug: string;
  deal: Deal;
  label: string;
  min?: number;
  max?: number;
};

export const BUDGET_LANDINGS: BudgetLanding[] = [
  { slug: "under-50-lakh-flats-for-sale", deal: "BUY", label: "Under ₹50 L", max: 5_000_000 },
  { slug: "50-lakh-to-1-crore-flats-for-sale", deal: "BUY", label: "₹50 L – ₹1 Cr", min: 5_000_000, max: 10_000_000 },
  { slug: "1-crore-to-2-crore-flats-for-sale", deal: "BUY", label: "₹1 – 2 Cr", min: 10_000_000, max: 20_000_000 },
  { slug: "above-2-crore-flats-for-sale", deal: "BUY", label: "Above ₹2 Cr", min: 20_000_000 },
  { slug: "under-15000-flats-for-rent", deal: "RENT", label: "Under ₹15,000", max: 15_000 },
  { slug: "15000-to-30000-flats-for-rent", deal: "RENT", label: "₹15,000 – ₹30,000", min: 15_000, max: 30_000 },
  { slug: "30000-to-50000-flats-for-rent", deal: "RENT", label: "₹30,000 – ₹50,000", min: 30_000, max: 50_000 },
  { slug: "above-50000-flats-for-rent", deal: "RENT", label: "Above ₹50,000", min: 50_000 },
];

const ACTION_DEAL: Record<string, Deal> = {
  "flats-for-sale": "BUY",
  "flats-for-rent": "RENT",
};

const BHK_ACTION = /^([1-5])-bhk-flats-for-(sale|rent)$/;

export function dealAction(deal: Deal): string {
  return deal === "RENT" ? "flats-for-rent" : "flats-for-sale";
}

export function dealWord(deal: Deal): string {
  return deal === "RENT" ? "for rent" : "for sale";
}

function buildQuery(input: {
  deal: Deal;
  locality?: string;
  propertyType?: string;
  bedrooms?: number;
  minPrice?: number;
  maxPrice?: number;
}): SearchQuery {
  const params: Record<string, string> = {
    type: input.deal === "RENT" ? "rent" : "buy",
    view: "grid",
  };
  if (input.locality) params.locality = input.locality;
  if (input.propertyType) params.propertyType = input.propertyType;
  if (input.bedrooms) params.bedrooms = String(input.bedrooms);
  if (input.minPrice !== undefined) params.minPrice = String(input.minPrice);
  if (input.maxPrice !== undefined) params.maxPrice = String(input.maxPrice);
  return parseSearchParams(params);
}

export type LandingConfig = {
  kind: "city" | "locality" | "locality-bhk" | "property-type" | "budget";
  city: { id: string; name: string; slug: string };
  deal: Deal;
  query: SearchQuery;
  canonicalPath: string;
  heading: string;
  title: string;
  description: string;
  intro: string;
  breadcrumbs: { label: string; href?: string }[];
  localityName?: string;
  localitySlug?: string;
  about?: string | null;
  propertyTypeName?: string;
  budgetSlug?: string;
  bedrooms?: number;
};

type Segments = {
  city: { id: string; name: string; slug: string };
  segments: string[];
};

async function loadCity(citySlug: string): Promise<Segments["city"] | null> {
  const city = await db.city.findUnique({
    where: { slug: citySlug },
    select: { id: true, name: true, slug: true },
  });
  // Phase 9 lifts the single-city restriction. Until search is city-aware,
  // only the launch city may have live landing pages.
  if (!city || city.name !== site.city) return null;
  return city;
}

function cityCrumbs(city: Segments["city"], deal: Deal): { label: string; href: string } {
  return {
    label: `Flats ${dealWord(deal)} in ${city.name}`,
    href: `/${city.slug}/${dealAction(deal)}`,
  };
}

/** Turns a URL path under /[city]/[...slug] into a landing page definition. */
export async function resolveLanding(citySlug: string, rawSegments: string[]): Promise<LandingConfig | null> {
  const city = await loadCity(citySlug);
  if (!city) return null;
  const segments = rawSegments.map((segment) => segment.toLowerCase());
  if (segments.length === 0) return null;

  const canonicalPath = `/${city.slug}/${segments.join("/")}`;

  // /[city]/flats-for-sale or /[city]/flats-for-rent
  if (segments.length === 1 && ACTION_DEAL[segments[0]]) {
    const deal = ACTION_DEAL[segments[0]];
    const word = dealWord(deal);
    return {
      kind: "city",
      city,
      deal,
      query: buildQuery({ deal }),
      canonicalPath,
      heading: `Flats ${word} in ${city.name}`,
      title: `Flats ${word} in ${city.name}`,
      description: `Browse live flats and apartments ${word} in ${city.name}. Every listing is checked by a person, and you can contact the owner directly.`,
      intro: `Every live home ${word} in ${city.name} that matches your search appears here. Listings are posted by owners and agents and reviewed by a person before they go live.`,
      breadcrumbs: [{ label: "Home", href: "/" }, { label: `Flats ${word} in ${city.name}` }],
    };
  }

  // /[city]/{budget-slug}
  if (segments.length === 1) {
    const budget = BUDGET_LANDINGS.find((item) => item.slug === segments[0]);
    if (budget) {
      const word = dealWord(budget.deal);
      return {
        kind: "budget",
        city,
        deal: budget.deal,
        query: buildQuery({ deal: budget.deal, minPrice: budget.min, maxPrice: budget.max }),
        canonicalPath,
        heading: `Flats ${budget.label} ${word} in ${city.name}`,
        title: `Flats ${budget.label} ${word} in ${city.name}`,
        description: `Homes priced ${budget.label} ${word} in ${city.name}. Compare live listings by size, locality and price.`,
        intro: `Live homes priced ${budget.label} ${word} in ${city.name}. Use the locality and size links below to narrow the list.`,
        breadcrumbs: [
          { label: "Home", href: "/" },
          cityCrumbs(city, budget.deal),
          { label: `Flats ${budget.label} ${word}` },
        ],
        budgetSlug: budget.slug,
      };
    }
  }

  // /[city]/{property-type-slug}-for-sale|rent
  if (segments.length === 1) {
    const match = /^(.+)-for-(sale|rent)$/.exec(segments[0]);
    if (match) {
      const typeSlug = match[1];
      const deal: Deal = match[2] === "rent" ? "RENT" : "BUY";
      const propertyType = await db.propertyType.findUnique({
        where: { slug: typeSlug },
        select: { name: true, slug: true },
      });
      if (propertyType) {
        const word = dealWord(deal);
        return {
          kind: "property-type",
          city,
          deal,
          query: buildQuery({ deal, propertyType: propertyType.slug }),
          canonicalPath,
          heading: `${propertyType.name} ${word} in ${city.name}`,
          title: `${propertyType.name} ${word} in ${city.name}`,
          description: `Find ${propertyType.name.toLowerCase()} ${word} in ${city.name}. Live listings with photos, price and area, checked by a person.`,
          intro: `Live ${propertyType.name.toLowerCase()} listings ${word} in ${city.name}. Change the locality or budget below to refine the list.`,
          breadcrumbs: [
            { label: "Home", href: "/" },
            cityCrumbs(city, deal),
            { label: `${propertyType.name} ${word}` },
          ],
          propertyTypeName: propertyType.name,
        };
      }
    }
  }

  // /[city]/[locality]/flats-for-sale|rent or /[city]/[locality]/{n}-bhk-flats-for-sale|rent
  if (segments.length === 2) {
    const [localitySlug, action] = segments;
    const dealFromAction = ACTION_DEAL[action];
    const bhkMatch = BHK_ACTION.exec(action);
    if (!dealFromAction && !bhkMatch) return null;

    const locality = await db.locality.findFirst({
      where: { slug: localitySlug, cityId: city.id, isActive: true },
      select: { id: true, name: true, slug: true, about: true },
    });
    if (!locality) return null;

    const deal: Deal = dealFromAction ?? (bhkMatch![2] === "rent" ? "RENT" : "BUY");
    const bedrooms = bhkMatch ? Number(bhkMatch[1]) : undefined;
    const word = dealWord(deal);
    const baseCrumb = {
      label: `Flats ${word} in ${locality.name}`,
      href: `/${city.slug}/${locality.slug}/${dealAction(deal)}`,
    };

    if (bedrooms) {
      return {
        kind: "locality-bhk",
        city,
        deal,
        query: buildQuery({ deal, locality: locality.slug, bedrooms }),
        canonicalPath,
        heading: `${bedrooms} BHK flats ${word} in ${locality.name}, ${city.name}`,
        title: `${bedrooms} BHK flats ${word} in ${locality.name}, ${city.name}`,
        description: `${bedrooms} BHK homes ${word} in ${locality.name}, ${city.name}. Compare live listings by price, area and furnishing.`,
        intro: `Live ${bedrooms} BHK homes ${word} in ${locality.name}, ${city.name}. Each listing is reviewed by a person before it appears.`,
        breadcrumbs: [
          { label: "Home", href: "/" },
          cityCrumbs(city, deal),
          baseCrumb,
          { label: `${bedrooms} BHK ${word}` },
        ],
        localityName: locality.name,
        localitySlug: locality.slug,
        about: locality.about,
        bedrooms,
      };
    }

    return {
      kind: "locality",
      city,
      deal,
      query: buildQuery({ deal, locality: locality.slug }),
      canonicalPath,
      heading: `Flats ${word} in ${locality.name}, ${city.name}`,
      title: `Flats ${word} in ${locality.name}, ${city.name}`,
      description: `Live flats and apartments ${word} in ${locality.name}, ${city.name}. Compare price, area and BHK, and contact owners directly.`,
      intro:
        locality.about?.trim() ||
        `Live homes ${word} in ${locality.name}, ${city.name}. Every listing is posted by an owner or agent and checked by a person before it appears.`,
      breadcrumbs: [{ label: "Home", href: "/" }, cityCrumbs(city, deal), { label: `Flats ${word} in ${locality.name}` }],
      localityName: locality.name,
      localitySlug: locality.slug,
      about: locality.about,
    };
  }

  return null;
}

/** /[city]/[locality] redirects to the canonical deal landing. */
export async function localityRedirectTarget(citySlug: string, rawSegments: string[]): Promise<string | null> {
  if (rawSegments.length !== 1) return null;
  const city = await loadCity(citySlug);
  if (!city) return null;
  const slug = rawSegments[0].toLowerCase();
  const locality = await db.locality.findFirst({
    where: { slug, cityId: city.id, isActive: true },
    select: { slug: true },
  });
  return locality ? `/${city.slug}/${locality.slug}/${dealAction("BUY")}` : null;
}

export type LandingInventory = {
  citySlug: string | null;
  totals: Record<Deal, number>;
  localities: {
    slug: string;
    name: string;
    sale: number;
    rent: number;
    bhk: Record<Deal, Record<number, number>>;
  }[];
  propertyTypes: { slug: string; name: string; sale: number; rent: number }[];
  budgets: { budget: BudgetLanding; count: number }[];
};

function budgetWhere(budget: BudgetLanding): Prisma.ListingWhereInput {
  const filter: Prisma.IntNullableFilter = {};
  if (budget.min !== undefined) filter.gte = budget.min;
  if (budget.max !== undefined) filter.lte = budget.max;
  return Object.keys(filter).length > 0 ? { price: filter } : {};
}

/** Live counts backing landing-page links, the sitemap and the gates. */
export async function getLandingInventory(): Promise<LandingInventory> {
  const base: Prisma.ListingWhereInput = { status: "PUBLISHED", city: { name: site.city } };
  const [city, localities, propertyTypes, byLocality, byType, totals, budgetCounts] = await Promise.all([
    db.city.findUnique({ where: { name: site.city }, select: { slug: true } }),
    db.locality.findMany({
      where: { isActive: true, city: { name: site.city } },
      orderBy: { name: "asc" },
      select: { id: true, slug: true, name: true },
    }),
    db.propertyType.findMany({
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      select: { id: true, slug: true, name: true },
    }),
    db.listing.groupBy({
      by: ["localityId", "transactionType", "bedrooms"],
      where: { ...base, localityId: { not: null } },
      _count: { _all: true },
    }),
    db.listing.groupBy({
      by: ["propertyTypeId", "transactionType"],
      where: { ...base, propertyTypeId: { not: null } },
      _count: { _all: true },
    }),
    db.listing.groupBy({ by: ["transactionType"], where: base, _count: { _all: true } }),
    Promise.all(
      BUDGET_LANDINGS.map(async (budget) => ({
        budget,
        count: await db.listing.count({
          where: { ...base, transactionType: budget.deal, ...budgetWhere(budget) },
        }),
      })),
    ),
  ]);

  const emptyBhk = (): Record<Deal, Record<number, number>> => ({ BUY: {}, RENT: {} });
  const localityStats = new Map<string, { sale: number; rent: number; bhk: Record<Deal, Record<number, number>> }>();
  for (const row of byLocality) {
    if (!row.localityId) continue;
    const deal: Deal = row.transactionType === "RENT" ? "RENT" : "BUY";
    const entry = localityStats.get(row.localityId) ?? { sale: 0, rent: 0, bhk: emptyBhk() };
    const count = row._count._all;
    if (deal === "RENT") entry.rent += count;
    else entry.sale += count;
    if (row.bedrooms && row.bedrooms >= 1 && row.bedrooms <= 5) {
      entry.bhk[deal][row.bedrooms] = (entry.bhk[deal][row.bedrooms] ?? 0) + count;
    }
    localityStats.set(row.localityId, entry);
  }

  const typeStats = new Map<string, { sale: number; rent: number }>();
  for (const row of byType) {
    if (!row.propertyTypeId) continue;
    const entry = typeStats.get(row.propertyTypeId) ?? { sale: 0, rent: 0 };
    if (row.transactionType === "RENT") entry.rent += row._count._all;
    else entry.sale += row._count._all;
    typeStats.set(row.propertyTypeId, entry);
  }

  const totalMap: Record<Deal, number> = { BUY: 0, RENT: 0 };
  for (const row of totals) {
    if (row.transactionType === "RENT") totalMap.RENT = row._count._all;
    else totalMap.BUY = row._count._all;
  }

  return {
    citySlug: city?.slug ?? null,
    totals: totalMap,
    localities: localities.map((locality) => {
      const stat = localityStats.get(locality.id) ?? { sale: 0, rent: 0, bhk: emptyBhk() };
      return { slug: locality.slug, name: locality.name, ...stat };
    }),
    propertyTypes: propertyTypes.map((type) => {
      const stat = typeStats.get(type.id) ?? { sale: 0, rent: 0 };
      return { slug: type.slug, name: type.name, ...stat };
    }),
    budgets: budgetCounts,
  };
}

export type LandingLinkGroup = {
  title: string;
  links: { label: string; href: string }[];
};

/** Internal links between landing pages, gated on live listing counts. */
export function relatedLandingGroups(
  config: LandingConfig,
  inventory: LandingInventory,
): LandingLinkGroup[] {
  const citySlug = config.city.slug;
  const deal = config.deal;
  const word = dealWord(deal);
  const groups: LandingLinkGroup[] = [];

  if ((config.kind === "locality" || config.kind === "locality-bhk") && config.localitySlug) {
    const locality = inventory.localities.find((row) => row.slug === config.localitySlug);
    if (locality) {
      const sizes = [1, 2, 3, 4, 5]
        .filter((count) => (locality.bhk[deal][count] ?? 0) >= LANDING_MIN_LISTINGS)
        .map((count) => ({
          label: `${count} BHK ${word}`,
          href: `/${citySlug}/${locality.slug}/${count}-bhk-flats-for-${deal === "RENT" ? "rent" : "sale"}`,
        }))
        .filter((link) => link.href !== config.canonicalPath);
      if (sizes.length > 0) groups.push({ title: `Homes in ${locality.name} by size`, links: sizes });

      const otherDeal: Deal = deal === "BUY" ? "RENT" : "BUY";
      const otherCount = otherDeal === "RENT" ? locality.rent : locality.sale;
      if (otherCount >= LANDING_MIN_LISTINGS) {
        groups.push({
          title: `In ${locality.name}`,
          links: [
            {
              label: `Flats ${dealWord(otherDeal)} in ${locality.name}`,
              href: `/${citySlug}/${locality.slug}/${dealAction(otherDeal)}`,
            },
          ],
        });
      }
    }
  }

  const localityLinks = inventory.localities
    .filter((row) => (deal === "RENT" ? row.rent : row.sale) >= LANDING_MIN_LISTINGS)
    .sort((a, b) => {
      const aCount = deal === "RENT" ? a.rent : a.sale;
      const bCount = deal === "RENT" ? b.rent : b.sale;
      return bCount - aCount || a.name.localeCompare(b.name);
    })
    .slice(0, 12)
    .map((row) => ({
      label: `Flats ${word} in ${row.name}`,
      href: `/${citySlug}/${row.slug}/${dealAction(deal)}`,
    }))
    .filter((link) => link.href !== config.canonicalPath);
  if (localityLinks.length > 0) groups.push({ title: `Flats ${word} by locality`, links: localityLinks });

  const budgetLinks = inventory.budgets
    .filter(
      (row) =>
        row.budget.deal === deal &&
        row.count >= LANDING_MIN_LISTINGS &&
        row.budget.slug !== config.budgetSlug,
    )
    .map((row) => ({
      label: `Flats ${row.budget.label} ${word}`,
      href: `/${citySlug}/${row.budget.slug}`,
    }));
  if (budgetLinks.length > 0) groups.push({ title: "Browse by budget", links: budgetLinks });

  const typeLinks = inventory.propertyTypes
    .filter((row) => (deal === "RENT" ? row.rent : row.sale) >= LANDING_MIN_LISTINGS)
    .map((row) => ({
      label: `${row.name} ${word}`,
      href: `/${citySlug}/${row.slug}-for-${deal === "RENT" ? "rent" : "sale"}`,
    }))
    .filter((link) => link.href !== config.canonicalPath);
  if (typeLinks.length > 0) groups.push({ title: "Browse by property type", links: typeLinks });

  return groups;
}

/** Lightweight link block for the site footer: live localities and city links. */
export async function footerLandingLinks(): Promise<{
  cityLinks: { label: string; href: string }[];
  localityLinks: { label: string; href: string }[];
  budgetLinks: { label: string; href: string }[];
}> {
  const inventory = await getLandingInventory();
  if (!inventory.citySlug) return { cityLinks: [], localityLinks: [], budgetLinks: [] };
  const citySlug = inventory.citySlug;
  const cityLinks: { label: string; href: string }[] = [];
  if (inventory.totals.BUY >= LANDING_MIN_LISTINGS) {
    cityLinks.push({ label: "Flats for sale", href: `/${citySlug}/flats-for-sale` });
  }
  if (inventory.totals.RENT >= LANDING_MIN_LISTINGS) {
    cityLinks.push({ label: "Flats for rent", href: `/${citySlug}/flats-for-rent` });
  }
  const localityLinks = inventory.localities
    .filter((row) => row.sale + row.rent >= LANDING_MIN_LISTINGS)
    .sort((a, b) => b.sale + b.rent - (a.sale + a.rent) || a.name.localeCompare(b.name))
    .slice(0, 6)
    .map((row) => ({
      label: row.sale >= row.rent ? `Homes in ${row.name}` : `Rentals in ${row.name}`,
      href: `/${citySlug}/${row.slug}/${row.sale >= row.rent ? "flats-for-sale" : "flats-for-rent"}`,
    }));
  const budgetLinks = inventory.budgets
    .filter((row) => row.count >= LANDING_MIN_LISTINGS)
    .slice(0, 4)
    .map((row) => ({
      label: `Flats ${row.budget.label} ${dealWord(row.budget.deal)}`,
      href: `/${citySlug}/${row.budget.slug}`,
    }));
  return { cityLinks, localityLinks, budgetLinks };
}
