import type { Amenity, City, Listing, ListingPhoto, Locality, PropertyType, VerificationLevel } from "@prisma/client";
import { site } from "@/config/site";
import { formatDate, formatRupees, pricePerSqft } from "@/lib/format";
import { isFeaturedActive } from "@/lib/featured";
import { Badge, Icon, type IconName, PageHeader } from "@/components/ui";
import { activePhysicalVerification } from "@/server/listings/verification";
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
import { ExpandableText } from "./ExpandableText";
import { FavoriteButton } from "./FavoriteButton";
import { Gallery, type GalleryPhoto } from "./Gallery";
import { PhotoPlaceholder } from "./PhotoPlaceholder";
import { ShareButton } from "./ShareButton";

export type ListingDetailData = Listing & {
  photos: ListingPhoto[];
  amenities: { amenity: Amenity }[];
  locality: Locality | null;
  city: City | null;
  propertyType: PropertyType | null;
  owner: { name: string; role: string; agencyName: string | null; reraNumber?: string | null } | null;
  verifications?: { level: VerificationLevel; verifiedAt: Date; expiresAt: Date | null }[];
};

/**
 * The one view used by the owner's preview and the public page.
 * Empty values are hidden, never shown as 0 or "No" (SRCH-08).
 */
export function ListingDetail({
  listing,
  photoIndex = 0,
  favourite = false,
  isFavorited = false,
  shareUrl = null,
}: {
  listing: ListingDetailData;
  photoIndex?: number;
  /** Shows the saved-heart button. The public page turns this on. */
  favourite?: boolean;
  isFavorited?: boolean;
  /** Shows the share button when a public link exists. */
  shareUrl?: string | null;
}) {
  const price = listing.price
    ? `${formatRupees(listing.price)}${listing.pricePeriod ? ` ${pricePeriodLabel[listing.pricePeriod]}` : ""}`
    : null;
  const perSqft = listing.price !== null && !listing.pricePeriod
    ? pricePerSqft(listing.price, listing.areaValue, listing.areaUnit)
    : null;

  const areaText =
    listing.areaValue && listing.areaType && listing.areaUnit
      ? `${listing.areaValue.toLocaleString("en-IN")} ${areaUnitLabel[listing.areaUnit]} ${areaTypeLabel[
          listing.areaType
        ].toLowerCase()}`
      : null;

  const factList: { icon: IconName; label: string | null; hint: string }[] = [
    { icon: "bed", label: bhkLabel(listing.bedrooms), hint: "Bedrooms" },
    { icon: "bath", label: listing.bathrooms === null ? null : `${listing.bathrooms}`, hint: "Bathrooms" },
    { icon: "maximize", label: areaText, hint: "Area" },
    { icon: "building", label: listing.propertyType?.name ?? null, hint: "Property type" },
    {
      icon: "layers",
      label:
        listing.floor === null && listing.totalFloors === null
          ? null
          : `Floor ${listing.floor ?? "—"}${listing.totalFloors ? ` of ${listing.totalFloors}` : ""}`,
      hint: "Floor",
    },
    { icon: "sofa", label: listing.furnishing ? furnishingLabel[listing.furnishing] : null, hint: "Furnishing" },
    { icon: "compass", label: listing.facing ? `${facingLabel[listing.facing]} facing` : null, hint: "Facing" },
    {
      icon: "calendar",
      label: listing.possessionStatus
        ? possessionLabel[listing.possessionStatus]
        : listing.availableFrom
          ? `From ${formatDate(listing.availableFrom)}`
          : listing.transactionType === "RENT"
            ? "Available now"
            : null,
      hint: "Availability",
    },
  ];
  const facts = factList.filter((fact) => fact.label);

  // Price details: price, deposit, maintenance and negotiable. Rent shows the monthly total.
  const renting = listing.transactionType === "RENT";
  const priceRows: { label: string; value: string }[] = [];
  if (price) priceRows.push({ label: renting ? "Rent" : "Price", value: price });
  if (listing.deposit !== null) priceRows.push({ label: "Deposit", value: formatRupees(listing.deposit) });
  if (listing.maintenance !== null) {
    priceRows.push({
      label: "Maintenance",
      value: listing.maintenanceIncluded ? "Included in rent" : `${formatRupees(listing.maintenance)} per month`,
    });
  }
  if (renting && listing.price !== null && listing.maintenance && !listing.maintenanceIncluded) {
    priceRows.push({ label: "Total monthly cost", value: `${formatRupees(listing.price + listing.maintenance)} per month` });
  }
  if (listing.negotiable) priceRows.push({ label: "Negotiable", value: "Yes" });

  const extras = [
    { label: "Balconies", value: listing.balconies === null ? null : String(listing.balconies) },
    {
      label: "Property age",
      value: listing.ageYears === null ? null : listing.ageYears === 0 ? "New" : `${listing.ageYears} years`,
    },
    { label: "Society", value: listing.society || null },
    { label: "RERA number (as supplied)", value: listing.reraNumber || null },
  ].filter((item) => item.value);

  const physical = activePhysicalVerification(listing.verifications, undefined, listing.status);

  const photos: GalleryPhoto[] = listing.photos.map((photo) => ({
    id: photo.id,
    src: photoUrl(photo.storageKey, "full"),
    thumb: photoUrl(photo.storageKey, "thumb"),
    width: photo.width,
    height: photo.height,
  }));

  const posterLabel = listing.owner?.role === "AGENT" ? "Agent" : "Owner";
  const location = [listing.locality?.name, listing.city?.name].filter(Boolean).join(", ");
  const title = listing.title || "Untitled listing";

  return (
    <article className="flex flex-col gap-6">
      <PageHeader
        bordered={false}
        eyebrow={
          <div className="flex flex-wrap items-center gap-2">
            {isFeaturedActive(listing) ? <Badge preset="sponsored" /> : null}
            {physical ? <Badge tone="success">Physically verified</Badge> : null}
            <Badge tone="brand">{listing.transactionType ? transactionLabel[listing.transactionType] : "Listing"}</Badge>
            <Badge preset={posterLabel === "Agent" ? "agent" : "owner"} />
            {listing.propertyType ? <Badge tone="neutral">{listing.propertyType.name}</Badge> : null}
          </div>
        }
        title={title}
        description={[location, listing.society].filter(Boolean).join(" · ") || "Location not given"}
        actions={
          shareUrl || favourite ? (
            <>
              {shareUrl ? <ShareButton url={shareUrl} /> : null}
              {favourite ? <FavoriteButton listingId={listing.id} isFavorited={isFavorited} /> : null}
            </>
          ) : undefined
        }
      />

      <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
        <p className="num font-display text-4xl leading-tight text-accent-dark">{price ?? "Price on request"}</p>
        {perSqft ? <p className="num text-[13px] text-ink-faint">{perSqft}</p> : null}
        {listing.publishedAt ? (
          <p className="text-[13px] text-ink-faint">Posted {formatDate(listing.publishedAt)}</p>
        ) : null}
      </div>

      {physical || (listing.status === "PUBLISHED" && listing.availabilityConfirmedAt) ? (
        <div className="flex flex-col gap-1 text-[13px] text-ink-soft">
          {physical ? (
            <p>
              Physically verified on {formatDate(physical.verifiedAt)}
              {physical.expiresAt ? ` · visit check valid until ${formatDate(physical.expiresAt)}` : ""}.
            </p>
          ) : null}
          {listing.status === "PUBLISHED" && listing.availabilityConfirmedAt ? (
            <p>Confirmed available {formatDate(listing.availabilityConfirmedAt)} by the owner.</p>
          ) : null}
        </div>
      ) : null}

      {photos.length > 0 ? (
        <Gallery photos={photos} title={title} initialIndex={photoIndex} />
      ) : (
        <PhotoPlaceholder className="aspect-[4/3] max-h-[420px] w-full rounded-[var(--radius-lg)] border border-line" />
      )}

      {facts.length > 0 ? (
        <section>
          <h2 className="mb-3 text-lg">Key facts</h2>
          <dl className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
            {facts.map((fact) => (
              <div key={fact.hint} className="rounded-[var(--radius-sm)] border border-line bg-surface px-3 py-2.5">
                <dt className="flex items-center gap-1.5 text-[12px] text-ink-soft">
                  <Icon name={fact.icon} size={16} />
                  {fact.hint}
                </dt>
                <dd className="mt-1 text-sm font-medium text-ink">{fact.label}</dd>
              </div>
            ))}
          </dl>
        </section>
      ) : null}

      {priceRows.length > 0 ? (
        <section>
          <h2 className="mb-2 text-lg">Price details</h2>
          <dl className="grid gap-x-6 border-t border-line sm:grid-cols-2">
            {priceRows.map((row) => (
              <div key={row.label} className="flex justify-between gap-4 border-b border-line-soft py-2 text-sm">
                <dt className="text-ink-soft">{row.label}</dt>
                <dd className="num text-right font-medium text-ink">{row.value}</dd>
              </div>
            ))}
          </dl>
        </section>
      ) : null}

      {listing.description ? (
        <section>
          <h2 className="mb-2 text-lg">About this property</h2>
          <ExpandableText
            text={listing.description}
            className="max-w-[65ch] whitespace-pre-line text-[15px] leading-relaxed text-ink"
          />
        </section>
      ) : null}

      {listing.amenities.length > 0 ? (
        <section>
          <h2 className="mb-2 text-lg">Amenities</h2>
          <ul className="grid gap-x-6 gap-y-2 sm:grid-cols-2">
            {listing.amenities.map(({ amenity }) => (
              <li key={amenity.id} className="flex items-center gap-2 text-sm text-ink">
                <Icon name="check" size={16} className="text-brand" />
                {amenity.name}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section>
        <h2 className="mb-2 text-lg">Location</h2>
        <p className="flex items-start gap-2 text-sm text-ink">
          <Icon name="map-pin" size={16} className="mt-0.5 text-clay" />
          <span>{location || site.city}</span>
        </p>
        <p className="mt-1 text-[13px] text-ink-soft">
          We show the locality only, never the exact address. Ask the owner for the address.
        </p>
      </section>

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
          {listing.reraNumber ? (
            <p className="mt-2 text-[12px] leading-relaxed text-ink-faint">
              RERA number shown as supplied by the poster. Leloghar does not verify RERA registration.
            </p>
          ) : null}
        </section>
      ) : null}
    </article>
  );
}
