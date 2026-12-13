import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { requireUserOrNull } from "@/server/auth/require";
import { getOwnedListing } from "@/server/listings/queries";
import { MAX_PHOTOS_PER_LISTING, MAX_PHOTO_BYTES, ACCEPTED_MIME } from "@/server/storage/images";
import { presignUpload } from "@/server/storage/s3";

/**
 * Gives the browser a short-lived upload link for one photo.
 * The file goes straight to the bucket, so no 8 MB body passes through Next.js.
 */
export async function POST(request: Request) {
  const user = await requireUserOrNull();
  if (!user) return NextResponse.json({ error: "Log in first." }, { status: 401 });

  let body: { listingId?: string; contentType?: string; size?: number };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Bad request." }, { status: 400 });
  }

  const { listingId, contentType, size } = body;
  if (!listingId || !contentType) {
    return NextResponse.json({ error: "Missing listing or file type." }, { status: 400 });
  }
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
  if (listing.photos.length >= MAX_PHOTOS_PER_LISTING) {
    return NextResponse.json({ error: `A listing can have ${MAX_PHOTOS_PER_LISTING} photos.` }, { status: 409 });
  }

  const key = `listings/${listing.id}/tmp-${randomUUID()}`;
  const uploadUrl = await presignUpload(key, contentType);

  return NextResponse.json({ key, uploadUrl, expiresInSeconds: 300 });
}
