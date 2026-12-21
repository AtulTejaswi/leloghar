import { NextResponse } from "next/server";
import { requireUserOrNull } from "@/server/auth/require";
import { db } from "@/server/db";
import { getOwnedListing } from "@/server/listings/queries";
import { deleteObject } from "@/server/storage/s3";

const EDITABLE = ["DRAFT", "NEEDS_CHANGES", "PUBLISHED", "PAUSED"];

async function ownedPhoto(id: string, photoId: string, userId: string) {
  const listing = await getOwnedListing(id, userId);
  if (!listing || !EDITABLE.includes(listing.status)) return null;
  const photo = listing.photos.find((candidate) => candidate.id === photoId);
  if (!photo) return null;
  return { listing, photo };
}

/** Removes one photo from the listing and from the bucket. */
export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string; photoId: string }> },
) {
  const user = await requireUserOrNull();
  if (!user) return NextResponse.json({ error: "Log in first." }, { status: 401 });

  const { id, photoId } = await context.params;
  const found = await ownedPhoto(id, photoId, user.id);
  if (!found) return NextResponse.json({ error: "Not found." }, { status: 404 });
  if (found.photo.kind !== "PHOTO") {
    return NextResponse.json({ error: "Remove videos and floor plans from the listing form." }, { status: 400 });
  }

  for (const size of ["full", "card", "thumb"]) {
    await deleteObject(`${found.photo.storageKey}-${size}.webp`);
  }
  await db.listingPhoto.delete({ where: { id: found.photo.id } });

  // Re-number what is left so order stays 0..n-1 within the photo gallery.
  const rest = await db.listingPhoto.findMany({
    where: { listingId: found.listing.id, kind: "PHOTO" },
    orderBy: { sortOrder: "asc" },
    select: { id: true },
  });
  await db.$transaction(
    rest.map((row, index) =>
      db.listingPhoto.update({ where: { id: row.id }, data: { sortOrder: index } }),
    ),
  );

  return NextResponse.json({ ok: true });
}

/** Makes a photo the cover, moves it one place left or right, or applies a full order. */
export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string; photoId: string }> },
) {
  const user = await requireUserOrNull();
  if (!user) return NextResponse.json({ error: "Log in first." }, { status: 401 });

  const { id, photoId } = await context.params;
  const found = await ownedPhoto(id, photoId, user.id);
  if (!found) return NextResponse.json({ error: "Not found." }, { status: 404 });
  if (found.photo.kind !== "PHOTO") {
    return NextResponse.json({ error: "Videos and floor plans are not part of the photo gallery." }, { status: 400 });
  }

  let body: { action?: "cover" | "left" | "right" | "reorder"; order?: string[] };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Bad request." }, { status: 400 });
  }

  const photos = await db.listingPhoto.findMany({
    where: { listingId: found.listing.id, kind: "PHOTO" },
    orderBy: { sortOrder: "asc" },
    select: { id: true },
  });
  const current = photos.map((row) => row.id);

  if (body.action === "reorder") {
    const order = body.order ?? [];
    const isPermutation =
      order.length === current.length &&
      new Set(order).size === current.length &&
      order.every((value) => current.includes(value));
    if (!isPermutation) return NextResponse.json({ error: "Unknown photo order." }, { status: 400 });

    await db.$transaction(
      order.map((value, position) =>
        db.listingPhoto.update({ where: { id: value }, data: { sortOrder: position } }),
      ),
    );
    return NextResponse.json({ ok: true, order });
  }

  const index = current.indexOf(found.photo.id);
  const order = [...current];
  order.splice(index, 1);

  if (body.action === "cover") order.unshift(found.photo.id);
  else if (body.action === "left") order.splice(Math.max(0, index - 1), 0, found.photo.id);
  else if (body.action === "right") order.splice(Math.min(order.length, index + 1), 0, found.photo.id);
  else return NextResponse.json({ error: "Unknown action." }, { status: 400 });

  await db.$transaction(
    order.map((photoIdValue, position) =>
      db.listingPhoto.update({ where: { id: photoIdValue }, data: { sortOrder: position } }),
    ),
  );

  return NextResponse.json({ ok: true, order });
}
