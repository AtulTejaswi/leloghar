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

/**
 * Opt-in WhatsApp click-to-chat (Phase 4.5).
 * The poster switches this on per listing; the seeker must be signed in and
 * every click is logged like a phone reveal. We return a wa.me link, never a
 * bare number, so the page can use the same rate limit and audit trail.
 */
export async function revealWhatsAppAction(
  listingId: string,
): Promise<{ href?: string; error?: string; loginRequired?: boolean }> {
  const user = await getCurrentUser();
  if (!user) return { loginRequired: true, error: "Log in to chat on WhatsApp." };

  const listing = await db.listing.findFirst({
    where: { id: listingId.slice(0, 40), status: "PUBLISHED" },
    select: {
      id: true,
      title: true,
      whatsappOptIn: true,
      owner: { select: { phone: true } },
    },
  });
  if (!listing) return { error: "This listing is no longer public." };
  if (!listing.whatsappOptIn) return { error: "The poster has not switched on WhatsApp for this listing." };

  let digits = (listing.owner?.phone ?? "").replace(/\D/g, "");
  if (digits.length === 12 && digits.startsWith("91")) digits = digits.slice(2);
  if (digits.length === 11 && digits.startsWith("0")) digits = digits.slice(1);
  if (!/^[6-9]\d{9}$/.test(digits)) {
    return { error: "The poster has not left a usable WhatsApp number." };
  }

  const limit = await consumeRateLimit(`whatsapp-reveal:${user.id}`, 30, 60 * 60 * 1000);
  if (!limit.allowed) return { error: "Too many contact reveals in the last hour. Try again later." };

  await recordAudit({
    actor: { id: user.id, email: user.email },
    action: "WHATSAPP_REVEALED",
    entityType: "LISTING",
    entityId: listing.id,
    summary: `${user.name} opened WhatsApp click-to-chat on a listing.`,
  });

  const text = `Hello, I saw your listing "${listing.title || "on Leloghar"}" on Leloghar.`;
  return { href: `https://wa.me/91${digits}?text=${encodeURIComponent(text)}` };
}
