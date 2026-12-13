import Link from "next/link";
import type { Amenity, City, Listing, ListingPhoto, Locality, PropertyType } from "@prisma/client";
import {
  Bath,
  BedDouble,
  Building2,
  CalendarClock,
  Compass,
  Layers,
  Maximize,
  Sofa,
} from "lucide-react";
import { formatDate, formatRupees } from "@/lib/format";
import { Badge } from "@/components/ui";
import {
  areaTypeLabel,
  areaUnitLabel,
  bhkLabel,
  facingLabel,
  furnishingLabel,
  possessionLabel,
  pricePeriodLabel,
  transactionLabel,
} from "@/server/listings/labels";
import { photoUrl } from "@/server/storage/images";
import { PhotoPlaceholder } from "./PhotoPlaceholder";

export type ListingDetailData = Listing & {
  photos: ListingPhoto[];
  amenities: { amenity: Amenity }[];
  locality: Locality | null;
  city: City | null;
  propertyType: PropertyType | null;
  owner: { name: string; role: string; agencyName: string | null } | null;
};

/**
 * The one view used by the owner's preview and the public page.
 * Empty values are hidden, never shown as 0 or "No" (SRCH-08).
 */
export function ListingDetail({
  listing,
  photoIndex = 0,
  photoHref,
}: {
  listing: ListingDetailData;
  photoIndex?: number;
  photoHref?: (index: number) => string;
}) {
  const price = listing.price
    ? `${formatRupees(listing.price)}${listing.pricePeriod ? ` ${pricePeriodLabel[listing.pricePeriod]}` : ""}`
    : null;

  const areaText =
    listing.areaValue && listing.areaType && listing.areaUnit
      ? `${listing.areaValue.toLocaleString("en-IN")} ${areaUnitLabel[listing.areaUnit]} ${areaTypeLabel[
          listing.areaType
        ].toLowerCase()}`
      : null;

  const facts = [
    {
      icon: BedDouble,
      label: bhkLabel(listing.bedrooms),
      hint: "Bedrooms",
    },
    {
      icon: Bath,
      label: listing.bathrooms === null ? null : `${listing.bathrooms}`,
      hint: "Bathrooms",
    },
    { icon: Maximize, label: areaText, hint: "Area" },
    {
      icon: Building2,
      label: listing.propertyType?.name ?? null,
      hint: "Property type",
    },
    {
      icon: Layers,
      label:
        listing.floor === null && listing.totalFloors === null
          ? null
          : `Floor ${listing.floor ?? "—"}${listing.totalFloors ? ` of ${listing.totalFloors}` : ""}`,
      hint: "Floor",
    },
    {
      icon: Sofa,
      label: listing.furnishing ? furnishingLabel[listing.furnishing] : null,
      hint: "Furnishing",
    },
    {
      icon: Compass,
      label: listing.facing ? `${facingLabel[listing.facing]} facing` : null,
      hint: "Facing",
    },
    {
      icon: CalendarClock,
      label: listing.possessionStatus
        ? possessionLabel[listing.possessionStatus]
        : listing.availableFrom
          ? `From ${formatDate(listing.availableFrom)}`
          : listing.transactionType === "RENT"
            ? "Available now"
            : null,
      hint: "Availability",
    },
  ].filter((fact) => fact.label);

  const extras = [
    { label: "Balconies", value: listing.balconies === null ? null : String(listing.balconies) },
    { label: "Property age", value: listing.ageYears === null ? null : listing.ageYears === 0 ? "New" : `${listing.ageYears} years` },
    { label: "Deposit", value: listing.deposit === null ? null : formatRupees(listing.deposit) },
    {
      label: "Maintenance",
      value:
        listing.maintenance === null
          ? null
          : listing.maintenanceIncluded
            ? "Included in rent"
            : `${formatRupees(listing.maintenance)} per month`,
    },
    { label: "Negotiable", value: listing.negotiable ? "Yes" : null },
    { label: "Society", value: listing.society || null },
  ].filter((item) => item.value);

  const safeIndex = Math.min(Math.max(photoIndex, 0), Math.max(listing.photos.length - 1, 0));
  const cover = listing.photos[safeIndex];
  const gallery = listing.photos
    .map((photo, index) => ({ photo, index }))
    .filter((item) => item.index !== safeIndex)
    .slice(0, 4);

  const posterLabel = listing.owner?.role === "AGENT" ? "Agent" : "Owner";
  const location = [listing.locality?.name, listing.city?.name].filter(Boolean).join(", ");

  return (
    <article className="flex flex-col gap-6">
      {cover ? (
        <div className="flex flex-col gap-2">
          <div className="relative overflow-hidden rounded-[var(--radius-lg)] border border-line bg-line-soft">
            {/* eslint-disable-next-line @next/next/no-img-element -- our own image service */}
            <img
              src={photoUrl(cover.storageKey, "full")}
              alt={listing.title || "Property photo"}
              width={cover.width}
              height={cover.height}
              className="aspect-[4/3] w-full object-cover sm:aspect-[16/10]"
            />
            {listing.photos.length > 1 ? (
              <p className="absolute bottom-3 right-3 rounded-full bg-ink-deep/80 px-3 py-1 text-[12px] text-white">
                {safeIndex + 1} / {listing.photos.length}
              </p>
            ) : null}
          </div>

          {gallery.length > 0 ? (
            <ul className="grid grid-cols-4 gap-2">
              {gallery.map(({ photo, index }) =>
                photoHref ? (
                  <li key={photo.id}>
                    <Link
                      href={photoHref(index)}
                      aria-label={`Show photo ${index + 1} of ${listing.photos.length}`}
                      className="block overflow-hidden rounded-[var(--radius-sm)] border border-line hover:border-brand"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element -- our own image service */}
                      <img
                        src={photoUrl(photo.storageKey, "thumb")}
                        alt=""
                        width={photo.width}
                        height={photo.height}
                        className="aspect-[4/3] w-full object-cover"
                        loading="lazy"
                      />
                    </Link>
                  </li>
                ) : (
                  <li key={photo.id}>
                    {/* eslint-disable-next-line @next/next/no-img-element -- our own image service */}
                    <img
                      src={photoUrl(photo.storageKey, "thumb")}
                      alt=""
                      width={photo.width}
                      height={photo.height}
                      className="aspect-[4/3] w-full rounded-[var(--radius-sm)] border border-line object-cover"
                      loading="lazy"
                    />
                  </li>
                ),
              )}
            </ul>
          ) : null}
        </div>
      ) : (
        <PhotoPlaceholder className="aspect-[4/3] max-h-[420px] w-full rounded-[var(--radius-lg)] border border-line" />
      )}

      <header className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone="brand">{listing.transactionType ? transactionLabel[listing.transactionType] : "Listing"}</Badge>
          {listing.owner ? <Badge tone="neutral">Posted by {posterLabel}</Badge> : null}
          {listing.propertyType ? <Badge tone="neutral">{listing.propertyType.name}</Badge> : null}
        </div>

        <h1 className="text-3xl leading-tight text-ink sm:text-4xl">
          {listing.title || "Untitled listing"}
        </h1>

        <p className="text-sm text-ink-soft">
          {[location, listing.society].filter(Boolean).join(" · ") || "Location not given"}
        </p>

        <div className="mt-1 flex flex-wrap items-baseline gap-x-4 gap-y-1">
          <p className="font-display text-3xl text-ink">{price ?? "Price on request"}</p>
          {listing.publishedAt ? (
            <p className="text-[13px] text-ink-faint">Posted {formatDate(listing.publishedAt)}</p>
          ) : null}
        </div>
      </header>

      {facts.length > 0 ? (
        <section>
          <h2 className="mb-3 text-lg">Key facts</h2>
          <dl className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
            {facts.map((fact) => (
              <div key={fact.hint} className="rounded-[var(--radius-sm)] border border-line bg-surface px-3 py-2.5">
                <dt className="flex items-center gap-1.5 text-[12px] text-ink-soft">
                  <fact.icon className="size-3.5" aria-hidden strokeWidth={1.75} />
                  {fact.hint}
                </dt>
                <dd className="mt-1 text-sm font-medium text-ink">{fact.label}</dd>
              </div>
            ))}
          </dl>
        </section>
      ) : null}

      {extras.length > 0 ? (
        <section>
          <h2 className="mb-2 text-lg">More details</h2>
          <dl className="grid gap-x-6 border-t border-line sm:grid-cols-2">
            {extras.map((item) => (
              <div key={item.label} className="flex justify-between gap-4 border-b border-line-soft py-1.5 text-sm">
                <dt className="text-ink-soft">{item.label}</dt>
                <dd className="text-right text-ink">{item.value}</dd>
              </div>
            ))}
          </dl>
        </section>
      ) : null}

      {listing.description ? (
        <section>
          <h2 className="mb-2 text-lg">About this property</h2>
          <p className="max-w-[65ch] whitespace-pre-line text-[15px] leading-relaxed text-ink">{listing.description}</p>
        </section>
      ) : null}

      {listing.amenities.length > 0 ? (
        <section>
          <h2 className="mb-2 text-lg">Amenities</h2>
          <ul className="flex flex-wrap gap-1.5">
            {listing.amenities.map(({ amenity }) => (
              <li key={amenity.id}>
                <Badge>{amenity.name}</Badge>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </article>
  );
}
