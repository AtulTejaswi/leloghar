"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/server/auth/require";
import { db } from "@/server/db";
import { getOwnedListing } from "@/server/listings/queries";
import { deleteObject } from "@/server/storage/s3";
import { logError } from "@/lib/monitoring";
import { parseVideoEmbed } from "@/lib/video";

export type VideoFormState = {
  ok?: boolean;
  error?: string;
  fieldErrors?: Record<string, string>;
};

const EDITABLE = ["DRAFT", "NEEDS_CHANGES", "PUBLISHED", "PAUSED"];
const MAX_VIDEOS_PER_LISTING = 3;

/**
 * Adds an allowlisted YouTube or Vimeo embed URL to a listing (Phase 4.2).
 * Videos are links only: nothing is downloaded or mirrored.
 */
export async function addListingVideoAction(
  _prev: VideoFormState,
  formData: FormData,
): Promise<VideoFormState> {
  const user = await requireUser();
  const listingId = formData.get("listingId");
  const rawUrl = formData.get("videoUrl");
  if (typeof listingId !== "string" || listingId.length === 0) return { error: "Missing listing." };
  if (typeof rawUrl !== "string") return { fieldErrors: { videoUrl: "Paste a video link." } };

  const listing = await getOwnedListing(listingId, user.id);
  if (!listing) return { error: "Not found." };
  if (!EDITABLE.includes(listing.status)) {
    return { error: "This listing cannot be edited in its current state." };
  }

  const parsed = parseVideoEmbed(rawUrl);
  if (!parsed) {
    return {
      fieldErrors: {
        videoUrl: "Paste a public YouTube or Vimeo video link. Other sites are not accepted.",
      },
    };
  }

  const videos = listing.photos.filter((photo) => photo.kind === "VIDEO");
  if (videos.length >= MAX_VIDEOS_PER_LISTING) {
    return { error: `A listing can have up to ${MAX_VIDEOS_PER_LISTING} videos.` };
  }

  const nextOrder = videos.length === 0 ? 0 : Math.max(...videos.map((video) => video.sortOrder)) + 1;
  await db.listingPhoto.create({
    data: {
      listingId: listing.id,
      kind: "VIDEO",
      storageKey: "",
      externalUrl: parsed.embedUrl,
      width: 1280,
      height: 720,
      sizeBytes: 0,
      sortOrder: nextOrder,
    },
  });

  revalidatePath(`/dashboard/listings/${listing.id}/edit`);
  revalidatePath(`/dashboard/listings/${listing.id}/preview`);
  return { ok: true };
}

/** Removes one video or floor plan and its stored image sizes (if any). */
export async function deleteListingMediaAction(formData: FormData): Promise<void> {
  const user = await requireUser();
  const listingId = formData.get("listingId");
  const mediaId = formData.get("mediaId");
  if (typeof listingId !== "string" || typeof mediaId !== "string") return;

  const listing = await getOwnedListing(listingId, user.id);
  if (!listing || !EDITABLE.includes(listing.status)) return;

  const media = listing.photos.find((photo) => photo.id === mediaId);
  if (!media || (media.kind !== "VIDEO" && media.kind !== "FLOOR_PLAN")) return;

  if (media.kind === "FLOOR_PLAN" && media.storageKey) {
    for (const size of ["full", "card", "thumb"]) {
      try {
        await deleteObject(`${media.storageKey}-${size}.webp`);
      } catch (error) {
        await logError(error, "delete floor plan object", { listingId: listing.id, mediaId });
      }
    }
  }

  await db.listingPhoto.delete({ where: { id: media.id } });

  const rest = await db.listingPhoto.findMany({
    where: { listingId: listing.id, kind: media.kind },
    orderBy: { sortOrder: "asc" },
    select: { id: true },
  });
  await db.$transaction(
    rest.map((row, index) =>
      db.listingPhoto.update({ where: { id: row.id }, data: { sortOrder: index } }),
    ),
  );

  revalidatePath(`/dashboard/listings/${listing.id}/edit`);
  revalidatePath(`/dashboard/listings/${listing.id}/preview`);
}
