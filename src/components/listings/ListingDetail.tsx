import type { Amenity, City, Listing, ListingPhoto, Locality, PropertyType, VerificationLevel } from "@prisma/client";
import { site } from "@/config/site";
import { formatDate, formatRupees, pricePerSqft } from "@/lib/format";
import { isFeaturedActive } from "@/lib/featured";
import { parseVideoEmbed } from "@/lib/video";
import {
  NEARBY_CATEGORY_LABEL,
  NEARBY_CATEGORY_ORDER,
  formatNearbyDistance,
  type NearbyPlace,
} from "@/lib/nearby";
import { Badge, Icon, type IconName, PageHeader } from "@/components/ui";
import { activePhysicalVerification } from "@/server/listings/verification";
import {
  areaTypeLabel,
  areaUnitLabel,
  bhkLabel,
  facingLabel,
  flooringLabel,
  furnishingLabel,
  overlookingLabel,
  ownershipLabel,
  parkingLabel,
  possessionLabel,
  preferredTenantLabel,
  pricePeriodLabel,
  saleTypeLabel,
  transactionLabel,
  waterSourceLabel,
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
  nearby = [],
}: {
  listing: ListingDetailData;
  photoIndex?: number;
  /** Shows the saved-heart button. The public page turns this on. */
  favourite?: boolean;
  isFavorited?: boolean;
  /** Shows the share button when a public link exists. */
  shareUrl?: string | null;
  /** Cached OpenStreetMap nearby places for the locality (Phase 4.4). */
  nearby?: NearbyPlace[];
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
        ? `${possessionLabel[listing.possessionStatus]}${
            listing.possessionYear ? ` · ${listing.possessionYear}` : ""
          }`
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

  const yesNo = (value: boolean | null | undefined): string | null =>
    value === null || value === undefined ? null : value ? "Yes" : "No";

  const extraRows: { label: string; value: string | null }[] = [
    { label: "Balconies", value: listing.balconies === null ? null : String(listing.balconies) },
    {
      label: "Property age",
      value: listing.ageYears === null ? null : listing.ageYears === 0 ? "New" : `${listing.ageYears} years`,
    },
    { label: "Society", value: listing.society || null },
    { label: "RERA number (as supplied)", value: listing.reraNumber || null },
    { label: "Ownership", value: listing.ownership ? ownershipLabel[listing.ownership] : null },
    {
      label: "Sale type",
      value: listing.transactionType === "BUY" && listing.saleType ? saleTypeLabel[listing.saleType] : null,
    },
    { label: "Parking", value: listing.parking ? parkingLabel[listing.parking] : null },
    { label: "Water source", value: listing.waterSource ? waterSourceLabel[listing.waterSource] : null },
    { label: "Flooring", value: listing.flooring ? flooringLabel[listing.flooring] : null },
    {
      label: "Overlooking",
      value:
        listing.overlooking && listing.overlooking.length > 0
          ? listing.overlooking.map((item) => overlookingLabel[item]).join(", ")
          : null,
    },
    { label: "Gated society", value: yesNo(listing.gatedSociety) },
  ];
  if (listing.transactionType === "RENT") {
    extraRows.push(
      {
        label: "Preferred tenant",
        value: listing.preferredTenant ? preferredTenantLabel[listing.preferredTenant] : null,
      },
      { label: "Pets allowed", value: yesNo(listing.petsAllowed) },
      { label: "Non-veg food allowed", value: yesNo(listing.nonVegAllowed) },
      {
        label: "Lock-in period",
        value:
          listing.lockInMonths === null
            ? null
            : listing.lockInMonths === 0
              ? "No lock-in"
              : `${listing.lockInMonths} ${listing.lockInMonths === 1 ? "month" : "months"}`,
      },
      {
        label: "Brokerage",
        value:
          listing.brokerage === null
            ? null
            : listing.brokerage === 0
              ? "No brokerage"
              : formatRupees(listing.brokerage),
      },
    );
  }
  const extras = extraRows.filter((item): item is { label: string; value: string } => Boolean(item.value));

  const physical = activePhysicalVerification(listing.verifications, undefined, listing.status);

  const galleryPhotos = listing.photos.filter((photo) => (photo.kind ?? "PHOTO") === "PHOTO");
  const photos: GalleryPhoto[] = galleryPhotos.map((photo) => ({
    id: photo.id,
    src: photoUrl(photo.storageKey, "full"),
    thumb: photoUrl(photo.storageKey, "thumb"),
    width: photo.width,
    height: photo.height,
  }));
  const floorPlans = listing.photos.filter((photo) => photo.kind === "FLOOR_PLAN" && photo.storageKey);
  const videoEmbeds = listing.photos
    .filter((photo) => photo.kind === "VIDEO")
    .map((photo) => parseVideoEmbed(photo.externalUrl))
    .filter((video): video is NonNullable<typeof video> => video !== null);
  const nearbyShown = nearby.slice(0, 12);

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

      {videoEmbeds.length > 0 ? (
        <section>
          <h2 className="mb-3 text-lg">Video tour</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {videoEmbeds.map((video, index) => (
              <div
                key={`${video.provider}-${video.id}`}
                className="overflow-hidden rounded-[var(--radius-md)] border border-line bg-ink-deep"
              >
                <iframe
                  src={video.embedUrl}
                  title={`${title} video ${index + 1}`}
                  loading="lazy"
                  allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                  referrerPolicy="strict-origin-when-cross-origin"
                  className="aspect-video w-full"
                />
              </div>
            ))}
          </div>
          <p className="mt-2 text-[12px] text-ink-faint">
            Videos open from YouTube or Vimeo. Leloghar does not host or edit them.
          </p>
        </section>
      ) : null}

      {floorPlans.length > 0 ? (
        <section>
          <h2 className="mb-3 text-lg">Floor plans</h2>
          <ul className="grid gap-3 sm:grid-cols-2">
            {floorPlans.map((plan, index) => (
              <li key={plan.id} className="overflow-hidden rounded-[var(--radius-md)] border border-line bg-surface">
                <img
                  src={photoUrl(plan.storageKey, "full")}
                  alt={`${title} floor plan ${index + 1}`}
                  width={plan.width}
                  height={plan.height}
                  loading="lazy"
                  className="h-auto w-full"
                />
              </li>
            ))}
          </ul>
        </section>
      ) : null}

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

      {nearbyShown.length > 0 ? (
        <section>
          <h2 className="mb-3 text-lg">Nearby places</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {NEARBY_CATEGORY_ORDER.map((category) => {
              const group = nearbyShown.filter((place) => place.category === category);
              if (group.length === 0) return null;
              return (
                <div key={category} className="rounded-[var(--radius-sm)] border border-line bg-surface p-3">
                  <h3 className="text-sm font-medium text-ink">{NEARBY_CATEGORY_LABEL[category]}</h3>
                  <ul className="mt-2 flex flex-col gap-1.5">
                    {group.map((place) => {
                      const distance = formatNearbyDistance(place.distanceMeters);
                      return (
                        <li key={`${place.category}-${place.name}`} className="flex justify-between gap-3 text-sm">
                          <span className="min-w-0 truncate text-ink-soft">{place.name}</span>
                          {distance ? <span className="num shrink-0 text-[12px] text-ink-faint">{distance}</span> : null}
                        </li>
                      );
                    })}
                  </ul>
                </div>
              );
            })}
          </div>
          <p className="mt-2 text-[12px] text-ink-faint">
            From OpenStreetMap contributors. Distances are straight-line from the locality centre, not travel
            distance. Check the route before you visit.
          </p>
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
