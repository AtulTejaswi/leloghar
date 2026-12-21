import { appUrl } from "@/lib/app-url";
import { site } from "@/config/site";
import { db } from "@/server/db";
import { enqueueEmail } from "@/server/email-outbox";
import { availabilityToken } from "@/server/listings/availability";
import { changeStatus } from "@/server/listings/status";

const DAY_MS = 24 * 60 * 60 * 1000;

/** Owners are asked at day 20 and day 40; a second unanswered check pauses after 7 days. */
export const AVAILABILITY_CHECK_DAYS = [20, 40] as const;
export const AVAILABILITY_GRACE_DAYS = 7;

function checkKey(listingId: string, day: number): string {
  return `availability-check:${listingId}:${day}`;
}

export type AvailabilityJobResult = { queued: number; paused: number; skipped: number };

/**
 * Freshness job. For live listings:
 * - ask "Is this still available?" at day 20 and day 40 with a one-click confirm link;
 * - auto-pause 7 days after the second unanswered check (reusing the SYSTEM
 *   state-machine move, and the expiry schedule keeps its 60-day backstop);
 * - one email per check, deduped by outbox key.
 */
export async function runAvailabilityJob(
  now = new Date(),
  options: { listingIds?: string[] } = {},
): Promise<AvailabilityJobResult> {
  const listings = await db.listing.findMany({
    where: {
      ...(options.listingIds ? { id: { in: options.listingIds } } : {}),
      status: "PUBLISHED",
      publishedAt: {
        lte: new Date(now.getTime() - AVAILABILITY_CHECK_DAYS[0] * DAY_MS),
        not: null,
      },
    },
    select: {
      id: true,
      title: true,
      ownerId: true,
      publishedAt: true,
      availabilityConfirmedAt: true,
      owner: { select: { name: true, email: true, notifyExpiryReminders: true } },
    },
  });

  let queued = 0;
  let paused = 0;
  let skipped = 0;

  for (const listing of listings) {
    if (!listing.publishedAt) continue;
    const ageDays = Math.floor((now.getTime() - listing.publishedAt.getTime()) / DAY_MS);
    const title = listing.title || "your listing";
    const canEmail =
      Boolean(listing.owner.email) &&
      listing.owner.notifyExpiryReminders &&
      listing.owner.email !== null;

    // Day 20: only when it is the current due reminder (skip directly to 40 if
    // the job has not run before and the listing is already past day 40).
    if (ageDays >= AVAILABILITY_CHECK_DAYS[0] && ageDays < AVAILABILITY_CHECK_DAYS[1]) {
      const key = checkKey(listing.id, AVAILABILITY_CHECK_DAYS[0]);
      const existing = await db.emailOutbox.findUnique({ where: { dedupeKey: key }, select: { id: true } });
      if (existing || !canEmail || !listing.owner.email) {
        skipped += 1;
      } else {
        await enqueueEmail({
          userId: listing.ownerId,
          toEmail: listing.owner.email,
          kind: "AVAILABILITY_CHECK",
          unsubscribeScope: "expiry-reminders",
          dedupeKey: key,
          subject: `Is your listing still available? · ${site.name}`,
          text:
            `Hi ${listing.owner.name},\n\n` +
            `Your listing "${title}" has been live for ${ageDays} days.\n` +
            `Is it still available? Confirm in one click:\n` +
            `${appUrl()}/confirm-availability/${availabilityToken(listing.id, now)}\n\n` +
            `If the home is sold or rented, mark it closed from your dashboard: ${appUrl()}/dashboard/listings\n\n` +
            site.name,
        });
        queued += 1;
      }
    }

    // Day 40: second check. One row per listing, even if the day-20 check was missed.
    if (ageDays >= AVAILABILITY_CHECK_DAYS[1]) {
      const key = checkKey(listing.id, AVAILABILITY_CHECK_DAYS[1]);
      let second = await db.emailOutbox.findUnique({
        where: { dedupeKey: key },
        select: { id: true, createdAt: true },
      });
      if (!second) {
        if (canEmail && listing.owner.email) {
          const row = await enqueueEmail({
            userId: listing.ownerId,
            toEmail: listing.owner.email,
            kind: "AVAILABILITY_CHECK",
            unsubscribeScope: "expiry-reminders",
            dedupeKey: key,
            subject: `Still available? One click to confirm · ${site.name}`,
            text:
              `Hi ${listing.owner.name},\n\n` +
              `Your listing "${title}" has been live for ${ageDays} days. ` +
              `Please confirm it is still available in one click:\n` +
              `${appUrl()}/confirm-availability/${availabilityToken(listing.id, now)}\n\n` +
              `If there is no reply within ${AVAILABILITY_GRACE_DAYS} days, the listing pauses automatically. ` +
              `You can resume it any time from ${appUrl()}/dashboard/listings\n\n` +
              site.name,
          });
          queued += 1;
          second = { id: row.id, createdAt: row.createdAt };
        } else {
          skipped += 1;
        }
      }

      if (second) {
        const graceEnds = second.createdAt.getTime() + AVAILABILITY_GRACE_DAYS * DAY_MS;
        const confirmed =
          listing.availabilityConfirmedAt !== null &&
          listing.availabilityConfirmedAt.getTime() >= second.createdAt.getTime();
        if (now.getTime() >= graceEnds && !confirmed) {
          const moved = await changeStatus({
            listingId: listing.id,
            actorId: listing.ownerId,
            actorRole: "OWNER",
            to: "PAUSED",
            reason: "Paused automatically: no reply to the availability check.",
            asSystem: true,
            now,
          });
          if (moved.ok) paused += 1;
        }
      } else {
        skipped += 1;
      }
    }
  }

  return { queued, paused, skipped };
}
