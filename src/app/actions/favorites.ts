"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/server/db";
import { requireUserOrNull } from "@/server/auth/require";

/**
 * Save or unsave a listing (USER-01).
 * The browser sends only a listing id; the user comes from the session cookie.
 * One account can save any number of homes.
 */
export async function toggleFavorite(listingId: string) {
  const user = await requireUserOrNull();
  if (!user) return { success: false, error: "Log in to save a home.", loginRequired: true };

  if (typeof listingId !== "string" || listingId.length === 0 || listingId.length > 40) {
    return { success: false, error: "Unknown listing." };
  }

  const listing = await db.listing.findFirst({
    where: { id: listingId, status: "PUBLISHED" },
    select: { id: true },
  });
  if (!listing) return { success: false, error: "This listing is not public." };

  const existing = await db.favorites.findUnique({
    where: { userId_listingId: { userId: user.id, listingId: listing.id } },
    select: { id: true },
  });

  if (existing) {
    await db.favorites.delete({ where: { id: existing.id } });
    revalidatePath("/account/favorites");
    return { success: true, favorited: false };
  }

  await db.favorites.create({ data: { userId: user.id, listingId: listing.id } });
  revalidatePath("/account/favorites");
  return { success: true, favorited: true };
}
