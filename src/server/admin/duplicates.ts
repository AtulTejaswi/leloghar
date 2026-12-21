import type { ListingStatus } from "@prisma/client";
import { db } from "@/server/db";
import { SIMILAR_PHOTO_DISTANCE, hammingDistance } from "@/server/storage/phash";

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

export type DuplicatePhotoMatch = {
  listingId: string;
  title: string;
  status: ListingStatus;
  photoId: string;
  listingPhotoId: string;
  distance: number;
};

/**
 * Perceptual-hash hint across listings. Exact copies are distance 0; small
 * re-encodes or crops stay within SIMILAR_PHOTO_DISTANCE bits. Hint only:
 * agents sometimes reuse a project's stock images with permission.
 */
export async function findDuplicatePhotoMatches(
  listing: {
    id: string;
    photos: { id: string; perceptualHash?: string | null }[];
  },
  maxDistance = SIMILAR_PHOTO_DISTANCE,
): Promise<DuplicatePhotoMatch[]> {
  const hashes = listing.photos
    .map((photo) => ({ id: photo.id, hash: photo.perceptualHash ?? null }))
    .filter((photo): photo is { id: string; hash: string } => Boolean(photo.hash));
  if (hashes.length === 0) return [];

  const candidates = await db.listingPhoto.findMany({
    where: {
      listingId: { not: listing.id },
      perceptualHash: { not: null },
      listing: { status: { notIn: ["DRAFT", "REJECTED", "CLOSED"] } },
    },
    orderBy: { createdAt: "desc" },
    take: 2000,
    select: {
      id: true,
      listingId: true,
      perceptualHash: true,
      listing: { select: { id: true, title: true, status: true } },
    },
  });

  const best = new Map<string, DuplicatePhotoMatch>();
  for (const candidate of candidates) {
    if (!candidate.perceptualHash) continue;
    for (const own of hashes) {
      const distance = hammingDistance(own.hash, candidate.perceptualHash);
      if (distance === null || distance > maxDistance) continue;
      const previous = best.get(candidate.listingId);
      if (!previous || distance < previous.distance) {
        best.set(candidate.listingId, {
          listingId: candidate.listing.id,
          title: candidate.listing.title,
          status: candidate.listing.status,
          photoId: own.id,
          listingPhotoId: candidate.id,
          distance,
        });
      }
    }
  }

  return [...best.values()].sort((a, b) => a.distance - b.distance).slice(0, 5);
}
