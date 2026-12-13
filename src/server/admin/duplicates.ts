import type { ListingStatus } from "@prisma/client";
import { db } from "@/server/db";

/**
 * "Possible duplicate of #123" for the review queue (LIST-09).
 * This is a hint for the moderator, never an automatic decision: two flats in the
 * same tower can honestly sit in the same price band.
 */

export type DuplicateMatch = {
  id: string;
  title: string;
  price: number | null;
  areaValue: number | null;
  status: ListingStatus;
  createdAt: Date;
  why: string;
};

/** ±10 % counts as "the same price" or "the same area". */
const BAND = 0.1;

function withinBand(a: number | null, b: number | null): boolean {
  if (a === null || b === null) return false;
  const bigger = Math.max(a, b);
  if (bigger === 0) return false;
  return Math.abs(a - b) <= bigger * BAND;
}

export async function findPossibleDuplicates(listing: {
  id: string;
  ownerId: string;
  localityId: string | null;
  price: number | null;
  areaValue: number | null;
}): Promise<DuplicateMatch[]> {
  if (!listing.localityId) return [];

  const neighbours = await db.listing.findMany({
    where: {
      id: { not: listing.id },
      ownerId: listing.ownerId,
      localityId: listing.localityId,
      status: { notIn: ["DRAFT", "REJECTED", "CLOSED"] },
    },
    select: { id: true, title: true, price: true, areaValue: true, status: true, createdAt: true },
    orderBy: { createdAt: "desc" },
    take: 20,
  });

  const matches: DuplicateMatch[] = [];
  for (const neighbour of neighbours) {
    const samePrice = withinBand(listing.price, neighbour.price);
    const sameArea = withinBand(listing.areaValue, neighbour.areaValue);
    if (!samePrice && !sameArea) continue;

    matches.push({
      ...neighbour,
      why: [samePrice ? "same price" : null, sameArea ? "same area" : null]
        .filter(Boolean)
        .join(" and "),
    });
  }

  return matches.slice(0, 3);
}
