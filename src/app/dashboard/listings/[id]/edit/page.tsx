import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireUser } from "@/server/auth/require";
import { db } from "@/server/db";
import { getOwnedListing } from "@/server/listings/queries";
import { publishProblems } from "@/server/listings/schema";
import { site } from "@/config/site";
import { ListingForm, type ListingFormListing } from "@/components/listings/ListingForm";
import { PageHeader } from "@/components/ui";
import { photoUrl } from "@/server/storage/images";

export const metadata: Metadata = { title: "Edit listing" };

function text(value: number | string | boolean | null | undefined): string {
  if (value === null || value === undefined) return "";
  return String(value);
}

export default async function EditListingPage({ params }: PageProps<"/dashboard/listings/[id]/edit">) {
  const user = await requireUser();
  const { id } = await params;

  // Ownership is part of the query. Another user's id returns 404, never the listing.
  const listing = await getOwnedListing(id, user.id);
  if (!listing) notFound();

  const city = await db.city.findUnique({ where: { name: site.city }, select: { id: true, name: true } });
  const localities = city
    ? await db.locality.findMany({
        where: { cityId: city.id },
        orderBy: { name: "asc" },
        select: { id: true, name: true },
      })
    : [];
  const propertyTypes = await db.propertyType.findMany({
    where: { residential: true },
    orderBy: { sortOrder: "asc" },
    select: { id: true, name: true },
  });
  const amenities = await db.amenity.findMany({
    orderBy: [{ category: "asc" }, { sortOrder: "asc" }],
    select: { id: true, name: true, category: true },
  });

  const formListing: ListingFormListing = {
    id: listing.id,
    status: listing.status,
    transactionType: listing.transactionType,
    propertyTypeId: listing.propertyTypeId,
    localityId: listing.localityId,
    society: text(listing.society),
    title: listing.title,
    description: listing.description,
    reraNumber: text(listing.reraNumber),
    price: text(listing.price),
    pricePeriod: text(listing.pricePeriod),
    deposit: text(listing.deposit),
    maintenance: text(listing.maintenance),
    maintenanceIncluded: listing.maintenanceIncluded,
    negotiable: listing.negotiable,
    areaValue: text(listing.areaValue),
    areaType: text(listing.areaType),
    areaUnit: text(listing.areaUnit),
    bedrooms: text(listing.bedrooms),
    bathrooms: text(listing.bathrooms),
    balconies: text(listing.balconies),
    floor: text(listing.floor),
    totalFloors: text(listing.totalFloors),
    furnishing: text(listing.furnishing),
    possessionStatus: text(listing.possessionStatus),
    availableFrom: listing.availableFrom ? listing.availableFrom.toISOString().slice(0, 10) : "",
    ageYears: text(listing.ageYears),
    facing: text(listing.facing),
    amenityIds: listing.amenities.map((row) => row.amenityId),
    photos: listing.photos.map((photo) => ({
      id: photo.id,
      url: photoUrl(photo.storageKey, "card"),
      thumbUrl: photoUrl(photo.storageKey, "thumb"),
    })),
  };

  const problems = publishProblems({
    transactionType: listing.transactionType,
    propertyTypeId: listing.propertyTypeId,
    cityId: listing.cityId,
    localityId: listing.localityId,
    title: listing.title,
    description: listing.description,
    price: listing.price,
    pricePeriod: listing.pricePeriod,
    areaValue: listing.areaValue,
    areaType: listing.areaType,
    areaUnit: listing.areaUnit,
    photoCount: listing.photos.length,
    isPlot: listing.propertyType?.slug === "plot",
    status: listing.status,
  });

  return (
    <div className="flex w-full flex-col gap-4">
      <PageHeader
        eyebrow="Owner area"
        title={listing.title || "New listing"}
        description={`${listing.locality?.name ?? site.city} · ${listing.propertyType?.name ?? "Type not chosen"}`}
      />

      <ListingForm
        listing={formListing}
        propertyTypes={propertyTypes}
        localities={localities}
        cityName={city?.name ?? site.city}
        amenities={amenities}
        initialProblems={problems}
      />
    </div>
  );
}
