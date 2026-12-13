import Link from "next/link";
import { site } from "@/config/site";
import { db } from "@/server/db";
import { Button } from "@/components/ui";
import { ListingGrid } from "@/components/listings/ListingCard";
import { searchInclude } from "@/server/listings/search";

/** Search first (SRS 6.1): a search box, then real recent listings. No hero image. */
export default async function HomePage() {
  // Real localities from the database. No invented list in the page.
  const localities = await db.locality.findMany({
    where: { isActive: true, city: { name: site.city } },
    orderBy: { name: "asc" },
    select: { name: true, slug: true },
    take: 40,
  });

  const newest = await db.listing.findMany({
    where: { status: "PUBLISHED", city: { name: site.city } },
    orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }],
    take: 6,
    include: searchInclude,
  });

  return (
    <div className="flex flex-col gap-8 py-4">
      <section>
        <h1 className="text-2xl sm:text-3xl">Property in {site.city}</h1>
        <p className="mt-1 max-w-xl text-sm text-ink-soft">
          Search homes for sale and rent. Every new listing is checked by a person before it goes live.
        </p>

        <form action="/search" method="get" className="mt-5 rounded-md border border-line bg-surface p-3">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <fieldset className="flex shrink-0 gap-4">
              <legend className="sr-only">Buy or rent</legend>
              <label className="flex items-center gap-1.5 text-sm">
                <input type="radio" name="type" value="buy" defaultChecked className="accent-brand" />
                Buy
              </label>
              <label className="flex items-center gap-1.5 text-sm">
                <input type="radio" name="type" value="rent" className="accent-brand" />
                Rent
              </label>
            </fieldset>

            <div className="flex flex-1 flex-col gap-1.5">
              <label htmlFor="locality" className="text-sm font-medium text-ink">
                Locality
              </label>
              <select
                id="locality"
                name="locality"
                className="h-10 w-full rounded-sm border border-line bg-surface px-2 text-[15px]"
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
      </section>

      <section>
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-lg">Newest listings</h2>
          <Link href="/search?type=buy" className="text-sm font-medium text-brand hover:underline">
            See all homes
          </Link>
        </div>
        <div className="mt-3">
          <ListingGrid listings={newest} />
        </div>
      </section>
    </div>
  );
}
