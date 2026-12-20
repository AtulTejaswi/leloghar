import { db } from "@/server/db";

/** Turns off expired paid placement flags. Cheap when no rows have expired. */
export async function clearExpiredFeatures(now = new Date()): Promise<number> {
  const result = await db.listing.updateMany({
    where: {
      featured: true,
      OR: [{ featuredUntil: { lte: now } }, { featuredUntil: null }],
    },
    data: { featured: false, featuredUntil: null, featuredPaymentId: null },
  });
  return result.count;
}
