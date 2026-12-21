import type { ListingStatus, Role } from "@prisma/client";
import { db } from "@/server/db";
import { recordStatusHistory } from "@/server/admin/history";

/**
 * The state machine. Every status change in the product goes through changeStatus().
 * Read the table like a set of doors: you may only walk through a door that exists,
 * and only the actor named on the door may do it.
 */

export type Actor = "OWNER" | "ADMIN" | "SYSTEM";

/** An agent acts as an owner of their own listings. */
export const ACTOR_FOR_ROLE: Record<Role, Actor> = {
  SEEKER: "OWNER",
  OWNER: "OWNER",
  AGENT: "OWNER",
  ADMIN: "ADMIN",
};

export type Rule = {
  from: ListingStatus;
  to: ListingStatus;
  /** Who may walk through this door. */
  actor: Actor | Actor[];
  /** A written reason is required and stored (Phase 3 shows it). */
  reason?: boolean;
  /** Only allowed when a material field changed. */
  materialChange?: boolean;
};

export const LISTING_VALIDITY_DAYS = 60;

/** Source: SRS Section 5. Keep this table and the SRS in step. */
export const TRANSITIONS: Rule[] = [
  { from: "DRAFT", to: "PENDING_REVIEW", actor: "OWNER" },
  { from: "PENDING_REVIEW", to: "PUBLISHED", actor: "ADMIN" },
  { from: "PENDING_REVIEW", to: "NEEDS_CHANGES", actor: "ADMIN", reason: true },
  { from: "PENDING_REVIEW", to: "REJECTED", actor: "ADMIN", reason: true },
  { from: "NEEDS_CHANGES", to: "PENDING_REVIEW", actor: "OWNER" },
  { from: "PUBLISHED", to: "PAUSED", actor: "OWNER" },
  { from: "PUBLISHED", to: "PAUSED", actor: "SYSTEM" },
  { from: "PAUSED", to: "PUBLISHED", actor: "OWNER" },
  { from: "PUBLISHED", to: "PENDING_REVIEW", actor: "SYSTEM", materialChange: true },
  { from: "PUBLISHED", to: "EXPIRED", actor: "SYSTEM" },
  { from: "EXPIRED", to: "PENDING_REVIEW", actor: "OWNER" },
  { from: "PUBLISHED", to: "CLOSED", actor: "OWNER" },
  { from: "PAUSED", to: "CLOSED", actor: "OWNER" },
  // A paused listing whose facts changed must be reviewed again before it is live.
  { from: "PAUSED", to: "PENDING_REVIEW", actor: "OWNER", materialChange: true },
  { from: "PUBLISHED", to: "SUSPENDED", actor: "ADMIN", reason: true },
  { from: "PAUSED", to: "SUSPENDED", actor: "ADMIN", reason: true },
  { from: "PENDING_REVIEW", to: "SUSPENDED", actor: "ADMIN", reason: true },
  { from: "SUSPENDED", to: "PUBLISHED", actor: "ADMIN" },
  { from: "SUSPENDED", to: "REJECTED", actor: "ADMIN", reason: true },
];

export function rulesFrom(from: ListingStatus): Rule[] {
  return TRANSITIONS.filter((rule) => rule.from === from);
}

/** The moves the given actor may make from this status. Used to build buttons. */
export function allowedMoves(from: ListingStatus, actor: Actor): ListingStatus[] {
  return rulesFrom(from)
    .filter((rule) => (Array.isArray(rule.actor) ? rule.actor.includes(actor) : rule.actor === actor))
    .map((rule) => rule.to);
}

export type CheckOptions = { reason?: string | null; materialChange?: boolean };

export type CheckResult =
  | { ok: true }
  | { ok: false; code: "NOT_ALLOWED" | "REASON_REQUIRED" | "MATERIAL_CHANGE_REQUIRED"; error: string };

export function canTransition(
  from: ListingStatus,
  to: ListingStatus,
  actor: Actor,
  options: CheckOptions = {},
): CheckResult {
  const rule = TRANSITIONS.find(
    (candidate) =>
      candidate.from === from &&
      candidate.to === to &&
      (Array.isArray(candidate.actor) ? candidate.actor.includes(actor) : candidate.actor === actor),
  );

  if (!rule) {
    return { ok: false, code: "NOT_ALLOWED", error: `A listing cannot go from ${from} to ${to}.` };
  }
  if (rule.reason && !options.reason?.trim()) {
    return { ok: false, code: "REASON_REQUIRED", error: "A reason is required for this action." };
  }
  if (rule.materialChange && !options.materialChange) {
    return {
      ok: false,
      code: "MATERIAL_CHANGE_REQUIRED",
      error: "This move only happens when price, location, type or area changed.",
    };
  }
  return { ok: true };
}

/** Fields that send a live listing back to review when they change. */
export const MATERIAL_FIELDS = [
  "price",
  "cityId",
  "localityId",
  "propertyTypeId",
  "areaValue",
  "areaType",
  "areaUnit",
] as const;

export function isMaterialChange(
  before: Record<string, unknown>,
  after: Record<string, unknown>,
): boolean {
  return MATERIAL_FIELDS.some((field) => (before[field] ?? null) !== (after[field] ?? null));
}

export type ChangeStatusInput = {
  listingId: string;
  actorId: string;
  actorRole: Role;
  to: ListingStatus;
  reason?: string | null;
  materialChange?: boolean;
  now?: Date;
  /**
   * Internal switch for moves the server makes on its own, such as sending a live
   * listing back to review after the owner changes its price. Never set it from a
   * form value: the caller must already have checked ownership.
   */
  asSystem?: boolean;
};

export type ChangeStatusResult =
  | { ok: true; status: ListingStatus }
  | { ok: false; code: "NOT_FOUND" | "CONFLICT" | "NOT_ALLOWED" | "REASON_REQUIRED" | "MATERIAL_CHANGE_REQUIRED"; error: string };

export async function changeStatus(input: ChangeStatusInput): Promise<ChangeStatusResult> {
  const now = input.now ?? new Date();
  const actor: Actor = input.asSystem ? "SYSTEM" : ACTOR_FOR_ROLE[input.actorRole];

  const listing = await db.listing.findUnique({
    where: { id: input.listingId },
    select: { id: true, ownerId: true, status: true, publishedAt: true },
  });

  // Someone else's listing must look like it does not exist, not like it is forbidden.
  if (!listing) return { ok: false, code: "NOT_FOUND", error: "Not found" };
  if (actor === "OWNER" && listing.ownerId !== input.actorId) {
    return { ok: false, code: "NOT_FOUND", error: "Not found" };
  }

  const check = canTransition(listing.status, input.to, actor, {
    reason: input.reason,
    materialChange: input.materialChange,
  });
  if (!check.ok) return check;

  const data: {
    status: ListingStatus;
    publishedAt?: Date | null;
    expiresAt?: Date | null;
  } = { status: input.to };

  if (input.to === "PUBLISHED") {
    data.publishedAt = listing.publishedAt ?? now;
    data.expiresAt = new Date(now.getTime() + LISTING_VALIDITY_DAYS * 24 * 60 * 60 * 1000);
  }
  if (input.to === "PENDING_REVIEW") {
    // Back in the queue: no live expiry while it waits.
    data.expiresAt = null;
  }
  if (input.to === "CLOSED") {
    data.expiresAt = null;
  }
  if (input.to === "EXPIRED") {
    data.expiresAt = now;
  }

  // The move and its history row happen together or not at all (LIST-10).
  // The status in the WHERE clause makes a lost race visible instead of silently overwriting.
  const applied = await db.$transaction(async (tx) => {
    const updated = await tx.listing.updateMany({
      where: { id: listing.id, status: listing.status },
      data,
    });
    if (updated.count === 0) return false;

    if (input.materialChange) {
      // A material edit invalidates a previous physical visit. Expire active
      // verifications and cancel open visit requests before the listing goes
      // back to review; the badge disappears with the state-machine move.
      await tx.listingVerification.updateMany({
        where: {
          listingId: listing.id,
          level: "PHYSICALLY",
          OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
        },
        data: { expiresAt: now },
      });
      await tx.verificationRequest.updateMany({
        where: { listingId: listing.id, status: "REQUESTED" },
        data: { status: "CANCELLED", adminNote: "Listing changed and is back in review." },
      });
    }

    await recordStatusHistory(tx, {
      listingId: listing.id,
      fromStatus: listing.status,
      toStatus: input.to,
      // A system move has no person behind it.
      actorId: actor === "SYSTEM" ? null : input.actorId,
      actorRole: actor,
      reason: input.reason,
      createdAt: now,
    });
    return true;
  });

  if (!applied) {
    return { ok: false, code: "CONFLICT", error: "The listing changed in another tab. Reload and try again." };
  }

  return { ok: true, status: input.to };
}
