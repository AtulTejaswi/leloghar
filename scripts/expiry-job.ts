#!/usr/bin/env node
/**
 * Listing expiry (LIST-08). Run daily with tsx.
 *
 * This script is not wired to a scheduler yet. It flips PUBLISHED listings to
 * EXPIRED after 60 days and writes a status history row, so a listing never
 * changes state without a record.
 */
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  const now = new Date();
  const cutoff = new Date(now.getTime() - 60 * 24 * 60 * 60 * 1000);

  const expired = await prisma.listing.findMany({
    where: { status: "PUBLISHED", publishedAt: { lte: cutoff } },
    select: { id: true, publishedAt: true },
  });

  for (const listing of expired) {
    await prisma.$transaction([
      prisma.listing.update({
        where: { id: listing.id },
        data: { status: "EXPIRED", expiresAt: null },
      }),
      prisma.listingStatusHistory.create({
        data: {
          listingId: listing.id,
          fromStatus: "PUBLISHED",
          toStatus: "EXPIRED",
          actorRole: "SYSTEM",
          reason: "Expired 60 days after publishing.",
        },
      }),
    ]);
    console.log(`Expired ${listing.id}`);
  }

  console.log(`${expired.length} listings expired at ${now.toISOString()}`);
}

main()
  .catch((error) => {
    console.error("Expiry job failed:", error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
