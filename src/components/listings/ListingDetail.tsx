import Link from "next/link";
import type { Amenity, City, Listing, ListingPhoto, Locality, PropertyType } from "@prisma/client";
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

export type ListingDetailData = Listing & {
  photos: ListingPhoto[];
  amenities: { amenity: Amenity }[];
  locality: Locality | null;
  city: City | null;
  propertyType: PropertyType | null;
  owner: { name: string; role: string; agencyName: string | null } | null;
};

/**
 * The one view used by the owner's preview and (from Phase 4) the public page.
 * Empty values are hidden, never shown as 0 or "No" (SRCH-08).
 */
export function ListingDetail({
  listing,
  photoIndex = 0,
  photoHref,
}: {
  listing: ListingDetailData;
  /** Which photo is large. The owner preview always uses the first. */
  photoIndex?: number;
  /** When given, the small photos become links to another photo. */
  photoHref?: (index: number) => string;
}) {
  const price = listing.price
    ? `${formatRupees(listing.price)}${
        listing.pricePeriod ? ` ${pricePeriodLabel[listing.pricePeriod]}` : ""
      }`
    : null;

  const facts: { label: string; value: string | null }[] = [
    {
      label: "Type",
      value: listing.propertyType ? listing.propertyType.name : null,
    },
    { label: "For", value: listing.transactionType ? transactionLabel[listing.transactionType] : null },
    { label: "Bedrooms", value: bhkLabel(listing.bedrooms) },
    { label: "Bathrooms", value: listing.bathrooms === null ? null : String(listing.bathrooms) },
    { label: "Balconies", value: listing.balconies === null ? null : String(listing.balconies) },
    {
      label: "Area",
      value:
        listing.areaValue && listing.areaType && listing.areaUnit
          ? `${listing.areaValue.toLocaleString("en-IN")} ${areaUnitLabel[listing.areaUnit]} (${areaTypeLabel[
              listing.areaType
            ].toLowerCase()})`
          : null,
    },
    {
      label: "Floor",
      value:
        listing.floor === null && listing.totalFloors === null
          ? null
          : `${listing.floor ?? "—"}${listing.totalFloors ? ` of ${listing.totalFloors}` : ""}`,
    },
    { label: "Furnishing", value: listing.furnishing ? furnishingLabel[listing.furnishing] : null },
    { label: "Facing", value: listing.facing ? facingLabel[listing.facing] : null },
    { label: "Age", value: listing.ageYears === null ? null : listing.ageYears === 0 ? "New" : `${listing.ageYears} years` },
    {
      label: "Possession",
      value: listing.possessionStatus ? possessionLabel[listing.possessionStatus] : null,
    },
    {
      label: "Available",
      value: listing.availableFrom ? `From ${formatDate(listing.availableFrom)}` : listing.transactionType === "RENT" ? "Immediately" : null,
    },
    {
      label: "Deposit",
      value: listing.deposit === null ? null : formatRupees(listing.deposit),
    },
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
  ];

  const visibleFacts = facts.filter((fact) => fact.value !== null && fact.value !== "");
  const safeIndex = Math.min(Math.max(photoIndex, 0), Math.max(listing.photos.length - 1, 0));
  const cover = listing.photos[safeIndex];
  const gallery = listing.photos
    .map((photo, index) => ({ photo, index }))
    .filter((item) => item.index !== safeIndex)
    .slice(0, 4);

  const posterLabel = listing.owner?.role === "AGENT" ? "Agent" : "Owner";

  return (
    <article className="flex flex-col gap-6">
      <div>
        <div className="flex flex-wrap items-baseline gap-3">
          <h1 className="text-2xl">{listing.title || "Untitled listing"}</h1>
          {listing.owner ? <Badge tone="brand">Posted by {posterLabel}</Badge> : null}
        </div>
        <p className="mt-1 text-sm text-ink-soft">
          {[listing.locality?.name, listing.city?.name, listing.society].filter(Boolean).join(", ")}
        </p>
      </div>

      {cover ? (
        <div className="grid gap-2 sm:grid-cols-[2fr_1fr]">
          {/* eslint-disable-next-line @next/next/no-img-element -- our own image service */}
          <img
            src={photoUrl(cover.storageKey, "full")}
            alt={listing.title || "Property photo"}
            width={cover.width}
            height={cover.height}
            className="aspect-[4/3] w-full rounded-md border border-line object-cover"
          />
          {gallery.length > 0 ? (
            <ul className="grid grid-cols-2 gap-2">
              {gallery.map(({ photo, index }) => (
                <li key={photo.id}>
                  {photoHref ? (
                    <Link href={photoHref(index)} aria-label={`Show photo ${index + 1} of ${listing.photos.length}`}>
                      {/* eslint-disable-next-line @next/next/no-img-element -- our own image service */}
                      <img
                        src={photoUrl(photo.storageKey, "thumb")}
                        alt=""
                        width={photo.width}
                        height={photo.height}
                        className="aspect-[4/3] w-full rounded-sm border border-line object-cover hover:border-brand"
                        loading="lazy"
                      />
                    </Link>
                  ) : (
                    /* eslint-disable-next-line @next/next/no-img-element -- our own image service */
                    <img
                      src={photoUrl(photo.storageKey, "thumb")}
                      alt=""
                      width={photo.width}
                      height={photo.height}
                      className="aspect-[4/3] w-full rounded-sm border border-line object-cover"
                      loading="lazy"
                    />
                  )}
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : (
        <div className="aspect-[4/3] w-full rounded-md border border-dashed border-line bg-line-soft" aria-hidden />
      )}

      <div className="flex flex-wrap items-baseline gap-x-6 gap-y-1">
        <p className="text-xl font-semibold">{price ?? "Price on request"}</p>
        {listing.photos.length > 1 ? (
          <p className="text-sm text-ink-soft">{listing.photos.length} photos</p>
        ) : null}
      </div>

      {visibleFacts.length > 0 ? (
        <section>
          <h2 className="mb-2 text-lg">Key facts</h2>
          <dl className="grid grid-cols-1 gap-x-6 gap-y-2 border-t border-line pt-3 sm:grid-cols-2">
            {visibleFacts.map((fact) => (
              <div key={fact.label} className="flex justify-between gap-4 border-b border-line-soft py-1 text-sm">
                <dt className="text-ink-soft">{fact.label}</dt>
                <dd className="text-right text-ink">{fact.value}</dd>
              </div>
            ))}
          </dl>
        </section>
      ) : null}

      {listing.description ? (
        <section>
          <h2 className="mb-2 text-lg">About this property</h2>
          <p className="whitespace-pre-line text-[15px] text-ink">{listing.description}</p>
        </section>
      ) : null}

      {listing.amenities.length > 0 ? (
        <section>
          <h2 className="mb-2 text-lg">Amenities</h2>
          <ul className="flex flex-wrap gap-2">
            {listing.amenities.map(({ amenity }) => (
              <li key={amenity.id}>
                <Badge>{amenity.name}</Badge>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section className="rounded-md border border-line bg-surface p-4 text-sm">
        <h2 className="mb-2 text-base">Posted by</h2>
        <p className="font-medium">{listing.owner?.name ?? "Owner"}</p>
        {listing.owner?.agencyName ? <p className="text-ink-soft">{listing.owner.agencyName}</p> : null}
        <p className="mt-1 text-ink-soft">
          {listing.publishedAt ? `Posted ${formatDate(listing.publishedAt)}` : `Created ${formatDate(listing.createdAt)}`}
        </p>
      </section>
    </article>
  );
}
