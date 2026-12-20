import { db } from "@/server/db";
import { clearExpiredFeatures } from "@/server/payments/featured";

/** Flip PUBLISHED listings older than 60 days to EXPIRED, and clear expired paid placement. */
export async function runExpiryJob(now = new Date()): Promise<{ expired: number; featuresCleared: number }> {
  const cutoff = new Date(now.getTime() - 60 * 24 * 60 * 60 * 1000);

  const expired = await db.listing.findMany({
    where: { status: "PUBLISHED", publishedAt: { lte: cutoff } },
    select: { id: true },
  });

  for (const listing of expired) {
    await db.$transaction([
      db.listing.update({
        where: { id: listing.id },
        data: { status: "EXPIRED", expiresAt: null },
      }),
      db.listingStatusHistory.create({
        data: {
          listingId: listing.id,
          fromStatus: "PUBLISHED",
          toStatus: "EXPIRED",
          actorRole: "SYSTEM",
          reason: "Expired 60 days after publishing.",
        },
      }),
    ]);
  }

  const featuresCleared = await clearExpiredFeatures(now);
  return { expired: expired.length, featuresCleared };
}
