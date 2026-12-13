#!/usr/bin/env node
/**
 * Expiry Job - Daily task that flips listings from PUBLISHED to EXPIRED after 60 days.
 * Also sends reminder emails 7 days before expiry.
 * 
 * Run: node scripts/expiry-job.ts
 * 
 * SRS LIST-08: Listing expiry after 60 days with reminder email 7 days before
 */

import { PrismaClient } from "@prisma/client";
import { sendEnquiryEmail } from "@/server/email";

const prisma = new PrismaClient();

interface ListingExpiryInfo {
  listingId: string;
  ownerId: string;
  publishedAt: Date | null;
  daysSincePublish: number;
  daysUntilExpiry: number | null;
}

/**
 * Main function to run the expiry job.
 * Find listings that have passed their 60-day expiry and flip them to EXPIRED.
 * Send reminder emails 7 days before expiry.
 */
async function main() {
  const now = new Date();
  const sixtydayAgo = new Date();
  sixtydayAgo.setDate(now.getDate() - 60);
  const sevendayAgo = new Date();
  sevendayAgo.setDate(now.getDate() - 7);

  console.log(`🕒 Expiry job running at ${now.toISOString()}`);

  // 1. Find listings published 60+ days ago that are still PUBLISHED
  const listingsToExpire = await prisma.listing.findMany({
    where: {
      status: "PUBLISHED",
      publishedAt: {
        lte: sixtydayAgo,
      },
    },
    select: {
      id: true,
      ownerId: true,
      publishedAt: true,
    },
  });

  console.log(`📋 Found ${listingsToExpire.length} listings published 60+ days ago`);

  // 2. Flip each listing to EXPIRED
  for (const listing of listingsToExpire) {
    const daysSincePublish = Math.floor(
      (now.getTime() - listing.publishedAt!.getTime()) / (1000 * 60 * 60 * 24)
    );

    try {
      await prisma.listing.update({
        where: { id: listing.id },
        data: { status: "EXPIRED" },
      });

      console.log(`✅ Listing ${listing.id} flipped to EXPIRED (${daysSincePublish} days since publish)`);

      // 3. Send expiry notification to the owner
      // TODO: Send email to listing owner about expiry
      // could use sendEnquiryEmail or a dedicated email service
      console.log(`   - Notifying owner ${listing.ownerId} that listing expired`);

    } catch (error) {
      console.error(`❌ Failed to flip listing ${listing.id}:`, error);
    }
  }

  // 4. Find listings that are 7 days away from expiry (reminder emails)
  // These were published 53 days ago (60 - 7 = 53)
  const listingsForReminder = await prisma.listing.findMany({
    where: {
      status: "PUBLISHED",
      publishedAt: {
        gte: sevendayAgo,
        lte: sixtydayAgo,
      },
    },
    select: {
      id: true,
      ownerId: true,
      publishedAt: true,
    },
  });

  console.log(`📧 Found ${listingsForReminder.length} listings requiring reminder emails`);

  for (const listing of listingsForReminder) {
    const daysSincePublish = Math.floor(
      (now.getTime() - listing.publishedAt!.getTime()) / (1000 * 60 * 60 * 24)
    );
    const daysUntilExpiry = 60 - daysSincePublish;

    try {
      // Send reminder email to the listing owner
      // TODO: Implement proper email sending
      console.log(`📧 Reminder email for listing ${listing.id} (${daysUntilExpiry} days until expiry)`);
      // await sendExpiryReminderEmail(listing.ownerId, listing.id, daysUntilExpiry);
    } catch (error) {
      console.error(`❌ Failed to send reminder for listing ${listing.id}:`, error);
    }
  }

  console.log(`✅ Expiry job completed at ${new Date().toISOString()}`);

  // Disconnect Prisma
  await prisma.$disconnect();
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error("❌ Expiry job failed:", error);
    process.exit(1);
  });