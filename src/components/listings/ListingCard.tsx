import Link from "next/link";
import type { Listing, ListingPhoto, Locality, PropertyType, VerificationLevel } from "@prisma/client";
import { formatDate, formatShortPrice, isRecent, pricePerSqft } from "@/lib/format";
import { isFeaturedActive } from "@/lib/featured";
import { Badge, Icon } from "@/components/ui";
import { areaUnitLabel, bhkLabel } from "@/server/listings/labels";
import { activePhysicalVerification } from "@/server/listings/verification";
import { FavoriteButton } from "./FavoriteButton";
import { PhotoCarousel } from "./PhotoCarousel";
import { PhotoPlaceholder } from "./PhotoPlaceholder";

export type ListingWithBits = Listing & {
  photos: ListingPhoto[];
  locality: Locality | null;
  propertyType: PropertyType | null;
  owner?: { name: string; role: string; agencyName: string | null } | null;
  verifications?: { level: VerificationLevel; verifiedAt: Date; expiresAt: Date | null }[];
  isFavorited?: boolean;
  _count?: { photos: number } | null;
};

function ordinal(n: number): string {
  const mod100 = n % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${n}th`;
  return `${n}${["th", "st", "nd", "rd"][n % 10] ?? "th"}`;
}

function floorText(floor: number | null, total: number | null): string | null {
  if (floor === null) return null;
  if (floor === 0) return total ? `Ground of ${total}` : "Ground floor";
  return total ? `${ordinal(floor)} of ${total}` : `${ordinal(floor)} floor`;
}

function areaText(listing: ListingWithBits): string | null {
  if (!listing.areaValue || !listing.areaUnit) return null;
  return `${listing.areaValue.toLocaleString("en-IN")} ${areaUnitLabel[listing.areaUnit]}`;
}

function listingTitle(listing: ListingWithBits): string {
  return listing.title || `${listing.transactionType === "RENT" ? "Rent" : "Sale"} listing`;
}

function priceText(listing: ListingWithBits): string {
  return listing.price === null ? "Price on request" : formatShortPrice(listing.price, listing.pricePeriod);
}

function perSqftText(listing: ListingWithBits): string | null {
  if (listing.price === null || listing.pricePeriod) return null;
  return pricePerSqft(listing.price, listing.areaValue, listing.areaUnit);
}

/** Badges that only appear when the owner gave the fact (Phase 4.3). */
export function listingTags(listing: Pick<ListingWithBits, "transactionType" | "saleType" | "possessionStatus" | "possessionYear" | "ownership">): string[] {
  const tags: string[] = [];
  if (listing.transactionType === "BUY" && listing.saleType) {
    tags.push(listing.saleType === "RESALE" ? "Resale" : "New booking");
  }
  if (listing.possessionStatus === "UNDER_CONSTRUCTION") {
    tags.push(listing.possessionYear ? `UC · ${listing.possessionYear}` : "Under construction");
  } else if (listing.possessionStatus === "READY") {
    tags.push(listing.possessionYear ? `Ready · ${listing.possessionYear}` : "Ready to move");
  }
  if (listing.ownership) {
    tags.push(
      listing.ownership === "FREEHOLD"
        ? "Freehold"
        : listing.ownership === "COOPERATIVE"
          ? "Co-op"
          : "Leasehold",
    );
  }
  return tags.slice(0, 3);
}

function ListingTags({ listing }: { listing: ListingWithBits }) {
  const tags = listingTags(listing);
  if (tags.length === 0) return null;
  return (
    <div className="flex flex-wrap gap-1">
      {tags.map((tag) => (
        <Badge key={tag} tone="neutral">
          {tag}
        </Badge>
      ))}
    </div>
  );
}

/** Bed, area and floor icons at 16 px, only when the value exists. Locality last. */
function Facts({ listing }: { listing: ListingWithBits }) {
  const bhk = bhkLabel(listing.bedrooms);
  const area = areaText(listing);
  const floor = floorText(listing.floor, listing.totalFloors);
  return (
    <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-ink-soft">
      {bhk ? (
        <span className="inline-flex items-center gap-1">
          <Icon name="bed" size={16} />
          {bhk}
        </span>
      ) : null}
      {area ? (
        <span className="inline-flex items-center gap-1">
          <Icon name="ruler" size={16} />
          {area}
        </span>
      ) : null}
      {floor ? (
        <span className="inline-flex items-center gap-1">
          <Icon name="layers" size={16} />
          {floor}
        </span>
      ) : null}
      {listing.society ? <span className="max-w-48 truncate">{listing.society}</span> : null}
      {listing.locality?.name ? <span>{listing.locality.name}</span> : null}
    </p>
  );
}

function Poster({ listing }: { listing: ListingWithBits }) {
  const isAgent = listing.owner?.role === "AGENT";
  const posterName = isAgent
    ? listing.owner?.agencyName ?? listing.owner?.name
    : listing.owner?.name;
  return (
    <span className="inline-flex min-w-0 items-center gap-1.5 text-caption text-ink-faint">
      <Badge preset={isAgent ? "agent" : "owner"} />
      {posterName ? <span className="truncate text-ink-soft">{posterName}</span> : null}
    </span>
  );
}

/** 4:3 photo with badges, the saved heart (36 px, top right) and a photo-count chip. */
function Photo({
  listing,
  className = "",
  showFavorite = true,
}: {
  listing: ListingWithBits;
  className?: string;
  showFavorite?: boolean;
}) {
  const galleryPhotos = listing.photos.filter((photo) => (photo.kind ?? "PHOTO") === "PHOTO");
  const cover = galleryPhotos[0];
  const count = listing._count?.photos ?? galleryPhotos.length;
  const physicallyVerified = activePhysicalVerification(listing.verifications, undefined, listing.status);
  return (
    <div className={`relative overflow-hidden ${className}`}>
      {cover ? (
        <PhotoCarousel photos={galleryPhotos} />
      ) : (
        <PhotoPlaceholder className="aspect-[4/3] h-full w-full" />
      )}

      <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between p-2">
        <div className="flex flex-wrap gap-1">
          {isFeaturedActive(listing) ? <Badge preset="sponsored" /> : null}
          {isRecent(listing.publishedAt, 3) ? <Badge preset="new" /> : null}
          {physicallyVerified ? <Badge tone="success">Physically verified</Badge> : null}
        </div>
        {showFavorite ? (
          <div className="pointer-events-auto">
            <FavoriteButton listingId={listing.id} isFavorited={listing.isFavorited} />
          </div>
        ) : null}
      </div>

      {count > 0 ? (
        <span className="num pointer-events-none absolute bottom-2 left-2 inline-flex items-center gap-1 rounded-full bg-ink-deep/75 px-2 py-0.5 text-[11px] font-medium text-white">
          <Icon name="photo" size={16} />
          {count} {count === 1 ? "photo" : "photos"}
        </span>
      ) : null}
    </div>
  );
}

/**
 * Facts first: price, facts line, title, then poster and date. Whole card is one link.
 * With preview, the card is a still picture: no link and no saved heart.
 */
export function ListingCard({
  listing,
  href,
  preview = false,
}: {
  listing: ListingWithBits;
  href: string;
  preview?: boolean;
}) {
  const perSqft = perSqftText(listing);
  return (
    <article
      className={`relative flex flex-col overflow-hidden rounded-[var(--radius-md)] border border-line bg-surface ${
        preview ? "" : "transition-colors duration-[var(--duration-fast)] hover:border-brand"
      }`}
    >
      {preview ? null : (
        <Link href={href} className="absolute inset-0 z-10 rounded-[var(--radius-md)]" aria-label={listingTitle(listing)} />
      )}

      <Photo listing={listing} showFavorite={!preview} />

      <div className="flex flex-1 flex-col gap-1.5 p-3">
        <div className="flex flex-wrap items-baseline gap-x-2">
          <p className="num font-display text-[26px] leading-tight text-accent-dark">{priceText(listing)}</p>
          {perSqft ? <span className="num text-[12px] text-ink-faint">{perSqft}</span> : null}
        </div>
        <ListingTags listing={listing} />
        <Facts listing={listing} />
        <p className="line-clamp-2 text-[13px] leading-snug text-ink-soft">{listingTitle(listing)}</p>
        <div className="mt-auto flex flex-wrap items-center justify-between gap-x-2 gap-y-1 pt-2">
          <Poster listing={listing} />
          {listing.publishedAt ? (
            <span className="num text-caption text-ink-faint">Posted {formatDate(listing.publishedAt)}</span>
          ) : null}
        </div>
      </div>
    </article>
  );
}

/** List view: photo left (280 px), facts in the middle, price column on the right. */
export function ListingRow({ listing, href }: { listing: ListingWithBits; href: string }) {
  const perSqft = perSqftText(listing);
  return (
    <>
      <div className="sm:hidden">
        <ListingCard listing={listing} href={href} />
      </div>

      <article className="relative hidden gap-4 rounded-[var(--radius-md)] border border-line bg-surface p-3 transition-colors duration-[var(--duration-fast)] hover:border-brand sm:flex">
        <Link href={href} className="absolute inset-0 z-10 rounded-[var(--radius-md)]" aria-label={listingTitle(listing)} />

        <Photo listing={listing} className="w-[280px] shrink-0 rounded-[var(--radius-sm)]" />

        <div className="flex min-w-0 flex-1 flex-col gap-2 py-1">
          <p className="line-clamp-2 text-base font-medium leading-snug text-ink">{listingTitle(listing)}</p>
          <ListingTags listing={listing} />
          <Facts listing={listing} />
          {listing.propertyType?.name ? <p className="text-[13px] text-ink-faint">{listing.propertyType.name}</p> : null}
        </div>

        <div className="flex w-44 shrink-0 flex-col items-end gap-1 py-1 text-right">
          <p className="num font-display text-[28px] leading-tight text-accent-dark">{priceText(listing)}</p>
          {perSqft ? <p className="num text-[12px] text-ink-faint">{perSqft}</p> : null}
          <div className="mt-auto flex flex-col items-end gap-1">
            <Poster listing={listing} />
            {listing.publishedAt ? (
              <span className="num text-caption text-ink-faint">Posted {formatDate(listing.publishedAt)}</span>
            ) : null}
          </div>
        </div>
      </article>
    </>
  );
}
