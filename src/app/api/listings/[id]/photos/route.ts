import { NextResponse } from "next/server";
import { requireUserOrNull } from "@/server/auth/require";
import { db } from "@/server/db";
import { getOwnedListing } from "@/server/listings/queries";
import {
  MAX_PHOTOS_PER_LISTING,
  PhotoRejected,
  photoUrl,
  processPhoto,
} from "@/server/storage/images";
import { deleteObject, getObject } from "@/server/storage/s3";
import { logError } from "@/lib/monitoring";

/**
 * Finishes an upload: reads the file we just received, checks it by content,
 * re-encodes it into three sizes, and records the photo row.
 */
export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await requireUserOrNull();
  if (!user) return NextResponse.json({ error: "Log in first." }, { status: 401 });

  const { id } = await context.params;
  const listing = await getOwnedListing(id, user.id);
  if (!listing) return NextResponse.json({ error: "Not found." }, { status: 404 });
  if (!["DRAFT", "NEEDS_CHANGES", "PUBLISHED", "PAUSED"].includes(listing.status)) {
    return NextResponse.json({ error: "This listing cannot take photos right now." }, { status: 409 });
  }
  if (listing.photos.length >= MAX_PHOTOS_PER_LISTING) {
    return NextResponse.json({ error: `A listing can have ${MAX_PHOTOS_PER_LISTING} photos.` }, { status: 409 });
  }

  let body: { key?: string; contentType?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Bad request." }, { status: 400 });
  }

  const key = body.key ?? "";
  // A caller may only finish an upload that belongs to this listing.
  if (!key.startsWith(`listings/${listing.id}/tmp-`)) {
    return NextResponse.json({ error: "Unknown upload." }, { status: 400 });
  }

  let buffer: Buffer;
  try {
    const object = await getObject(key);
    if (!object.Body) return NextResponse.json({ error: "Upload not found." }, { status: 404 });
    buffer = Buffer.from(await object.Body.transformToByteArray());
  } catch {
    return NextResponse.json({ error: "Upload not found." }, { status: 404 });
  }

  try {
    const photoId = crypto.randomUUID();
    const processed = await processPhoto({
      buffer,
      listingId: listing.id,
      photoId,
      declaredType: body.contentType ?? null,
    });

    const nextOrder = listing.photos.length === 0 ? 0 : Math.max(...listing.photos.map((p) => p.sortOrder)) + 1;

    const photo = await db.listingPhoto.create({
      data: {
        listingId: listing.id,
        storageKey: processed.baseKey,
        width: processed.width,
        height: processed.height,
        sizeBytes: processed.sizeBytes,
        perceptualHash: processed.perceptualHash,
        sortOrder: nextOrder,
      },
    });

    await deleteObject(key);

    return NextResponse.json({
      photo: {
        id: photo.id,
        url: photoUrl(photo.storageKey, "card"),
        thumbUrl: photoUrl(photo.storageKey, "thumb"),
        sortOrder: photo.sortOrder,
      },
    });
  } catch (error) {
    if (error instanceof PhotoRejected) {
      return NextResponse.json({ error: error.message }, { status: 422 });
    }
    await logError(error, "process listing photo", { listingId: listing.id });
    return NextResponse.json({ error: "Could not save that photo." }, { status: 500 });
  }
}
