import type { Metadata } from "next";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { appUrl } from "@/lib/app-url";
import { Breadcrumb, EmptyState, PageHeader, Pagination } from "@/components/ui";
import { ListingCard } from "@/components/listings/ListingCard";
import {
  LANDING_MIN_LISTINGS,
  getLandingInventory,
  localityRedirectTarget,
  relatedLandingGroups,
  resolveLanding,
  type LandingConfig,
} from "@/server/listings/landing";
import { parseSearchParams, searchListings, SEARCH_PAGE_SIZE } from "@/server/listings/search";

function absolute(path: string): string {
  return path.startsWith("http") ? path : `${appUrl()}${path.startsWith("/") ? "" : "/"}${path}`;
}

function pageFrom(searchParams: Record<string, string | string[] | undefined>): number {
  return parseSearchParams(searchParams).page;
}

function searchHref(config: LandingConfig): string {
  const query = config.query;
  const params = new URLSearchParams();
  params.set("type", query.type === "RENT" ? "rent" : "buy");
  if (query.locality) params.set("locality", query.locality);
  if (query.propertyType) params.set("propertyType", query.propertyType);
  if (query.minPrice !== undefined) params.set("minPrice", String(query.minPrice));
  if (query.maxPrice !== undefined) params.set("maxPrice", String(query.maxPrice));
  if (query.bedrooms) params.set("bedrooms", String(query.bedrooms));
  return `/search?${params.toString()}`;
}

export async function generateMetadata({ params, searchParams }: PageProps<"/[city]/[...slug]">): Promise<Metadata> {
  const [{ city, slug }, queryParams] = await Promise.all([params, searchParams]);
  const config = await resolveLanding(city, slug);
  if (!config) return { title: "Not found", robots: { index: false, follow: false } };
  const page = pageFrom(queryParams);
  return {
    title: config.title,
    description: config.description,
    alternates: { canonical: config.canonicalPath },
    openGraph: {
      title: config.title,
      description: config.description,
      url: config.canonicalPath,
      type: "website",
    },
    robots: page > 1 ? { index: false, follow: true } : { index: true, follow: true },
  };
}

export default async function LandingPage({ params, searchParams }: PageProps<"/[city]/[...slug]">) {
  const [{ city, slug }, queryParams] = await Promise.all([params, searchParams]);
  const config = await resolveLanding(city, slug);
  if (!config) {
    const redirectTo = await localityRedirectTarget(city, slug);
    if (redirectTo) permanentRedirect(redirectTo);
    notFound();
  }

  const page = pageFrom(queryParams);
  const query = { ...config.query, page };
  const [{ rows, total, totalPages }, inventory] = await Promise.all([
    searchListings(query),
    getLandingInventory(),
  ]);

  // Gate data-thin pages. A landing page exists only when there are live homes.
  if (total < LANDING_MIN_LISTINGS) notFound();

  const base = appUrl();
  const crumbs = config.breadcrumbs.map((item) => ({ label: item.label, href: item.href }));
  const breadcrumbJsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: crumbs.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.label,
      ...(item.href ? { item: absolute(item.href) } : {}),
    })),
  };
  const itemListJsonLd = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: config.heading,
    numberOfItems: total,
    itemListElement: rows.map((row, index) => ({
      "@type": "ListItem",
      position: (page - 1) * SEARCH_PAGE_SIZE + index + 1,
      url: `${base}/property/${row.id}`,
      name: row.title,
    })),
  };
  const groups = relatedLandingGroups(config, inventory);
  const refineHref = searchHref(config);
  const word = config.deal === "RENT" ? "for rent" : "for sale";

  return (
    <div className="flex flex-col gap-6 py-2">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd).replace(/</g, "\\u003c") }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(itemListJsonLd).replace(/</g, "\\u003c") }}
      />

      <Breadcrumb items={crumbs} />

      <PageHeader
        bordered={false}
        eyebrow={`${config.city.name} · ${word}`}
        title={config.heading}
        description={`${total} live ${total === 1 ? "home" : "homes"} ${word} in ${config.city.name}.`}
        actions={
          <Link href={refineHref} className="text-sm font-medium text-brand hover:underline">
            Refine with filters
          </Link>
        }
      />

      <p className="max-w-3xl whitespace-pre-line text-[15px] leading-relaxed text-ink-soft">
        {config.intro}
      </p>

      {rows.length === 0 ? (
        <EmptyState
          title="No homes match on this page"
          description="Try the previous page or refine with filters."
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

      <Pagination
        page={page}
        totalPages={totalPages}
        buildHref={(target) => (target > 1 ? `${config.canonicalPath}?page=${target}` : config.canonicalPath)}
        total={total}
        pageSize={SEARCH_PAGE_SIZE}
      />

      {groups.length > 0 ? (
        <section className="flex flex-col gap-6 border-t border-line pt-6" aria-label="More searches">
          {groups.map((group) => (
            <nav key={group.title} aria-label={group.title} className="flex flex-col gap-2">
              <h2 className="text-lg">{group.title}</h2>
              <ul className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
                {group.links.map((link) => (
                  <li key={link.href}>
                    <Link href={link.href} className="text-brand hover:underline">
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </section>
      ) : null}
    </div>
  );
}
