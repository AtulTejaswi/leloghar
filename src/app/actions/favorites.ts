"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/server/db";
import { requireUserOrNull } from "@/server/auth/require";

/**
 * Save or unsave a listing (USER-01).
 * The browser sends only a listing id; the user comes from the session cookie.
 */
export async function toggleFavorite(listingId: string) {
  const user = await requireUserOrNull();
  if (!user) return { success: false, error: "Log in to save a home." };

  if (typeof listingId !== "string" || listingId.length === 0 || listingId.length > 40) {
    return { success: false, error: "Unknown listing." };
  }

  const listing = await db.listing.findFirst({
    where: { id: listingId, status: "PUBLISHED" },
    select: { id: true },
  });
  if (!listing) return { success: false, error: "This listing is not public." };

  // The current schema allows one saved listing per user (userId is unique).
  const existing = await db.favorites.findFirst({ where: { userId: user.id } });
  if (existing && existing.listingId === listing.id) {
    await db.favorites.delete({ where: { id: existing.id } });
    revalidatePath("/account/favorites");
    return { success: true, favorited: false };
  }

  if (existing) {
    await db.favorites.update({ where: { id: existing.id }, data: { listingId: listing.id } });
  } else {
    await db.favorites.create({ data: { userId: user.id, listingId: listing.id } });
  }

  revalidatePath("/account/favorites");
  return { success: true, favorited: true };
}
