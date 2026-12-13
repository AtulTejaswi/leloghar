import Link from "next/link";
import type { Listing, ListingPhoto, Locality, PropertyType } from "@prisma/client";
import { formatDate, formatRupees, isRecent } from "@/lib/format";
import { Badge } from "@/components/ui";
import { areaTypeLabel, areaUnitLabel, bhkLabel, pricePeriodLabel } from "@/server/listings/labels";
import { photoUrl } from "@/server/storage/images";
import { FavoriteButton } from "./FavoriteButton";
import { PhotoPlaceholder } from "./PhotoPlaceholder";

export type ListingWithBits = Listing & {
  photos: ListingPhoto[];
  locality: Locality | null;
  propertyType: PropertyType | null;
  owner?: { name: string; role: string; agencyName: string | null } | null;
  isFavorited?: boolean;
};

/** A short price for a card: ₹85 L, ₹1.2 Cr, or ₹28,000 a month. */
export function shortPrice(value: number, period: string | null): string {
  if (period === "MONTH" || period === "YEAR") {
    return `${formatRupees(value)}${period === "MONTH" ? " / mo" : " / yr"}`;
  }
  if (value >= 10_000_000) {
    const crore = value / 10_000_000;
    return `₹${crore % 1 === 0 ? crore.toFixed(0) : crore.toFixed(1)} Cr`;
  }
  if (value >= 100_000) {
    const lakh = value / 100_000;
    return `₹${lakh % 1 === 0 ? lakh.toFixed(0) : lakh.toFixed(1)} L`;
  }
  return formatRupees(value);
}

/** One result card: photo, price, the facts a buyer compares (SRCH-04). */
export function ListingCard({ listing, href }: { listing: ListingWithBits; href: string }) {
  const cover = listing.photos[0];
  const area =
    listing.areaValue && listing.areaType && listing.areaUnit
      ? `${listing.areaValue.toLocaleString("en-IN")} ${areaUnitLabel[listing.areaUnit]} ${areaTypeLabel[
          listing.areaType
        ].toLowerCase()}`
      : null;
  const bhk = bhkLabel(listing.bedrooms);
  const price = listing.price ? shortPrice(listing.price, listing.pricePeriod) : null;
  const isNew = isRecent(listing.publishedAt);

  return (
    <article className="group relative flex flex-col overflow-hidden rounded-[var(--radius-md)] border border-line bg-surface transition-shadow duration-200 hover:shadow-[var(--shadow-card)]">
      <Link href={href} className="block overflow-hidden" tabIndex={-1} aria-hidden>
        {cover ? (
          // eslint-disable-next-line @next/next/no-img-element -- sizes come from our own image service
          <img
            src={photoUrl(cover.storageKey, "card")}
            alt=""
            width={cover.width}
            height={cover.height}
            className="aspect-[4/3] w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
            loading="lazy"
          />
        ) : (
          <PhotoPlaceholder className="aspect-[4/3] w-full" />
        )}
      </Link>

      <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between p-2">
        <div className="flex flex-wrap gap-1">
          <Badge tone="neutral">{listing.owner?.role === "AGENT" ? "Agent" : "Owner"}</Badge>
          {isNew ? <Badge tone="brand">New</Badge> : null}
        </div>
        <div className="pointer-events-auto">
          <FavoriteButton listingId={listing.id} isFavorited={listing.isFavorited} />
        </div>
      </div>

      <div className="flex flex-1 flex-col gap-1.5 p-3">
        <p className="font-display text-[21px] leading-tight text-ink">{price ?? "Price on request"}</p>
        <Link href={href} className="line-clamp-2 text-sm font-medium leading-snug text-ink hover:text-brand">
          {listing.title || `${listing.transactionType === "RENT" ? "Rent" : "Sale"} listing`}
        </Link>
        <p className="text-[13px] text-ink-soft">
          {[bhk, area].filter(Boolean).join(" · ") || "Details not given"}
        </p>
        <div className="mt-auto flex flex-wrap items-center gap-x-2 pt-1 text-[12px] text-ink-faint">
          <span>{listing.locality?.name ?? "Pune"}</span>
          {listing.publishedAt ? (
            <>
              <span aria-hidden>·</span>
              <span>Posted {formatDate(listing.publishedAt)}</span>
            </>
          ) : null}
          {listing.pricePeriod ? <span className="sr-only">Price {pricePeriodLabel[listing.pricePeriod]}</span> : null}
        </div>
      </div>
    </article>
  );
}

export function ListingCardSkeleton() {
  return (
    <div className="overflow-hidden rounded-[var(--radius-md)] border border-line bg-surface">
      <div className="aspect-[4/3] w-full bg-line-soft" />
      <div className="flex flex-col gap-2 p-3">
        <div className="h-5 w-1/2 rounded-sm bg-line-soft" />
        <div className="h-4 w-4/5 rounded-sm bg-line-soft" />
        <div className="h-3 w-2/3 rounded-sm bg-line-soft" />
      </div>
    </div>
  );
}

export function ListingGrid({ listings, emptyHref = "/post" }: { listings: ListingWithBits[]; emptyHref?: string }) {
  if (listings.length === 0) {
    return (
      <div className="rounded-[var(--radius-md)] border border-dashed border-line bg-surface px-4 py-8">
        <p className="text-[15px] font-medium text-ink">No listings yet</p>
        <p className="mt-1 text-sm text-ink-soft">
          Post a property to see it here. A person checks every new listing before it goes live.
        </p>
        <Link href={emptyHref} className="mt-3 inline-block text-sm font-medium text-brand hover:underline">
          Post a property
        </Link>
      </div>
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
