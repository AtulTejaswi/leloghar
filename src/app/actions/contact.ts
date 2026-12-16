"use server";

import { db } from "@/server/db";
import { getCurrentUser } from "@/server/auth/session";
import { consumeRateLimit } from "@/server/auth/rate-limit";
import { recordAudit } from "@/server/admin/audit";

/**
 * Reveal the poster's phone number (LEAD-06, SRS 5).
 * Only signed-in people see it, and every reveal is written to the audit log.
 */
export async function revealPhoneAction(
  listingId: string,
): Promise<{ phone?: string; error?: string; loginRequired?: boolean }> {
  const user = await getCurrentUser();
  if (!user) return { loginRequired: true, error: "Log in to see the phone number." };

  const listing = await db.listing.findFirst({
    where: { id: listingId.slice(0, 40), status: "PUBLISHED" },
    select: { id: true, owner: { select: { phone: true } } },
  });
  if (!listing) return { error: "This listing is no longer public." };
  if (!listing.owner?.phone) return { error: "The poster did not leave a phone number." };

  const limit = await consumeRateLimit(`phone-reveal:${user.id}`, 30, 60 * 60 * 1000);
  if (!limit.allowed) return { error: "Too many phone reveals in the last hour. Try again later." };

  await recordAudit({
    actor: { id: user.id, email: user.email },
    action: "PHONE_REVEALED",
    entityType: "LISTING",
    entityId: listing.id,
    summary: `${user.name} viewed the phone number on a listing.`,
  });

  return { phone: listing.owner.phone };
}
