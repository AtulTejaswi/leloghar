import type { Metadata } from "next";
import Link from "next/link";
import { SlidersHorizontal } from "lucide-react";
import { site } from "@/config/site";
import { EmptyState, Pagination } from "@/components/ui";
import { ListingCard } from "@/components/listings/ListingCard";
import { furnishingLabel } from "@/server/listings/labels";
import { getCurrentUser } from "@/server/auth/session";
import { saveSearchAction } from "@/app/actions/saved-searches";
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

const sortLabels: Record<SortKey, string> = {
  newest: "Newest",
  price_asc: "Price low",
  price_desc: "Price high",
};

const labelClass = "text-[12px] font-medium text-ink-soft";
const fieldClass =
  "h-10 w-full rounded-[var(--radius-sm)] border border-line bg-surface px-2.5 text-sm text-ink";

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

/** The nine filters. A plain GET form, so it works without JavaScript. */
function Filters({
  query,
  options,
  idPrefix,
}: {
  query: SearchQuery;
  options: Awaited<ReturnType<typeof searchOptions>>;
  idPrefix: string;
}) {
  const renting = query.type === "RENT";
  return (
    <form method="get" action="/search" className="flex flex-col gap-3">
      <input type="hidden" name="type" value={renting ? "rent" : "buy"} />
      {query.sort !== "newest" ? <input type="hidden" name="sort" value={query.sort} /> : null}

      <div className="flex flex-col gap-1">
        <label htmlFor={`${idPrefix}-locality`} className={labelClass}>
          Locality
        </label>
        <select id={`${idPrefix}-locality`} name="locality" defaultValue={query.locality ?? ""} className={fieldClass}>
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
          <label className="sr-only" htmlFor={`${idPrefix}-min`}>
            Minimum price
          </label>
          <input
            id={`${idPrefix}-min`}
            name="minPrice"
            type="number"
            inputMode="numeric"
            min={0}
            step={1000}
            placeholder="Min"
            defaultValue={query.minPrice ?? ""}
            className={fieldClass}
          />
          <label className="sr-only" htmlFor={`${idPrefix}-max`}>
            Maximum price
          </label>
          <input
            id={`${idPrefix}-max`}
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

      <div className="grid grid-cols-2 gap-2">
        <div className="flex flex-col gap-1">
          <label htmlFor={`${idPrefix}-bedrooms`} className={labelClass}>
            Bedrooms
          </label>
          <select id={`${idPrefix}-bedrooms`} name="bedrooms" defaultValue={query.bedrooms ?? ""} className={fieldClass}>
            <option value="">Any</option>
            {[1, 2, 3, 4, 5].map((count) => (
              <option key={count} value={count}>
                {count === 5 ? "5+" : `${count}+`}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-col gap-1">
          <label htmlFor={`${idPrefix}-type`} className={labelClass}>
            Type
          </label>
          <select id={`${idPrefix}-type`} name="propertyType" defaultValue={query.propertyType ?? ""} className={fieldClass}>
            <option value="">Any</option>
            {options.propertyTypes.map((type) => (
              <option key={type.slug} value={type.slug}>
                {type.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="flex flex-col gap-1">
        <label htmlFor={`${idPrefix}-furnishing`} className={labelClass}>
          Furnishing
        </label>
        <select
          id={`${idPrefix}-furnishing`}
          name="furnishing"
          defaultValue={query.furnishing ?? ""}
          className={fieldClass}
        >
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
          <label className="sr-only" htmlFor={`${idPrefix}-area-min`}>
            Minimum area
          </label>
          <input
            id={`${idPrefix}-area-min`}
            name="areaMin"
            type="number"
            inputMode="numeric"
            min={1}
            placeholder="Min"
            defaultValue={query.areaMin ?? ""}
            className={fieldClass}
          />
          <label className="sr-only" htmlFor={`${idPrefix}-area-max`}>
            Maximum area
          </label>
          <input
            id={`${idPrefix}-area-max`}
            name="areaMax"
            type="number"
            inputMode="numeric"
            min={1}
            placeholder="Max"
            defaultValue={query.areaMax ?? ""}
            className={fieldClass}
          />
          <label className="sr-only" htmlFor={`${idPrefix}-area-unit`}>
            Area unit
          </label>
          <select id={`${idPrefix}-area-unit`} name="areaUnit" defaultValue={query.areaUnit} className={fieldClass}>
            <option value="SQ_FT">sq ft</option>
            <option value="SQ_M">sq m</option>
            <option value="SQ_YD">sq yd</option>
          </select>
        </div>
        <p className="text-[11px] text-ink-faint">Only matches areas stored in the same unit and type.</p>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div className="flex flex-col gap-1">
          <label htmlFor={`${idPrefix}-ready`} className={labelClass}>
            {renting ? "Available" : "Possession"}
          </label>
          <select id={`${idPrefix}-ready`} name="ready" defaultValue={query.ready ? "1" : ""} className={fieldClass}>
            <option value="">Any</option>
            <option value="1">{renting ? "Now" : "Ready"}</option>
          </select>
        </div>

        <div className="flex flex-col gap-1">
          <label htmlFor={`${idPrefix}-posted`} className={labelClass}>
            Posted by
          </label>
          <select id={`${idPrefix}-posted`} name="postedBy" defaultValue={query.postedBy ?? ""} className={fieldClass}>
            <option value="">Anyone</option>
            <option value="owner">Owner</option>
            <option value="agent">Agent</option>
          </select>
        </div>
      </div>

      <div className="mt-1 flex items-center gap-3">
        <button
          type="submit"
          className="h-10 flex-1 rounded-[var(--radius-sm)] border border-brand bg-brand px-3 text-sm font-medium text-white hover:bg-brand-dark"
        >
          Apply filters
        </button>
        {hasFilters(query) ? (
          <Link href={`/search?type=${renting ? "rent" : "buy"}`} className="text-[13px] text-brand hover:underline">
            Clear
          </Link>
        ) : null}
      </div>
    </form>
  );
}

export default async function SearchPage({ searchParams }: PageProps<"/search">) {
  const params = await searchParams;
  const query = parseSearchParams(params);
  const renting = query.type === "RENT";
  const typeLabel = renting ? "for rent" : "for sale";

  const [{ rows, total, totalPages }, options, user] = await Promise.all([
    searchListings(query),
    searchOptions(),
    getCurrentUser(),
  ]);

  const heading = `Homes ${typeLabel} in ${site.city}`;
  const firstOnPage = total === 0 ? 0 : (query.page - 1) * SEARCH_PAGE_SIZE + 1;
  const lastOnPage = Math.min(query.page * SEARCH_PAGE_SIZE, total);

  // Save-search form: the exact filters without pagination, and a plain default name.
  const currentHref = makeHref(query);
  const currentQuery = currentHref.slice(currentHref.indexOf("?") + 1);
  const localityName = options.localities.find((locality) => locality.slug === query.locality)?.name;
  const defaultSearchName = [
    query.bedrooms ? `${query.bedrooms} BHK` : null,
    renting ? "for rent" : "for sale",
    localityName ? `in ${localityName}` : `in ${site.city}`,
  ]
    .filter(Boolean)
    .join(" ");
  const savedNow = params.saved === "1";
  const savedError = typeof params.savedErr === "string" ? params.savedErr : null;

  return (
    <div className="flex flex-col gap-6 py-2">
      <header className="flex flex-col gap-3 border-b border-line pb-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-3xl sm:text-4xl">{heading}</h1>
            <p className="mt-1 text-sm text-ink-soft">
              {total === 0
                ? "No homes match these filters."
                : `Showing ${firstOnPage}–${lastOnPage} of ${total} ${total === 1 ? "home" : "homes"}.`}
            </p>
          </div>

          <nav aria-label="Sort results" className="flex items-center gap-1 rounded-full border border-line bg-surface p-1">
            {(Object.keys(sortLabels) as SortKey[]).map((key) => (
              <Link
                key={key}
                href={makeHref(query, { sort: key === "newest" ? undefined : key })}
                aria-current={query.sort === key ? "true" : undefined}
                className={`rounded-full px-3 py-1 text-[13px] ${
                  query.sort === key ? "bg-brand text-white" : "text-ink-soft hover:text-ink"
                }`}
              >
                {sortLabels[key]}
              </Link>
            ))}
          </nav>
        </div>

        {savedNow || savedError ? (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius-sm)] border border-line bg-surface px-3 py-2 text-sm">
            {savedNow ? (
              <p role="status" className="text-brand-dark">
                Search saved.{" "}
                <Link href="/account/saved-searches" className="font-medium text-brand underline underline-offset-2">
                  See saved searches
                </Link>
              </p>
            ) : (
              <p role="alert" className="text-danger">
                {savedError}
              </p>
            )}
          </div>
        ) : null}

        {hasFilters(query) ? (
          <ul className="flex flex-wrap items-center gap-1.5">
            {filterHrefs(query)
              .filter((way) => !way.label.startsWith("All homes"))
              .map((way) => (
                <li key={way.label}>
                  <Link
                    href={way.href}
                    className="inline-flex items-center gap-1 rounded-full border border-brand/25 bg-brand-soft px-2.5 py-1 text-[12px] text-brand-dark hover:bg-brand hover:text-white"
                  >
                    {way.label}
                    <span aria-hidden>×</span>
                    <span className="sr-only">Remove this filter</span>
                  </Link>
                </li>
              ))}
            <li>
              <Link href={`/search?type=${renting ? "rent" : "buy"}`} className="ml-1 text-[12px] text-ink-soft underline underline-offset-2 hover:text-brand">
                Clear all
              </Link>
            </li>
          </ul>
        ) : null}
        {user ? (
          <form action={saveSearchAction} className="flex flex-wrap items-end gap-2">
            <input type="hidden" name="query" value={currentQuery} />
            <input type="hidden" name="back" value={currentHref} />
            <div className="flex min-w-0 flex-1 flex-col gap-1 sm:max-w-xs">
              <label htmlFor="save-search-name" className="text-[12px] font-medium text-ink-soft">
                Save this search
              </label>
              <input
                id="save-search-name"
                name="name"
                required
                minLength={2}
                maxLength={80}
                defaultValue={defaultSearchName}
                className={fieldClass}
              />
            </div>
            <button
              type="submit"
              className="h-10 rounded-[var(--radius-sm)] border border-brand px-4 text-sm font-medium text-brand hover:bg-brand hover:text-white"
            >
              Save search
            </button>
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
      </header>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[264px_minmax(0,1fr)]">
        <aside className="lg:sticky lg:top-24 lg:self-start">
          {/* Mobile: closed by default so the homes come first. */}
          <details className="rounded-[var(--radius-md)] border border-line bg-surface p-3 lg:hidden">
            <summary className="flex cursor-pointer list-none items-center justify-between text-sm font-medium">
              <span className="inline-flex items-center gap-2">
                <SlidersHorizontal className="size-4" aria-hidden strokeWidth={1.75} />
                Filters
              </span>
              <span className="text-[12px] text-ink-soft">{hasFilters(query) ? "Filters active" : "Show"}</span>
            </summary>
            <div className="mt-3">
              <Filters query={query} options={options} idPrefix="m" />
            </div>
          </details>

          <div className="hidden rounded-[var(--radius-md)] border border-line bg-surface p-4 lg:block">
            <p className="mb-3 text-sm font-medium">Filters</p>
            <Filters query={query} options={options} idPrefix="d" />
          </div>
        </aside>

        <div className="min-w-0">
          {rows.length === 0 ? (
            <EmptyState
              title={`No homes ${typeLabel} with these filters`}
              description="Remove one filter to see more homes. Every published listing that matches is shown."
              action={
                <ul className="flex flex-col gap-2 text-sm sm:flex-row sm:flex-wrap sm:gap-x-4">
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
            <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {rows.map((listing) => (
                <li key={listing.id}>
                  <ListingCard listing={listing} href={`/property/${listing.id}`} />
                </li>
              ))}
            </ul>
          )}

          <div className="mt-6 flex justify-center">
            <Pagination page={query.page} totalPages={totalPages} buildHref={(page) => makeHref(query, {}, page)} />
          </div>

          {total === 0 && !hasFilters(query) ? (
            <p className="mt-4 text-sm text-ink-soft">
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
