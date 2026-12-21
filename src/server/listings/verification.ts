import type { ListingStatus, Prisma, VerificationLevel, VerificationSlot } from "@prisma/client";
import { db } from "@/server/db";
import { recordAudit } from "@/server/admin/audit";

/**
 * Verification tiers (docs/VERIFICATION.md). A vague "Verified" badge is never
 * shown. Only an active, live-listing PHYSICALLY visit earns the public badge.
 */

export const VERIFICATION_VALID_MONTHS = 6;

export const VERIFICATION_TIER_LABEL: Record<VerificationLevel, string> = {
  PHONE: "Phone verified",
  REVIEWED: "Reviewed",
  PHYSICALLY: "Physically verified",
};

export type PublicVerification = {
  level: VerificationLevel;
  verifiedAt: Date;
  expiresAt: Date | null;
};

/** Columns safe to select for public pages. Notes and evidence stay admin-only. */
export const publicVerificationSelect = {
  level: true,
  verifiedAt: true,
  expiresAt: true,
} as const;

export const publicVerificationInclude = {
  where: { level: "PHYSICALLY" as const },
  orderBy: { verifiedAt: "desc" as const },
  take: 3,
  select: publicVerificationSelect,
} as const;

export function verificationExpiry(verifiedAt: Date): Date {
  const expiry = new Date(verifiedAt.getTime());
  expiry.setUTCMonth(expiry.getUTCMonth() + VERIFICATION_VALID_MONTHS);
  return expiry;
}

/** The newest physical verification that has not expired on a live listing. */
export function activePhysicalVerification<T extends PublicVerification>(
  verifications: readonly T[] | null | undefined,
  now = new Date(),
  status?: ListingStatus | string | null,
): T | null {
  if (status && status !== "PUBLISHED") return null;
  const active = (verifications ?? []).filter(
    (row) =>
      row.level === "PHYSICALLY" &&
      row.expiresAt !== null &&
      row.expiresAt.getTime() > now.getTime(),
  );
  active.sort((a, b) => b.verifiedAt.getTime() - a.verifiedAt.getTime());
  return active[0] ?? null;
}

export function physicalVerificationWhere(now = new Date()): Prisma.ListingWhereInput {
  return {
    verifications: {
      some: {
        level: "PHYSICALLY",
        expiresAt: { gt: now },
      },
    },
  };
}

const DAY_MS = 24 * 60 * 60 * 1000;
export const VERIFICATION_REQUEST_WINDOW_DAYS = 30;

export type RequestVerificationResult =
  | { ok: true; requestId: string }
  | { ok: false; error: string };

/**
 * Owner asks for a free physical visit. The request lands in the admin queue
 * with a preferred date and slot. Only live listings and one open request per
 * listing are allowed.
 */
export async function requestVerificationVisit(input: {
  listingId: string;
  requestedById: string;
  requestedByEmail?: string | null;
  preferredDate: Date;
  slot: VerificationSlot;
  ip?: string | null;
}): Promise<RequestVerificationResult> {
  if (Number.isNaN(input.preferredDate.getTime())) {
    return { ok: false, error: "Choose a preferred date for the visit." };
  }

  const listing = await db.listing.findFirst({
    where: { id: input.listingId, ownerId: input.requestedById },
    select: { id: true, title: true, status: true },
  });
  if (!listing) return { ok: false, error: "That listing was not found." };
  if (listing.status !== "PUBLISHED") {
    return { ok: false, error: "Only a live listing can be booked for a verification visit." };
  }

  const now = new Date();
  const todayStart = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const preferredDay = Date.UTC(
    input.preferredDate.getUTCFullYear(),
    input.preferredDate.getUTCMonth(),
    input.preferredDate.getUTCDate(),
  );
  if (
    preferredDay < todayStart ||
    preferredDay > todayStart + VERIFICATION_REQUEST_WINDOW_DAYS * DAY_MS
  ) {
    return { ok: false, error: "Pick a date between today and the next 30 days." };
  }

  const open = await db.verificationRequest.findFirst({
    where: { listingId: listing.id, status: "REQUESTED" },
    select: { id: true },
  });
  if (open) return { ok: false, error: "A visit request for this listing is already open." };

  const created = await db.verificationRequest.create({
    data: {
      listingId: listing.id,
      requestedById: input.requestedById,
      preferredDate: input.preferredDate,
      slot: input.slot,
    },
    select: { id: true },
  });

  await recordAudit({
    actor: { id: input.requestedById, email: input.requestedByEmail ?? null },
    action: "VERIFICATION_REQUESTED",
    entityType: "LISTING",
    entityId: listing.id,
    summary: `Requested a verification visit for "${listing.title || "Untitled listing"}"`,
    metadata: {
      requestId: created.id,
      preferredDate: input.preferredDate.toISOString(),
      slot: input.slot,
    },
    ip: input.ip,
  });

  return { ok: true, requestId: created.id };
}
