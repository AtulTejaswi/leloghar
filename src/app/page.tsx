import Link from "next/link";
import { site } from "@/config/site";
import { db } from "@/server/db";
import { Button } from "@/components/ui";
import { ListingCard } from "@/components/listings/ListingCard";
import { searchInclude } from "@/server/listings/search";

/** Search first, then real homes. No hero photo, no slogan, no invented numbers. */
export default async function HomePage() {
  const localities = await db.locality.findMany({
    where: { isActive: true, city: { name: site.city } },
    orderBy: { name: "asc" },
    select: { name: true, slug: true },
    take: 18,
  });

  const newest = await db.listing.findMany({
    where: { status: "PUBLISHED", city: { name: site.city } },
    orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }],
    take: 6,
    include: searchInclude,
  });

  const [featured, ...rest] = newest;

  return (
    <div className="flex flex-col gap-14 py-2 sm:gap-16">
      {/* Hero: the search is the point. */}
      <section className="relative overflow-hidden rounded-[var(--radius-lg)] border border-line bg-surface">
        <div aria-hidden className="pointer-events-none absolute -right-10 -top-10 hidden h-[380px] w-[420px] opacity-70 sm:block">
          <svg viewBox="0 0 420 380" className="h-full w-full" fill="none">
            <path d="M60 380V180a90 90 0 0 1 180 0v200" stroke="var(--color-clay-soft)" strokeWidth="26" />
            <path d="M150 380V180a90 90 0 0 1 180 0v200" stroke="var(--color-accent-soft)" strokeWidth="26" />
            <path d="M240 380V180a90 90 0 0 1 180 0v200" stroke="var(--color-brand-soft)" strokeWidth="26" />
            <circle cx="330" cy="70" r="34" fill="var(--color-accent)" opacity="0.55" />
          </svg>
        </div>

        <div className="relative flex flex-col gap-5 p-5 sm:p-8 lg:p-10">
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-accent-dark">
            {site.city} · homes for sale and rent
          </p>
          <h1 className="max-w-[18ch] text-4xl leading-[1.05] sm:text-5xl lg:text-6xl">
            A home in {site.city}, checked by a person before it goes live.
          </h1>
          <p className="max-w-lg text-[15px] text-ink-soft">
            Search by locality or browse what is new. Posting is free for owners and agents.
          </p>

          <form
            action="/search"
            method="get"
            className="mt-2 w-full max-w-2xl rounded-[var(--radius-md)] border border-line bg-page p-3 shadow-[var(--shadow-card)]"
          >
            <fieldset className="mb-3 flex gap-2">
              <legend className="sr-only">Buy or rent</legend>
              <label className="cursor-pointer rounded-full border border-line bg-surface px-4 py-1.5 text-sm text-ink-soft transition-colors has-checked:border-brand has-checked:bg-brand has-checked:text-white">
                <input type="radio" name="type" value="buy" defaultChecked className="sr-only" />
                Buy
              </label>
              <label className="cursor-pointer rounded-full border border-line bg-surface px-4 py-1.5 text-sm text-ink-soft transition-colors has-checked:border-brand has-checked:bg-brand has-checked:text-white">
                <input type="radio" name="type" value="rent" className="sr-only" />
                Rent
              </label>
            </fieldset>

            <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
              <div className="flex flex-1 flex-col gap-1">
                <label htmlFor="locality" className="text-[13px] font-medium text-ink">
                  Locality
                </label>
                <select
                  id="locality"
                  name="locality"
                  className="h-11 w-full rounded-[var(--radius-sm)] border border-line bg-surface px-3 text-[15px]"
                >
                  <option value="">Anywhere in {site.city}</option>
                  {localities.map((locality) => (
                    <option key={locality.slug} value={locality.slug}>
                      {locality.name}
                    </option>
                  ))}
                </select>
              </div>
              <Button type="submit" className="sm:w-32">
                Search
              </Button>
            </div>
          </form>
        </div>
      </section>

      {/* Real localities, not an invented list. */}
      {localities.length > 0 ? (
        <section className="flex flex-col gap-3">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-2xl">Browse by locality</h2>
            <Link href="/search?type=buy" className="text-sm font-medium text-brand hover:underline">
              All homes
            </Link>
          </div>
          <ul className="-mx-4 flex snap-x gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0">
            {localities.map((locality) => (
              <li key={locality.slug} className="snap-start">
                <Link
                  href={`/search?type=buy&locality=${locality.slug}`}
                  className="inline-flex whitespace-nowrap rounded-full border border-line bg-surface px-3.5 py-1.5 text-sm text-ink transition-colors hover:border-brand hover:text-brand"
                >
                  {locality.name}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section className="flex flex-col gap-4">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="text-3xl">Fresh on {site.name}</h2>
            <p className="mt-1 text-sm text-ink-soft">The most recent homes that passed review.</p>
          </div>
          <Link href="/search?type=buy" className="text-sm font-medium text-brand hover:underline">
            See all homes
          </Link>
        </div>

        {featured ? (
          <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <li className="sm:col-span-2">
              <ListingCard listing={featured} href={`/property/${featured.id}`} />
            </li>
            {rest.map((listing) => (
              <li key={listing.id}>
                <ListingCard listing={listing} href={`/property/${listing.id}`} />
              </li>
            ))}
          </ul>
        ) : (
          <div className="rounded-[var(--radius-md)] border border-dashed border-line bg-surface px-5 py-10">
            <p className="font-display text-2xl">No homes are live yet</p>
            <p className="mt-1 max-w-md text-sm text-ink-soft">
              Every new listing is checked by a person before it appears here. Post the first one.
            </p>
            <Link href="/post" className="mt-4 inline-flex h-11 items-center rounded-[var(--radius-sm)] border border-brand bg-brand px-4 text-sm font-medium text-white hover:bg-brand-dark">
              Post a property
            </Link>
          </div>
        )}
      </section>

      <section className="grid gap-6 rounded-[var(--radius-lg)] border border-line bg-clay-soft px-5 py-8 sm:grid-cols-[auto_1fr] sm:px-8">
        <h2 className="max-w-[14ch] text-3xl">How a listing goes live</h2>
        <ol className="grid gap-4 sm:grid-cols-3">
          {[
            { n: "1", title: "Post the details", body: "Photos, price, area and locality. It takes a few minutes." },
            { n: "2", title: "A person reviews it", body: "We check the facts and the photos before anything is public." },
            { n: "3", title: "It goes live", body: "Seekers can find it in search and write to you." },
          ].map((step) => (
            <li key={step.n}>
              <p className="font-display text-4xl leading-none text-clay">{step.n}</p>
              <p className="mt-2 text-sm font-semibold text-ink">{step.title}</p>
              <p className="mt-1 text-sm text-ink-soft">{step.body}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="flex flex-col items-start gap-3 border-t border-line pt-8">
        <h2 className="text-3xl">Have a home to rent or sell?</h2>
        <p className="max-w-lg text-sm text-ink-soft">
          Post it free. You can pause, close or renew it at any time, and you keep the enquiries.
        </p>
        <Link
          href="/post"
          className="inline-flex h-11 items-center rounded-[var(--radius-sm)] border border-brand bg-brand px-5 text-sm font-medium text-white hover:bg-brand-dark"
        >
          Post a property
        </Link>
      </section>
    </div>
  );
}
