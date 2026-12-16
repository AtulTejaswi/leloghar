import type { Metadata } from "next";
import Link from "next/link";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { site } from "@/config/site";
import { db } from "@/server/db";
import { getListingForPage } from "@/server/listings/queries";
import { areaUnitLabel } from "@/server/listings/labels";
import { photoUrl } from "@/server/storage/images";
import { searchListings } from "@/server/listings/search";
import { getCurrentUser } from "@/server/auth/session";
import { formatShortPrice } from "@/lib/format";
import { Breadcrumb, ButtonLink, Notice } from "@/components/ui";
import { ListingDetail } from "@/components/listings/ListingDetail";
import { ListingCard } from "@/components/listings/ListingCard";
import { ContactPanel } from "@/components/listings/ContactPanel";
import { MobileContactBar } from "@/components/listings/MobileContactBar";

function absoluteUrl(url: string, base: string): string {
  if (url.startsWith("http")) return url;
  return `${base}${url.startsWith("/") ? "" : "/"}${url}`;
}

async function requestBase(): Promise<string> {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? "http";
  return `${proto}://${host}`;
}

export async function generateMetadata({ params }: PageProps<"/property/[id]">): Promise<Metadata> {
  const { id } = await params;
  const listing = await getListingForPage(id);
  if (!listing) return { title: "Listing not found" };

  const bits = [
    listing.bedrooms ? `${listing.bedrooms} BHK` : null,
    listing.propertyType?.name,
    listing.locality?.name,
    site.city,
  ].filter(Boolean);

  const title = listing.title || `Property in ${listing.locality?.name ?? site.city}`;
  const description = `${bits.join(" · ")}. ${listing.description.slice(0, 150)}`.trim();

  if (listing.status !== "PUBLISHED") {
    return { title, description, robots: { index: false, follow: false } };
  }

  const base = await requestBase();
  const cover = listing.photos[0];
  const image = cover ? absoluteUrl(photoUrl(cover.storageKey, "card"), base) : null;
  const images = image && cover ? [{ url: image, width: cover.width, height: cover.height, alt: title }] : undefined;

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      type: "article",
      url: `${base}/property/${listing.id}`,
      images,
    },
    twitter: {
      card: image ? "summary_large_image" : "summary",
      title,
      description,
      images: image ? [image] : undefined,
    },
  };
}

const statusMessage: Record<string, string> = {
  PAUSED: "This listing is paused. It is not live right now.",
  CLOSED: "This listing is closed. The home is sold or rented.",
  EXPIRED: "This listing has expired.",
};

/** The public property page (SRCH-07 to SRCH-10). Live listings plus a banner for closed ones. */
export default async function PropertyPage({ params, searchParams }: PageProps<"/property/[id]">) {
  const { id } = await params;
  const listing = await getListingForPage(id);
  if (!listing) notFound();

  const [query, user, base] = await Promise.all([searchParams, getCurrentUser(), requestBase()]);

  const live = listing.status === "PUBLISHED";
  const requested = Number(Array.isArray(query.photo) ? query.photo[0] : query.photo);
  const photoIndex =
    Number.isInteger(requested) && requested >= 0 && requested < listing.photos.length ? requested : 0;
  const reported = query.reported === "1";
  const error = typeof query.err === "string" ? query.err : null;

  const shareUrl = `${base}/property/${listing.id}`;
  const loginHref = `/login?next=${encodeURIComponent(`/property/${listing.id}`)}`;
  const isFavorited =
    live && user
      ? Boolean(
          await db.favorites.findUnique({
            where: { userId_listingId: { userId: user.id, listingId: listing.id } },
            select: { id: true },
          }),
        )
      : false;

  const transaction = listing.transactionType === "RENT" ? "RENT" : "BUY";
  const searchType = transaction === "RENT" ? "rent" : "buy";
  const similarHref = `/search?type=${searchType}${listing.locality ? `&locality=${listing.locality.slug}` : ""}`;

  // Same transaction, locality and property type. Never the listing itself.
  const similar = listing.locality
    ? await searchListings({
        type: transaction,
        locality: listing.locality.slug,
        propertyType: listing.propertyType?.slug,
        areaUnit: listing.areaUnit ?? "SQ_FT",
        ready: false,
        sort: "newest",
        view: "list",
        page: 1,
      })
    : null;
  const similarRows = (similar?.rows ?? []).filter((row) => row.id !== listing.id).slice(0, 3);

  const crumbs = [
    { label: "Home", href: "/" },
    { label: transaction === "RENT" ? "Rent" : "Buy", href: `/search?type=${searchType}` },
    ...(listing.locality
      ? [{ label: listing.locality.name, href: `/search?type=${searchType}&locality=${listing.locality.slug}` }]
      : []),
    { label: listing.title || "Listing" },
  ];

  const contactUser = user ? { name: user.name, phone: user.phone } : null;

  // Structured data for search engines and link previews (WhatsApp, social).
  const jsonLd = live
    ? {
        "@context": "https://schema.org",
        "@type": "RealEstateListing",
        name: listing.title || `Property in ${listing.locality?.name ?? site.city}`,
        description: listing.description.slice(0, 500) || undefined,
        url: shareUrl,
        datePosted: listing.publishedAt?.toISOString(),
        image: listing.photos.map((photo) => absoluteUrl(photoUrl(photo.storageKey, "full"), base)),
        numberOfRooms: listing.bedrooms ?? undefined,
        floorSize:
          listing.areaValue && listing.areaUnit
            ? { "@type": "QuantitativeValue", value: listing.areaValue, unitText: areaUnitLabel[listing.areaUnit] }
            : undefined,
        address: {
          "@type": "PostalAddress",
          addressLocality: listing.locality?.name ?? site.city,
          addressRegion: listing.city?.name ?? site.city,
          addressCountry: "IN",
        },
        offers:
          listing.price !== null
            ? {
                "@type": "Offer",
                price: listing.price,
                priceCurrency: "INR",
                availability: "https://schema.org/InStock",
                url: shareUrl,
              }
            : undefined,
      }
    : null;

  return (
    <div className={`flex flex-col gap-6 ${live ? "pb-20 lg:pb-0" : ""}`}>
      {jsonLd ? (
        <script
          type="application/ld+json"
          // "<" is escaped so listing text can never close the script tag.
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }}
        />
      ) : null}

      <Breadcrumb items={crumbs} />

      {reported ? <Notice tone="success">Thank you. The review team will look at this listing.</Notice> : null}
      {error ? <Notice tone="danger">{error}</Notice> : null}

      {!live ? (
        <Notice
          tone="warn"
          action={
            <ButtonLink href={similarHref} variant="secondary" size="sm">
              See similar homes
            </ButtonLink>
          }
        >
          {statusMessage[listing.status] ?? "This listing is not live."}
        </Notice>
      ) : null}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0">
          <ListingDetail
            listing={listing}
            photoIndex={photoIndex}
            favourite={live}
            isFavorited={isFavorited}
            shareUrl={live ? shareUrl : null}
          />
        </div>

        {live ? (
          <aside className="hidden flex-col gap-3 lg:sticky lg:top-24 lg:flex lg:self-start">
            <ContactPanel listing={listing} user={contactUser} loginHref={loginHref} />
          </aside>
        ) : (
          <aside className="hidden lg:block">
            <div className="rounded-[var(--radius-md)] border border-line bg-surface p-4 text-sm text-ink-soft">
              This listing is not live, so the enquiry form is closed.
              <div className="mt-3">
                <ButtonLink href={similarHref} variant="secondary" size="sm">
                  See similar homes
                </ButtonLink>
              </div>
            </div>
          </aside>
        )}
      </div>

      {similarRows.length > 0 ? (
        <section className="flex flex-col gap-3">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-xl">Similar homes{listing.locality ? ` in ${listing.locality.name}` : ` in ${site.city}`}</h2>
            <Link href={similarHref} className="text-sm font-medium text-brand hover:underline">
              See all
            </Link>
          </div>
          <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {similarRows.map((row) => (
              <li key={row.id}>
                <ListingCard listing={row} href={`/property/${row.id}`} />
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {live ? (
        <MobileContactBar
          listingId={listing.id}
          price={listing.price === null ? "Price on request" : formatShortPrice(listing.price, listing.pricePeriod)}
          loginHref={loginHref}
          loggedIn={Boolean(user)}
        >
          <ContactPanel listing={listing} user={contactUser} loginHref={loginHref} />
        </MobileContactBar>
      ) : null}
    </div>
  );
}
