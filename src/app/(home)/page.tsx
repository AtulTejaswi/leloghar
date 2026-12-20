import Link from "next/link";
import { site } from "@/config/site";
import { db } from "@/server/db";
import { ButtonLink, EmptyState, Icon, Notice, PageHeader } from "@/components/ui";
import { ListingCard } from "@/components/listings/ListingCard";
import { SearchBlock } from "@/components/home/SearchBlock";
import { searchInclude } from "@/server/listings/search";
import { clearExpiredFeatures } from "@/server/payments/featured";

/** Home: search first, then real localities, the newest homes and how listing works. */
export default async function HomePage({ searchParams }: PageProps<"/">) {
  const params = await searchParams;
  const newestType = params.newest === "rent" ? "rent" : "buy";
  const newestLabel = newestType === "rent" ? "for rent" : "for sale";

  const cityWhere = { city: { name: site.city } };
  await clearExpiredFeatures();

  const [localities, countRows, newest, totalPublished] = await Promise.all([
    db.locality.findMany({
      where: { isActive: true, ...cityWhere },
      orderBy: { name: "asc" },
      select: { id: true, name: true, slug: true },
    }),
    db.listing.groupBy({
      by: ["localityId", "transactionType"],
      where: { status: "PUBLISHED", ...cityWhere, localityId: { not: null } },
      _count: { _all: true },
    }),
    db.listing.findMany({
      where: { status: "PUBLISHED", ...cityWhere, transactionType: newestType === "rent" ? "RENT" : "BUY" },
      orderBy: [{ featured: "desc" }, { publishedAt: "desc" }, { createdAt: "desc" }],
      take: 6,
      include: searchInclude,
    }),
    db.listing.count({ where: { status: "PUBLISHED", ...cityWhere } }),
  ]);

  // Live counts per locality. Localities with no live listing are hidden.
  const counts = new Map<string, { sale: number; rent: number }>();
  for (const row of countRows) {
    if (!row.localityId) continue;
    const entry = counts.get(row.localityId) ?? { sale: 0, rent: 0 };
    entry[row.transactionType === "RENT" ? "rent" : "sale"] += row._count._all;
    counts.set(row.localityId, entry);
  }
  const localityRows = localities
    .flatMap((locality) => {
      const entry = counts.get(locality.id);
      if (!entry) return [];
      return [{ name: locality.name, slug: locality.slug, ...entry }];
    })
    .sort((a, b) => b.sale + b.rent - (a.sale + a.rent) || a.name.localeCompare(b.name));

  const options = localities.map((locality) => ({ slug: locality.slug, name: locality.name }));
  const otherType = newestType === "rent" ? "buy" : "rent";

  return (
    <div className="flex flex-col gap-section-md py-2 sm:gap-section-lg">
      {params.closed === "1" ? <Notice tone="success">Your account is closed.</Notice> : null}
      <section className="flex flex-col gap-5">
        <PageHeader
          bordered={false}
          eyebrow={`${site.city} · homes for sale and rent`}
          title={`Find a home in ${site.city}`}
          description="Search by locality, budget and size. A person checks every listing before it goes live."
        />
        <SearchBlock localities={options} />
      </section>

      {localityRows.length > 0 ? (
        <section aria-labelledby="localities-title" className="flex flex-col gap-3">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 id="localities-title" className="text-heading">
              Browse by locality
            </h2>
            <Link href="/search?type=buy" className="text-sm font-medium text-brand hover:underline">
              All homes
            </Link>
          </div>
          <ul className="grid grid-cols-1 gap-x-8 sm:grid-cols-2 lg:grid-cols-3">
            {localityRows.map((row) => (
              <li key={row.slug} className="flex flex-wrap items-baseline gap-x-2 border-b border-line-soft py-2">
                <Link href={`/search?type=buy&locality=${row.slug}`} className="font-medium text-ink hover:text-brand">
                  {row.name}
                </Link>
                <span className="num text-sm text-ink-soft">
                  · {row.sale} for sale · {row.rent} for rent
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section id="newest" aria-labelledby="newest-title" className="flex flex-col gap-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 id="newest-title" className="text-title">
              Newest listings
            </h2>
            <p className="mt-1 text-sm text-ink-soft">Homes that passed review, newest first.</p>
          </div>
          <nav aria-label="Newest listings type" className="flex items-center gap-1 rounded-full border border-line bg-surface p-1">
            {(["buy", "rent"] as const).map((type) => (
              <Link
                key={type}
                href={type === "buy" ? "/#newest" : "/?newest=rent#newest"}
                aria-current={newestType === type ? "true" : undefined}
                className={`rounded-full px-3 py-1 text-[13px] ${
                  newestType === type ? "bg-brand text-white" : "text-ink-soft hover:text-ink"
                }`}
              >
                {type === "buy" ? "Buy" : "Rent"}
              </Link>
            ))}
          </nav>
        </div>

        {totalPublished === 0 ? (
          <EmptyState
            icon={<Icon name="house" size={20} />}
            title={`No homes in ${site.city} yet`}
            description="A person checks every listing before it goes live. Post the first property and it can appear here."
            action={<ButtonLink href="/post">Post the first property</ButtonLink>}
          />
        ) : newest.length === 0 ? (
          <p className="text-sm text-ink-soft">
            No homes {newestLabel} yet.{" "}
            <Link href={otherType === "buy" ? "/#newest" : "/?newest=rent#newest"} className="font-medium text-brand underline underline-offset-2">
              See homes {otherType === "buy" ? "for sale" : "for rent"}
            </Link>
            .
          </p>
        ) : (
          <>
            <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {newest.map((listing) => (
                <li key={listing.id}>
                  <ListingCard listing={listing} href={`/property/${listing.id}`} />
                </li>
              ))}
            </ul>
            <Link href={`/search?type=${newestType}`} className="self-start text-sm font-medium text-brand hover:underline">
              See all homes {newestLabel}
            </Link>
          </>
        )}
      </section>

      <section aria-labelledby="trust-title" className="flex flex-col gap-4 rounded-[var(--radius-lg)] border border-line bg-clay-soft px-5 py-8 sm:px-8">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="trust-title" className="text-title">
            How a listing gets checked
          </h2>
          <Link href="/listing-policy" className="text-sm font-medium text-brand hover:underline">
            Read the listing policy
          </Link>
        </div>
        <ol className="grid gap-4 sm:grid-cols-3">
          {[
            { n: "1", title: "You post the facts", body: "Price, area, locality and photos. The form asks for each one." },
            { n: "2", title: "A person reviews it", body: "We check the listing before it goes live. We may ask for a change or refuse it with a reason." },
            { n: "3", title: "Changes go back for review", body: "A live listing that changes price, place, type or area is checked again." },
          ].map((step) => (
            <li key={step.n}>
              <p className="font-display text-4xl leading-none text-clay">{step.n}</p>
              <p className="mt-2 text-sm font-semibold text-ink">{step.title}</p>
              <p className="mt-1 text-sm text-ink-soft">{step.body}</p>
            </li>
          ))}
        </ol>
        <p className="text-[13px] text-ink-soft">
          We do not check title documents. A listing is not a guarantee. Ask for the papers before you pay.
        </p>
      </section>

      <section className="flex flex-col gap-4 border-t border-line pt-8 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-title">Have a home to rent or sell?</h2>
          <p className="mt-1 max-w-xl text-sm text-ink-soft">
            Post it free. You can pause, close or renew it at any time, and you keep the enquiries.
          </p>
        </div>
        <ButtonLink href="/post" className="shrink-0 self-start sm:self-auto">
          Post a property
        </ButtonLink>
      </section>
    </div>
  );
}
