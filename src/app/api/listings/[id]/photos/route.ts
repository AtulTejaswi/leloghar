import { NextResponse } from "next/server";
import { requireUserOrNull } from "@/server/auth/require";
import { db } from "@/server/db";
import { getOwnedListing } from "@/server/listings/queries";
import {
  MAX_PHOTOS_PER_LISTING,
  MAX_FLOOR_PLANS_PER_LISTING,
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
  let body: { key?: string; contentType?: string; kind?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Bad request." }, { status: 400 });
  }

  if (typeof body.kind !== "undefined" && body.kind !== "PHOTO" && body.kind !== "FLOOR_PLAN") {
    return NextResponse.json({ error: "Unknown media kind." }, { status: 400 });
  }
  const kind = body.kind === "FLOOR_PLAN" ? "FLOOR_PLAN" : "PHOTO";
  const sameKind = listing.photos.filter((p) => p.kind === kind);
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

    const nextOrder = sameKind.length === 0 ? 0 : Math.max(...sameKind.map((p) => p.sortOrder)) + 1;

    const photo = await db.listingPhoto.create({
      data: {
        listingId: listing.id,
        kind,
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
