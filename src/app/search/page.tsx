import type { Metadata } from "next";
import Link from "next/link";
import { site } from "@/config/site";
import { Button, EmptyState, FilterChip, Icon, Input, Notice, PageHeader, Pagination } from "@/components/ui";
import { ListingCard, ListingRow } from "@/components/listings/ListingCard";
import { MobileFilters } from "@/components/search/MobileFilters";
import { NavSelect } from "@/components/search/NavSelect";
import { SearchBar } from "@/components/search/SearchBar";
import { SearchMap } from "@/components/search/SearchMap";
import { SearchFilters, type FilterValues } from "@/components/search/SearchFilters";
import { BUDGET_BANDS } from "@/lib/budgets";
import { formatShortPrice } from "@/lib/format";
import { isFeaturedActive } from "@/lib/featured";
import { listingMapPoint } from "@/lib/geo";
import { getCurrentUser } from "@/server/auth/session";
import { saveSearchAction } from "@/app/actions/saved-searches";
import {
  ALL_FILTER_CHANGES,
  activeFilterChips,
  filterHrefs,
  hasFilters,
  hrefWith,
  parseSearchParams,
  searchListings,
  searchOptions,
  searchQueryToParams,
  SEARCH_PAGE_SIZE,
  type SearchQuery,
  type SortKey,
} from "@/server/listings/search";

function placeLabel(query: SearchQuery): string {
  if (query.localities.length === 0) return site.city;
  return query.localities.map((slug) => slug.replace(/-/g, " ")).join(", ");
}

function categoryNoun(query: SearchQuery): string {
  if (query.category === "PLOT") return "Plots and land";
  if (query.category === "COMMERCIAL") return "Commercial spaces";
  return "Homes";
}

export async function generateMetadata({ searchParams }: PageProps<"/search">): Promise<Metadata> {
  const query = parseSearchParams(await searchParams);
  const word = query.type === "RENT" ? "for rent" : "for sale";
  const place = placeLabel(query);
  const size = query.bedrooms.length
    ? query.bedrooms.map((count) => (count >= 5 ? "5+ BHK" : `${count} BHK`)).join(", ")
    : categoryNoun(query).toLowerCase();
  const extra = query.q ? ` matching “${query.q}”` : "";
  return {
    title: `${size} ${word} in ${place}${extra}`,
    description: `Search ${word} ${categoryNoun(query).toLowerCase()} in ${place} on ${site.name}. Compare price, area and locality and contact owners directly.`,
    // Search result combinations are kept out of the index; curated landing pages are indexed instead.
    robots: { index: false, follow: true },
  };
}

const sortLabels: Record<SortKey, string> = {
  newest: "Newest",
  relevance: "Relevance",
  price_asc: "Price: low to high",
  price_desc: "Price: high to low",
  area_asc: "Area: small to large",
  area_desc: "Area: large to small",
  psf_asc: "Price per sq ft: low to high",
  psf_desc: "Price per sq ft: high to low",
  updated: "Recently updated",
};

function makeHref(query: SearchQuery, changes: Record<string, string | undefined> = {}, page?: number) {
  return hrefWith(query, changes, page);
}

const CLEARED = ALL_FILTER_CHANGES;

export default async function SearchPage({ searchParams }: PageProps<"/search">) {
  const params = await searchParams;
  const query = parseSearchParams(params);
  const renting = query.type === "RENT";
  const typeLabel = renting ? "for rent" : "for sale";
  const deal = renting ? "rent" : "buy";

  const [{ rows, total, totalPages }, options, user] = await Promise.all([
    searchListings(query),
    searchOptions(),
    getCurrentUser(),
  ]);

  const localityNames = query.localities.map(
    (slug) => options.localities.find((locality) => locality.slug === slug)?.name ?? slug.replace(/-/g, " "),
  );
  const place = localityNames.length > 0 ? localityNames.join(", ") : site.city;
  const noun = categoryNoun(query);
  const heading = `${noun} ${typeLabel} in ${place}`;
  const summary = `${total} ${total === 1 ? "result" : "results"} ${typeLabel} in ${place}`;
  const grid = query.view === "grid";
  const viewingMap = query.view === "map";

  const chips = activeFilterChips(query, options);
  const filtersActive = hasFilters(query);
  const clearHref = makeHref(query, CLEARED);

  // Keyword bar keeps the current filters but replaces the keyword.
  const preservedParams = searchQueryToParams(query);
  preservedParams.delete("q");
  preservedParams.delete("page");
  preservedParams.delete("type");
  const preserved = Array.from(preservedParams.entries());

  // Sort, view and the phone quick filters each carry their own URL.
  const sortOptions = (Object.keys(sortLabels) as SortKey[])
    .filter((key) => key !== "relevance" || Boolean(query.q))
    .map((key) => ({
      value: key,
      label: sortLabels[key],
      href: makeHref(query, { sort: key === (query.q ? "relevance" : "newest") ? undefined : key }),
    }));

  const bands = BUDGET_BANDS[deal];
  const bandHref = (band: (typeof bands)[number]) =>
    makeHref(query, {
      minPrice: band.min === undefined ? undefined : String(band.min),
      maxPrice: band.max === undefined ? undefined : String(band.max),
    });
  const budgetBands = bands.map((band) => ({
    label: band.label,
    href: bandHref(band),
    active: query.minPrice === band.min && query.maxPrice === band.max,
  }));

  const bandIndex = bands.findIndex((band) => band.min === query.minPrice && band.max === query.maxPrice);
  const budgetQuickOptions = [
    ...(bandIndex === -1
      ? [
          {
            value: "",
            label: "Custom budget",
            href: makeHref(query, {
              minPrice: query.minPrice === undefined ? undefined : String(query.minPrice),
              maxPrice: query.maxPrice === undefined ? undefined : String(query.maxPrice),
            }),
          },
        ]
      : []),
    ...bands.map((band, index) => ({ value: String(index), label: band.label, href: bandHref(band) })),
  ];
  const localityQuickOptions = [
    {
      value: "",
      label: query.localities.length > 1 ? `${query.localities.length} localities` : `All of ${site.city}`,
      href: makeHref(query, { locality: undefined }),
    },
    ...options.localities.map((locality) => ({
      value: locality.slug,
      label: locality.name,
      href: makeHref(query, { locality: locality.slug }),
    })),
  ];
  const bhkQuickOptions = [
    {
      value: "",
      label: query.bedrooms.length > 1 ? `${query.bedrooms.length} BHK options` : "Any BHK",
      href: makeHref(query, { bedrooms: undefined }),
    },
    ...[1, 2, 3, 4, 5].map((count) => ({
      value: String(count),
      label: count === 5 ? "5+ BHK" : `${count} BHK`,
      href: makeHref(query, { bedrooms: String(count) }),
    })),
  ];

  const filterValues: FilterValues = {
    type: deal,
    q: query.q ?? "",
    category: query.category,
    localities: query.localities,
    minPrice: query.minPrice === undefined ? "" : String(query.minPrice),
    maxPrice: query.maxPrice === undefined ? "" : String(query.maxPrice),
    bedrooms: query.bedrooms.map(String),
    propertyTypes: query.propertyTypes,
    furnishings: query.furnishings,
    areaMin: query.areaMin === undefined ? "" : String(query.areaMin),
    areaMax: query.areaMax === undefined ? "" : String(query.areaMax),
    areaUnit: query.areaUnit,
    areaType: query.areaType ?? "",
    ready: query.ready,
    postedBy: query.postedBy ?? "",
    withPhotos: query.withPhotos,
    withVideo: query.withVideo,
    verifiedOnly: query.verifiedOnly,
    facings: query.facings,
    bathroomsMin: query.bathroomsMin === undefined ? "" : String(query.bathroomsMin),
    floorMin: query.floorMin === undefined ? "" : String(query.floorMin),
    floorMax: query.floorMax === undefined ? "" : String(query.floorMax),
    maxAge: query.maxAgeYears === undefined ? "" : String(query.maxAgeYears),
    possessionBy: query.possessionBy === undefined ? "" : String(query.possessionBy),
    amenities: query.amenities,
    sort: query.sort,
    view: query.view,
  };

  // Save-search form: the exact filters without pagination, and a plain default name.
  const currentHref = makeHref(query);
  const currentQuery = currentHref.slice(currentHref.indexOf("?") + 1);
  const defaultSearchName = [
    query.bedrooms.length
      ? query.bedrooms.map((count) => (count >= 5 ? "5+ BHK" : `${count} BHK`)).join(", ")
      : null,
    query.category === "RESIDENTIAL" ? null : noun,
    typeLabel,
    `in ${place}`,
  ]
    .filter(Boolean)
    .join(" ");
  const savedNow = params.saved === "1";
  const savedError = typeof params.savedErr === "string" ? params.savedErr : null;

  const filterForm = (idPrefix: string) => (
    <SearchFilters
      idPrefix={idPrefix}
      values={filterValues}
      options={options}
      budgetBands={budgetBands}
      clearHref={clearHref}
      hasFilters={filtersActive}
    />
  );

  const viewClass = (active: boolean) =>
    `inline-flex size-9 items-center justify-center rounded-full transition-colors duration-[var(--duration-fast)] ${
      active ? "bg-brand text-white" : "text-ink-soft hover:text-ink"
    }`;

  const pins = rows.flatMap((listing) => {
    const point = listingMapPoint(listing);
    if (!point) return [];
    return [
      {
        id: listing.id,
        lat: point.lat,
        lng: point.lng,
        title: listing.title || "Home",
        price: listing.price === null ? "Price on request" : formatShortPrice(listing.price, listing.pricePeriod),
        meta: [
          listing.bedrooms ? `${listing.bedrooms} BHK` : null,
          listing.locality?.name ?? null,
          listing.areaValue && listing.areaUnit ? `${listing.areaValue.toLocaleString("en-IN")} ${listing.areaUnit.replace("_", " ").toLowerCase()}` : null,
        ]
          .filter(Boolean)
          .join(" · "),
        href: `/property/${listing.id}`,
        featured: isFeaturedActive(listing),
      },
    ];
  });

  return (
    <div className="flex flex-col gap-5 py-2">
      <PageHeader
        title={heading}
        description={summary}
        actions={
          <>
            <NavSelect id="sort" label="Sort" value={query.sort} options={sortOptions} />
            <div
              role="group"
              aria-label="Results layout"
              className="flex items-center gap-1 rounded-full border border-line bg-surface p-1"
            >
              <Link
                href={makeHref(query, { view: undefined })}
                aria-current={!grid && !viewingMap ? "true" : undefined}
                aria-label="List view"
                className={viewClass(!grid && !viewingMap)}
              >
                <Icon name="list" size={16} />
              </Link>
              <Link
                href={makeHref(query, { view: "grid" })}
                aria-current={grid ? "true" : undefined}
                aria-label="Grid view"
                className={viewClass(grid)}
              >
                <Icon name="grid" size={16} />
              </Link>
              <Link
                href={makeHref(query, { view: "map" })}
                aria-current={viewingMap ? "true" : undefined}
                aria-label="Map view"
                className={viewClass(viewingMap)}
              >
                <Icon name="map-pin" size={16} />
              </Link>
            </div>
          </>
        }
      />

      <SearchBar type={deal} defaultQuery={query.q ?? ""} preserved={preserved} />

      {savedNow || savedError ? (
        <Notice tone={savedError ? "danger" : "success"}>
          {savedNow ? (
            <>
              Search saved. We email you when new homes match.{" "}
              <Link href="/account/saved-searches" className="font-medium underline underline-offset-2">
                See saved searches
              </Link>
            </>
          ) : (
            savedError
          )}
        </Notice>
      ) : null}

      {chips.length > 0 ? (
        <div className="flex flex-wrap items-center gap-1.5">
          {chips.map((chip) => (
            <FilterChip key={`${chip.label}-${chip.href}`} href={chip.href}>
              {chip.label}
            </FilterChip>
          ))}
          <Link href={clearHref} className="ml-1 text-sm text-brand underline underline-offset-2 hover:text-brand-dark">
            Clear all
          </Link>
        </div>
      ) : null}

      {user ? (
        <form id="save-search-form" action={saveSearchAction} className="flex flex-wrap items-end gap-2">
          <input type="hidden" name="query" value={currentQuery} />
          <input type="hidden" name="back" value={currentHref} />
          <div className="w-full max-w-xs">
            <Input
              id="save-search-name"
              label="Save this search"
              name="name"
              required
              minLength={2}
              maxLength={80}
              defaultValue={defaultSearchName}
              size="sm"
            />
          </div>
          <Button type="submit" variant="secondary" size="sm">
            Save search
          </Button>
        </form>
      ) : (
        <p className="text-sm text-ink-soft">
          <Link
            href={`/login?next=${encodeURIComponent(currentHref)}`}
            className="font-medium text-brand underline underline-offset-2"
          >
            Log in
          </Link>{" "}
          to save this search and run it again later.
        </p>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[280px_minmax(0,1fr)]">
        <aside className="hidden lg:block">
          <div className="sticky top-24 rounded-[var(--radius-md)] border border-line bg-surface p-4">
            <p className="mb-3 text-sm font-medium text-ink">Filters</p>
            {filterForm("d")}
          </div>
        </aside>

        <div className="flex min-w-0 flex-col gap-4">
          <div className="flex flex-col gap-2 lg:hidden">
            <MobileFilters count={chips.length}>{filterForm("m")}</MobileFilters>
            <div className="grid grid-cols-3 gap-2">
              <NavSelect
                id="quick-locality"
                label="Locality"
                labelHidden
                value={query.localities.length === 1 ? query.localities[0] : ""}
                options={localityQuickOptions}
              />
              <NavSelect
                id="quick-budget"
                label="Budget"
                labelHidden
                value={bandIndex === -1 ? "" : String(bandIndex)}
                options={budgetQuickOptions}
              />
              <NavSelect
                id="quick-bhk"
                label="BHK"
                labelHidden
                value={query.bedrooms.length === 1 ? String(query.bedrooms[0]) : ""}
                options={bhkQuickOptions}
              />
            </div>
          </div>

          {rows.length === 0 ? (
            <EmptyState
              title={`No ${noun.toLowerCase()} ${typeLabel} with these filters`}
              description="Remove one filter to see more homes. Every published listing that matches is shown."
              action={
                <ul className="flex flex-col gap-2 text-sm sm:flex-row sm:flex-wrap sm:gap-x-4">
                  {filterHrefs(query)
                    .filter((way) => !way.label.startsWith("All homes"))
                    .map((way) => (
                      <li key={way.label}>
                        <Link href={way.href} className="font-medium text-brand hover:underline">
                          {way.label}
                        </Link>
                      </li>
                    ))}
                </ul>
              }
              secondaryAction={
                user ? (
                  <Button type="submit" form="save-search-form" variant="secondary" size="sm">
                    Save this search
                  </Button>
                ) : (
                  <Link
                    href={`/login?next=${encodeURIComponent(currentHref)}`}
                    className="text-sm font-medium text-brand hover:underline"
                  >
                    Log in to save searches
                  </Link>
                )
              }
            />
          ) : viewingMap ? (
            <SearchMap pins={pins} />
          ) : grid ? (
            <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {rows.map((listing) => (
                <li key={listing.id}>
                  <ListingCard listing={listing} href={`/property/${listing.id}`} />
                </li>
              ))}
            </ul>
          ) : (
            <ul className="flex flex-col gap-3">
              {rows.map((listing) => (
                <li key={listing.id}>
                  <ListingRow listing={listing} href={`/property/${listing.id}`} />
                </li>
              ))}
            </ul>
          )}

          {viewingMap && total > 0 ? (
            <p className="text-sm text-ink-soft">
              Showing {rows.length} of {total} on the map for this page. Pins are rounded to protect exact addresses.{" "}
              <Link href={makeHref(query, { view: undefined })} className="font-medium text-brand hover:underline">
                Switch to list
              </Link>
            </p>
          ) : null}

          <Pagination
            page={query.page}
            totalPages={totalPages}
            buildHref={(page) => makeHref(query, {}, page)}
            total={total}
            pageSize={SEARCH_PAGE_SIZE}
          />

          {total === 0 && !filtersActive ? (
            <p className="text-sm text-ink-soft">
              Nothing is published in {site.city} yet.{" "}
              <Link href="/post" className="text-brand underline underline-offset-2">
                Post the first property
              </Link>
              .
            </p>
          ) : null}
        </div>
      </div>
    </div>
  );
}
