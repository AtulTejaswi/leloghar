import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { requireUserOrNull } from "@/server/auth/require";
import { getOwnedListing } from "@/server/listings/queries";
import {
  MAX_FLOOR_PLANS_PER_LISTING,
  MAX_PHOTOS_PER_LISTING,
  MAX_PHOTO_BYTES,
  ACCEPTED_MIME,
} from "@/server/storage/images";
import { presignUpload } from "@/server/storage/s3";

/**
 * Gives the browser a short-lived upload link for one photo.
 * The file goes straight to the bucket, so no 8 MB body passes through Next.js.
 */
export async function POST(request: Request) {
  const user = await requireUserOrNull();
  if (!user) return NextResponse.json({ error: "Log in first." }, { status: 401 });

  let body: { listingId?: string; contentType?: string; size?: number; kind?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Bad request." }, { status: 400 });
  }

  const { listingId, contentType, size } = body;
  if (!listingId || !contentType) {
    return NextResponse.json({ error: "Missing listing or file type." }, { status: 400 });
  }
  if (typeof body.kind !== "undefined" && body.kind !== "PHOTO" && body.kind !== "FLOOR_PLAN") {
    return NextResponse.json({ error: "Unknown media kind." }, { status: 400 });
  }
  const kind = body.kind === "FLOOR_PLAN" ? "FLOOR_PLAN" : "PHOTO";
  if (!ACCEPTED_MIME.includes(contentType as (typeof ACCEPTED_MIME)[number])) {
    return NextResponse.json({ error: "Only JPEG, PNG and WebP photos are accepted." }, { status: 415 });
  }
  if (typeof size === "number" && size > MAX_PHOTO_BYTES) {
    return NextResponse.json({ error: "Each photo must be 8 MB or smaller." }, { status: 413 });
  }

  // Ownership check before any link is handed out.
  const listing = await getOwnedListing(listingId, user.id);
  if (!listing) return NextResponse.json({ error: "Not found." }, { status: 404 });
  if (!["DRAFT", "NEEDS_CHANGES", "PUBLISHED", "PAUSED"].includes(listing.status)) {
    return NextResponse.json({ error: "This listing cannot take photos right now." }, { status: 409 });
  }
  const sameKind = listing.photos.filter((photo) => photo.kind === kind);
  const maxCount = kind === "FLOOR_PLAN" ? MAX_FLOOR_PLANS_PER_LISTING : MAX_PHOTOS_PER_LISTING;
  if (sameKind.length >= maxCount) {
    return NextResponse.json(
      { error: `A listing can have ${maxCount} ${kind === "FLOOR_PLAN" ? "floor plans" : "photos"}.` },
      { status: 409 },
    );
  }
  if (listing.photos.length >= MAX_PHOTOS_PER_LISTING + MAX_FLOOR_PLANS_PER_LISTING + 3) {
    return NextResponse.json({ error: "This listing has no room for more media." }, { status: 409 });
  }

  const key = `listings/${listing.id}/tmp-${randomUUID()}`;
  const uploadUrl = await presignUpload(key, contentType);

  return NextResponse.json({ key, uploadUrl, expiresInSeconds: 300 });
}
