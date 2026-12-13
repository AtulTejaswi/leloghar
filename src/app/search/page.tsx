import type { Metadata } from "next";
import Link from "next/link";
import { site } from "@/config/site";
import { EmptyState, Pagination } from "@/components/ui";
import { ListingCard } from "@/components/listings/ListingCard";
import { furnishingLabel } from "@/server/listings/labels";
import {
  filterHrefs,
  hasFilters,
  parseSearchParams,
  searchListings,
  searchOptions,
  SEARCH_PAGE_SIZE,
  type SearchQuery,
  type SortKey,
} from "@/server/listings/search";

export const metadata: Metadata = { title: "Search homes" };

const labelClass = "text-[13px] font-medium text-ink";
const fieldClass = "h-9 w-full rounded-sm border border-line bg-surface px-2 text-sm text-ink";

const sortLabels: Record<SortKey, string> = {
  newest: "Newest first",
  price_asc: "Price: low to high",
  price_desc: "Price: high to low",
};

/** Builds a search link from the parsed query, with the given changes. */
function makeHref(query: SearchQuery, changes: Partial<Record<string, string | undefined>> = {}, page?: number) {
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
  if (query.ready) params.set("ready", "1");
  if (query.postedBy) params.set("postedBy", query.postedBy);
  if (query.sort !== "newest") params.set("sort", query.sort);

  for (const [key, value] of Object.entries(changes)) {
    if (value === undefined) params.delete(key);
    else params.set(key, value);
  }
  if (page && page > 1) params.set("page", String(page));

  return `/search?${params.toString()}`;
}

export default async function SearchPage({ searchParams }: PageProps<"/search">) {
  const params = await searchParams;
  const query = parseSearchParams(params);
  const renting = query.type === "RENT";

  const [{ rows, total, totalPages }, options] = await Promise.all([
    searchListings(query),
    searchOptions(),
  ]);

  const typeLabel = renting ? "for rent" : "for sale";
  const heading = `Homes ${typeLabel} in ${site.city}`;
  const firstOnPage = total === 0 ? 0 : (query.page - 1) * SEARCH_PAGE_SIZE + 1;
  const lastOnPage = Math.min(query.page * SEARCH_PAGE_SIZE, total);

  return (
    <div className="flex flex-col gap-5 py-2">
      <div>
        <h1 className="text-2xl">{heading}</h1>
        <p className="mt-1 text-sm text-ink-soft">
          {total === 0
            ? "No homes match these filters yet."
            : `Showing ${firstOnPage}–${lastOnPage} of ${total} ${total === 1 ? "home" : "homes"}.`}
        </p>
      </div>

      <form method="get" action="/search" className="rounded-md border border-line bg-surface p-3">
        <input type="hidden" name="type" value={renting ? "rent" : "buy"} />
        {query.sort !== "newest" ? <input type="hidden" name="sort" value={query.sort} /> : null}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="flex flex-col gap-1">
            <label htmlFor="locality" className={labelClass}>
              Locality
            </label>
            <select id="locality" name="locality" defaultValue={query.locality ?? ""} className={fieldClass}>
              <option value="">All of {site.city}</option>
              {options.localities.map((locality) => (
                <option key={locality.slug} value={locality.slug}>
                  {locality.name}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-col gap-1">
            <span className={labelClass}>Budget (₹)</span>
            <div className="flex gap-2">
              <label className="sr-only" htmlFor="minPrice">
                Minimum price
              </label>
              <input
                id="minPrice"
                name="minPrice"
                type="number"
                inputMode="numeric"
                min={0}
                step={1000}
                placeholder="Min"
                defaultValue={query.minPrice ?? ""}
                className={fieldClass}
              />
              <label className="sr-only" htmlFor="maxPrice">
                Maximum price
              </label>
              <input
                id="maxPrice"
                name="maxPrice"
                type="number"
                inputMode="numeric"
                min={0}
                step={1000}
                placeholder="Max"
                defaultValue={query.maxPrice ?? ""}
                className={fieldClass}
              />
            </div>
          </div>

          <div className="flex flex-col gap-1">
            <label htmlFor="bedrooms" className={labelClass}>
              Bedrooms
            </label>
            <select id="bedrooms" name="bedrooms" defaultValue={query.bedrooms ?? ""} className={fieldClass}>
              <option value="">Any</option>
              {[1, 2, 3, 4, 5].map((count) => (
                <option key={count} value={count}>
                  {count === 5 ? "5 or more" : `${count}+`}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-col gap-1">
            <label htmlFor="propertyType" className={labelClass}>
              Property type
            </label>
            <select id="propertyType" name="propertyType" defaultValue={query.propertyType ?? ""} className={fieldClass}>
              <option value="">Any type</option>
              {options.propertyTypes.map((type) => (
                <option key={type.slug} value={type.slug}>
                  {type.name}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-col gap-1">
            <label htmlFor="furnishing" className={labelClass}>
              Furnishing
            </label>
            <select id="furnishing" name="furnishing" defaultValue={query.furnishing ?? ""} className={fieldClass}>
              <option value="">Any</option>
              {(["UNFURNISHED", "SEMI_FURNISHED", "FURNISHED"] as const).map((value) => (
                <option key={value} value={value}>
                  {furnishingLabel[value]}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-col gap-1">
            <span className={labelClass}>Area</span>
            <div className="flex gap-2">
              <label className="sr-only" htmlFor="areaMin">
                Minimum area
              </label>
              <input
                id="areaMin"
                name="areaMin"
                type="number"
                inputMode="numeric"
                min={1}
                placeholder="Min"
                defaultValue={query.areaMin ?? ""}
                className={fieldClass}
              />
              <label className="sr-only" htmlFor="areaMax">
                Maximum area
              </label>
              <input
                id="areaMax"
                name="areaMax"
                type="number"
                inputMode="numeric"
                min={1}
                placeholder="Max"
                defaultValue={query.areaMax ?? ""}
                className={fieldClass}
              />
              <label className="sr-only" htmlFor="areaUnit">
                Area unit
              </label>
              <select id="areaUnit" name="areaUnit" defaultValue={query.areaUnit} className={fieldClass}>
                <option value="SQ_FT">sq ft</option>
                <option value="SQ_M">sq m</option>
                <option value="SQ_YD">sq yd</option>
              </select>
            </div>
            <p className="text-[12px] text-ink-soft">
              Checks listings that store their area in the same unit and type.
            </p>
          </div>

          <div className="flex flex-col gap-1">
            <span className={labelClass}>Area type</span>
            <select id="areaType" name="areaType" defaultValue={query.areaType ?? ""} className={fieldClass}>
              <option value="">Any type</option>
              <option value="CARPET">Carpet area</option>
              <option value="BUILT_UP">Built-up area</option>
              <option value="SUPER_BUILT_UP">Super built-up area</option>
              <option value="PLOT">Plot area</option>
            </select>
          </div>

          <div className="flex flex-col gap-1">
            <label htmlFor="ready" className={labelClass}>
              {renting ? "Availability" : "Possession"}
            </label>
            <select id="ready" name="ready" defaultValue={query.ready ? "1" : ""} className={fieldClass}>
              <option value="">Any</option>
              <option value="1">{renting ? "Available now" : "Ready to move"}</option>
            </select>
          </div>

          <div className="flex flex-col gap-1">
            <label htmlFor="postedBy" className={labelClass}>
              Posted by
            </label>
            <select id="postedBy" name="postedBy" defaultValue={query.postedBy ?? ""} className={fieldClass}>
              <option value="">Anyone</option>
              <option value="owner">Owner</option>
              <option value="agent">Agent</option>
            </select>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-3">
          <button
            type="submit"
            className="h-9 rounded-sm border border-brand bg-brand px-4 text-sm font-medium text-white hover:bg-brand-dark"
          >
            Apply filters
          </button>
          {hasFilters(query) ? (
            <Link href={`/search?type=${renting ? "rent" : "buy"}`} className="text-sm text-brand hover:underline">
              Clear filters
            </Link>
          ) : null}
        </div>
      </form>

      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-2">
        <p className="text-sm text-ink-soft">
          {total} {total === 1 ? "home" : "homes"}
        </p>
        <nav aria-label="Sort results" className="flex flex-wrap items-center gap-3 text-sm">
          <span className="text-ink-soft">Sort</span>
          {(Object.keys(sortLabels) as SortKey[]).map((key) => (
            <Link
              key={key}
              href={makeHref(query, { sort: key === "newest" ? undefined : key })}
              aria-current={query.sort === key ? "true" : undefined}
              className={
                query.sort === key ? "font-medium text-brand" : "text-ink-soft hover:text-ink"
              }
            >
              {sortLabels[key]}
            </Link>
          ))}
        </nav>
      </div>

      {rows.length === 0 ? (
        <EmptyState
          title={`No homes ${typeLabel} with these filters`}
          description="Remove one filter to see more homes. Nothing is hidden: every published listing that matches is shown."
          action={
            <ul className="flex flex-col gap-2 text-sm sm:flex-row sm:flex-wrap sm:gap-4">
              {filterHrefs(query).map((way) => (
                <li key={way.label}>
                  <Link href={way.href} className="font-medium text-brand hover:underline">
                    {way.label}
                  </Link>
                </li>
              ))}
            </ul>
          }
        />
      ) : (
        <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {rows.map((listing) => (
            <li key={listing.id}>
              <ListingCard listing={listing} href={`/property/${listing.id}`} />
            </li>
          ))}
        </ul>
      )}

      <div className="flex justify-center pt-2">
        <Pagination
          page={query.page}
          totalPages={totalPages}
          buildHref={(page) => makeHref(query, {}, page)}
        />
      </div>

      {total === 0 && !hasFilters(query) ? (
        <p className="text-sm text-ink-soft">
          Nothing is published in {site.city} yet.{" "}
          <Link href="/post" className="text-brand hover:underline">
            Post the first property
          </Link>
          .
        </p>
      ) : null}
    </div>
  );
}
