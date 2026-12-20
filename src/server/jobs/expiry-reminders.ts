import { appUrl } from "@/lib/app-url";
import { site } from "@/config/site";
import { formatDate } from "@/lib/format";
import { db } from "@/server/db";
import { enqueueEmail } from "@/server/email-outbox";

const DAY_MS = 24 * 60 * 60 * 1000;

/** Queue one reminder per listing that expires in the next 7 days. */
export async function runExpiryReminderJob(now = new Date()): Promise<{ queued: number; skipped: number }> {
  const soon = new Date(now.getTime() + 7 * DAY_MS);

  const listings = await db.listing.findMany({
    where: {
      status: "PUBLISHED",
      expiresAt: { gt: now, lte: soon },
      owner: {
        status: "ACTIVE",
        email: { not: null },
        notifyEmail: true,
        notifyExpiryReminders: true,
      },
    },
    select: {
      id: true,
      ownerId: true,
      title: true,
      expiresAt: true,
      owner: { select: { name: true, email: true } },
    },
  });

  let queued = 0;
  let skipped = 0;

  for (const listing of listings) {
    if (!listing.owner.email || !listing.expiresAt) continue;
    const key = `expiry-reminder:${listing.id}:${listing.expiresAt.toISOString()}`;
    const existing = await db.emailOutbox.findUnique({ where: { dedupeKey: key }, select: { id: true } });
    if (existing) {
      skipped += 1;
      continue;
    }

    const days = Math.max(1, Math.ceil((listing.expiresAt.getTime() - now.getTime()) / DAY_MS));
    const title = listing.title || "your listing";
    await enqueueEmail({
      userId: listing.ownerId,
      toEmail: listing.owner.email,
      kind: "EXPIRY_REMINDER",
      unsubscribeScope: "expiry-reminders",
      dedupeKey: key,
      subject: `Your listing expires in ${days} day${days === 1 ? "" : "s"} · ${site.name}`,
      text:
        `Hi ${listing.owner.name},\n\n` +
        `Your listing "${title}" expires on ${formatDate(listing.expiresAt)}.\n` +
        `Renew it from your dashboard to keep it in search.\n\n` +
        `Open your dashboard: ${appUrl()}/dashboard\n\n` +
        site.name,
    });
    queued += 1;
  }

  return { queued, skipped };
}
