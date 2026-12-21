import { db } from "@/server/db";
import type { ListingStatus } from "@prisma/client";
import { publicVerificationInclude } from "./verification";

/**
 * Every read here either takes an ownerId or is clearly public.
 * Changing an id in the URL must never show another person's listing (LIST-07).
 */

export const listingInclude = {
  photos: { orderBy: { sortOrder: "asc" } },
  amenities: { include: { amenity: true } },
  propertyType: true,
  city: true,
  locality: true,
  owner: { select: { id: true, name: true, role: true, agencyName: true, reraNumber: true } },
  verifications: publicVerificationInclude,
} as const;

export function getOwnedListing(id: string, ownerId: string) {
  return db.listing.findFirst({
    where: { id, ownerId },
    include: listingInclude,
  });
}

export function listOwnerListings(ownerId: string) {
  return db.listing.findMany({
    where: { ownerId },
    orderBy: { updatedAt: "desc" },
    include: {
      photos: { where: { kind: "PHOTO" }, orderBy: { sortOrder: "asc" }, take: 1 },
      locality: true,
      propertyType: true,
      verifications: publicVerificationInclude,
      verificationRequests: {
        orderBy: { createdAt: "desc" },
        take: 1,
        select: { id: true, status: true, preferredDate: true, slot: true, createdAt: true },
      },
    },
  });
}

export async function ownerStatusCounts(ownerId: string) {
  const rows = await db.listing.groupBy({
    by: ["status"],
    where: { ownerId },
    _count: { _all: true },
  });
  const counts = {} as Record<ListingStatus, number>;
  for (const row of rows) counts[row.status] = row._count._all;
  return counts;
}

/** Public page: live listings, plus paused, closed and expired ones so they can show a status banner. */
export function getListingForPage(id: string) {
  return db.listing.findFirst({
    where: { id, status: { in: ["PUBLISHED", "PAUSED", "CLOSED", "EXPIRED"] } },
    include: listingInclude,
  });
}
