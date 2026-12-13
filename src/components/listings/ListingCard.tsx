import Link from "next/link";
import type { Listing, ListingPhoto, Locality, PropertyType } from "@prisma/client";
import { formatDate, formatRupees } from "@/lib/format";
import { Badge, EmptyState } from "@/components/ui";
import { areaTypeLabel, areaUnitLabel, bhkLabel, transactionLabel } from "@/server/listings/labels";
import { photoUrl } from "@/server/storage/images";

export type ListingWithBits = Listing & {
  photos: ListingPhoto[];
  locality: Locality | null;
  propertyType: PropertyType | null;
  owner?: { name: string; role: string; agencyName: string | null } | null;
};

/** One result row: first photo at a 4:3 crop, then the facts a buyer compares (SRCH-04). */
export function ListingCard({ listing, href }: { listing: ListingWithBits; href: string }) {
  const cover = listing.photos[0];
  const area = listing.areaValue && listing.areaType && listing.areaUnit
    ? `${listing.areaValue.toLocaleString("en-IN")} ${areaUnitLabel[listing.areaUnit]} ${areaTypeLabel[listing.areaType].toLowerCase()}`
    : null;
  const bhk = bhkLabel(listing.bedrooms);
  const price = listing.price
    ? `${formatRupees(listing.price)}${listing.pricePeriod === "MONTH" ? " / month" : listing.pricePeriod === "YEAR" ? " / year" : ""}`
    : null;

  return (
    <article className="flex flex-col overflow-hidden rounded-md border border-line bg-surface">
      <Link href={href} className="block">
        {cover ? (
          // eslint-disable-next-line @next/next/no-img-element -- sizes come from our own image service
          <img
            src={photoUrl(cover.storageKey, "card")}
            alt={listing.title || "Property photo"}
            width={cover.width}
            height={cover.height}
            className="aspect-[4/3] w-full object-cover"
            loading="lazy"
          />
        ) : (
          <div className="aspect-[4/3] w-full bg-line-soft" aria-hidden />
        )}
      </Link>

      <div className="flex flex-1 flex-col gap-1 p-3">
        <p className="text-[15px] font-semibold text-ink">{price ?? "Price not given"}</p>
        <Link href={href} className="line-clamp-2 text-sm text-ink hover:text-brand">
          {listing.title || `${transactionLabel[listing.transactionType ?? "BUY"]} listing`}
        </Link>
        <p className="text-sm text-ink-soft">
          {[bhk, area, listing.locality?.name].filter(Boolean).join(" · ")}
        </p>
        <div className="mt-auto flex flex-wrap items-center gap-2 pt-2 text-xs text-ink-faint">
          <Badge>{listing.owner?.role === "AGENT" ? "Agent" : "Owner"}</Badge>
          {listing.publishedAt ? <span>Posted {formatDate(listing.publishedAt)}</span> : null}
        </div>
      </div>
    </article>
  );
}

export function ListingCardSkeleton() {
  return (
    <div className="overflow-hidden rounded-md border border-line bg-surface">
      <div className="aspect-[4/3] w-full animate-pulse bg-line-soft" />
      <div className="flex flex-col gap-2 p-3">
        <div className="h-4 w-1/2 animate-pulse rounded-sm bg-line-soft" />
        <div className="h-4 w-3/4 animate-pulse rounded-sm bg-line-soft" />
      </div>
    </div>
  );
}

export function ListingGrid({ listings, emptyHref = "/post" }: { listings: ListingWithBits[]; emptyHref?: string }) {
  if (listings.length === 0) {
    return (
      <EmptyState
        title="No listings yet"
        description="Post a property to see it here. Every new listing is checked by a person before it goes live."
        action={
          <Link href={emptyHref} className="text-sm font-medium text-brand hover:underline">
            Post a property
          </Link>
        }
      />
    );
  }

  return (
    <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {listings.map((listing) => (
        <li key={listing.id}>
          <ListingCard listing={listing} href={`/property/${listing.id}`} />
        </li>
      ))}
    </ul>
  );
}
