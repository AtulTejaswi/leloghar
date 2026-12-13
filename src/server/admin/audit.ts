import type { Prisma } from "@prisma/client";
import { db } from "@/server/db";

/**
 * The audit log (ADM-05). This is the ONLY writer for AuditEvent.
 * There is no update and no delete anywhere in the code, so the log can be read
 * but not rewritten. If an admin needs to undo something, they do the opposite
 * action, and that shows up as a second entry.
 */

export type AuditActor = { id: string; email: string | null } | null;

export type AuditInput = {
  actor: AuditActor;
  /** Short machine name: LISTING_PUBLISHED, USER_SUSPENDED, TAXONOMY_CHANGED ... */
  action: string;
  entityType: "LISTING" | "USER" | "REPORT" | "AGENT_APPLICATION" | "LOCALITY" | "AMENITY" | "CITY" | "PROPERTY_TYPE" | "ADMIN";
  entityId: string;
  /** One line a human can read later. */
  summary: string;
  metadata?: Prisma.InputJsonValue;
  ip?: string | null;
};

export async function recordAudit(input: AuditInput): Promise<void> {
  await db.auditEvent.create({
    data: {
      actorId: input.actor?.id ?? null,
      actorEmail: input.actor?.email ?? null,
      action: input.action,
      entityType: input.entityType,
      entityId: input.entityId,
      summary: input.summary,
      metadata: input.metadata,
      ip: input.ip ?? null,
    },
  });
}
