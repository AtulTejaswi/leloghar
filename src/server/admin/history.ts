import type { ListingStatus, Prisma } from "@prisma/client";

/**
 * One row per status change (LIST-10).
 * It is written inside the same transaction as the status update, inside
 * changeStatus(). That way a status can never move without a record of it.
 */

export type HistoryInput = {
  listingId: string;
  fromStatus: ListingStatus | null;
  toStatus: ListingStatus;
  actorId: string | null;
  /** "OWNER" | "ADMIN" | "SYSTEM" at the time of the move. */
  actorRole: string;
  reason?: string | null;
  createdAt?: Date;
};

export function recordStatusHistory(tx: Prisma.TransactionClient, input: HistoryInput) {
  return tx.listingStatusHistory.create({
    data: {
      listingId: input.listingId,
      fromStatus: input.fromStatus,
      toStatus: input.toStatus,
      actorId: input.actorId,
      actorRole: input.actorRole,
      reason: input.reason?.trim() || null,
      ...(input.createdAt ? { createdAt: input.createdAt } : {}),
    },
  });
}
