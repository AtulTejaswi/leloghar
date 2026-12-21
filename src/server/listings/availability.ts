import { createHmac, timingSafeEqual } from "node:crypto";
import { db } from "@/server/db";

const TOKEN_TTL_DAYS = 30;
const DAY_MS = 24 * 60 * 60 * 1000;

function secret(): string {
  const value = process.env.AUTH_SECRET;
  if (!value) throw new Error("AUTH_SECRET is required to sign availability links.");
  return value;
}

function signature(payload: string): string {
  return createHmac("sha256", secret()).update(`availability:${payload}`).digest("base64url");
}

/** One-click confirm token for a listing's availability check email. */
export function signAvailabilityToken(listingId: string, expiresAt: Date): string {
  const payload = `${listingId}.${expiresAt.getTime()}`;
  return `${payload}.${signature(payload)}`;
}

export function availabilityToken(listingId: string, now = new Date()): string {
  return signAvailabilityToken(listingId, new Date(now.getTime() + TOKEN_TTL_DAYS * DAY_MS));
}

export function verifyAvailabilityToken(token: string, now = new Date()): string | null {
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const [listingId, expiresRaw, provided] = parts;
  if (!listingId || !expiresRaw || !provided) return null;
  const expiresAt = Number(expiresRaw);
  if (!Number.isFinite(expiresAt) || expiresAt <= now.getTime()) return null;
  const expected = signature(`${listingId}.${expiresRaw}`);
  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  return listingId;
}

export type ConfirmAvailabilityResult =
  | { ok: true; listingId: string; title: string }
  | { ok: false; error: string };

export async function confirmAvailabilityToken(
  token: string,
  now = new Date(),
): Promise<ConfirmAvailabilityResult> {
  const listingId = verifyAvailabilityToken(token, now);
  if (!listingId) return { ok: false, error: "This confirmation link is invalid or has expired." };

  const listing = await db.listing.findUnique({
    where: { id: listingId },
    select: { id: true, title: true, status: true },
  });
  if (!listing) return { ok: false, error: "That listing no longer exists." };
  if (listing.status !== "PUBLISHED") {
    return { ok: false, error: "This listing is not live, so there is nothing to confirm." };
  }

  await db.listing.update({
    where: { id: listing.id },
    data: { availabilityConfirmedAt: now },
  });
  return { ok: true, listingId: listing.id, title: listing.title || "Your listing" };
}
