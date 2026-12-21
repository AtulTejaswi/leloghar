import type { ListingStatus, ReportStatus } from "@prisma/client";
import { db } from "@/server/db";
import { site } from "@/config/site";
import { changeStatus } from "@/server/listings/status";
import { verificationExpiry } from "@/server/listings/verification";
import { sendEmail } from "@/server/email";
import { recordAudit } from "./audit";
import { reasonLabel } from "./reasons";

/**
 * Every admin action, in one file, so each one writes the same two records:
 * a status history row (through changeStatus) and an audit entry (through recordAudit).
 *
 * These functions re-check the role in the database. The route already checked it,
 * but a second check here means a bug in a page cannot become a permission hole.
 */

export type ModerateActor = { id: string; email: string | null };
export type ModerateResult = { ok: true } | { ok: false; error: string };

async function requireActiveAdmin(actor: ModerateActor): Promise<ModerateResult> {
  const row = await db.user.findUnique({ where: { id: actor.id }, select: { role: true, status: true } });
  if (!row || row.role !== "ADMIN" || row.status !== "ACTIVE") {
    return { ok: false, error: "You do not have permission for this action." };
  }
  return { ok: true };
}

/** Picked reason plus free text, joined into the one line we store and show. */
export function buildReason(code: string | null | undefined, text: string | null | undefined): string {
  const label = reasonLabel(code);
  const free = text?.trim();
  if (label && free) return `${label}. ${free}`;
  if (label) return label;
  return free ?? "";
}

export type Decision = "approve" | "changes" | "reject";

const DECISION_TARGET: Record<Decision, ListingStatus> = {
  approve: "PUBLISHED",
  changes: "NEEDS_CHANGES",
  reject: "REJECTED",
};

const DECISION_ACTION: Record<Decision, string> = {
  approve: "LISTING_PUBLISHED",
  changes: "LISTING_CHANGES_REQUESTED",
  reject: "LISTING_REJECTED",
};

const OWNER_SUBJECT: Record<Decision, string> = {
  approve: "Your listing is live",
  changes: "Your listing needs a change",
  reject: "Your listing was rejected",
};

function ownerMessage(decision: Decision, title: string, reason: string, listingId: string): string {
  const link = `${process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"}/dashboard/listings/${listingId}/edit`;
  if (decision === "approve") {
    return `Your listing "${title}" is now live on ${site.name}. It stays live for 60 days. Open it here: ${link}`;
  }
  const what = decision === "changes" ? "needs a change before it can go live" : "was not accepted";
  return `Your listing "${title}" ${what}.\n\nReason: ${reason}\n\nEdit it here: ${link}`;
}

/** Approve, request changes, or reject a listing that is waiting for review. */
export async function decideListing(input: {
  actor: ModerateActor;
  listingId: string;
  decision: Decision;
  reasonCode?: string | null;
  reasonText?: string | null;
  ip?: string | null;
}): Promise<ModerateResult> {
  const allowed = await requireActiveAdmin(input.actor);
  if (!allowed.ok) return allowed;

  const reason = buildReason(input.reasonCode, input.reasonText);
  // The server decides this, not the browser: a reject without a reason is refused.
  if (input.decision !== "approve") {
    if (reason.length < 3) return { ok: false, error: "Write a reason. The owner sees it." };
    // "Other" alone tells the owner nothing, so it needs the free text.
    if (input.reasonCode === "OTHER" && (input.reasonText?.trim().length ?? 0) < 3) {
      return { ok: false, error: "Write the reason under Other." };
    }
  }

  const listing = await db.listing.findUnique({
    where: { id: input.listingId },
    select: {
      id: true,
      title: true,
      status: true,
      owner: { select: { email: true, name: true, notifyEmail: true } },
    },
  });
  if (!listing) return { ok: false, error: "This listing does not exist." };

  const to = DECISION_TARGET[input.decision];
  const moved = await changeStatus({
    listingId: listing.id,
    actorId: input.actor.id,
    actorRole: "ADMIN",
    to,
    reason: input.decision === "approve" ? null : reason,
  });
  if (!moved.ok) return { ok: false, error: moved.error };

  await recordAudit({
    actor: input.actor,
    action: DECISION_ACTION[input.decision],
    entityType: "LISTING",
    entityId: listing.id,
    summary: `${input.decision === "approve" ? "Published" : input.decision === "changes" ? "Asked for changes on" : "Rejected"} "${listing.title || "untitled listing"}"`,
    metadata: { from: listing.status, to, reason: reason || null },
    ip: input.ip,
  });

  if (listing.owner?.email && listing.owner.notifyEmail) {
    await sendEmail({
      to: listing.owner.email,
      subject: `${OWNER_SUBJECT[input.decision]} · ${site.name}`,
      text: ownerMessage(input.decision, listing.title || "your property", reason, listing.id),
    });
  }

  return { ok: true };
}

/** Suspend a live listing, always with a reason (ADM-03). */
export async function suspendListing(input: {
  actor: ModerateActor;
  listingId: string;
  reasonCode?: string | null;
  reasonText?: string | null;
  ip?: string | null;
}): Promise<ModerateResult> {
  const allowed = await requireActiveAdmin(input.actor);
  if (!allowed.ok) return allowed;

  const reason = buildReason(input.reasonCode, input.reasonText);
  if (reason.length < 3) return { ok: false, error: "Write a reason. The owner sees it." };
  if (input.reasonCode === "OTHER" && (input.reasonText?.trim().length ?? 0) < 3) {
    return { ok: false, error: "Write the reason under Other." };
  }

  const listing = await db.listing.findUnique({
    where: { id: input.listingId },
    select: { id: true, title: true, status: true },
  });
  if (!listing) return { ok: false, error: "This listing does not exist." };

  const moved = await changeStatus({
    listingId: listing.id,
    actorId: input.actor.id,
    actorRole: "ADMIN",
    to: "SUSPENDED",
    reason,
  });
  if (!moved.ok) return { ok: false, error: moved.error };

  await recordAudit({
    actor: input.actor,
    action: "LISTING_SUSPENDED",
    entityType: "LISTING",
    entityId: listing.id,
    summary: `Suspended "${listing.title || "untitled listing"}"`,
    metadata: { from: listing.status, reason },
    ip: input.ip,
  });
  return { ok: true };
}

/** Put a suspended listing back live. */
export async function restoreListing(input: {
  actor: ModerateActor;
  listingId: string;
  reasonText?: string | null;
  ip?: string | null;
}): Promise<ModerateResult> {
  const allowed = await requireActiveAdmin(input.actor);
  if (!allowed.ok) return allowed;

  const listing = await db.listing.findUnique({
    where: { id: input.listingId },
    select: { id: true, title: true, status: true },
  });
  if (!listing) return { ok: false, error: "This listing does not exist." };

  const moved = await changeStatus({
    listingId: listing.id,
    actorId: input.actor.id,
    actorRole: "ADMIN",
    to: "PUBLISHED",
  });
  if (!moved.ok) return { ok: false, error: moved.error };

  await recordAudit({
    actor: input.actor,
    action: "LISTING_RESTORED",
    entityType: "LISTING",
    entityId: listing.id,
    summary: `Restored "${listing.title || "untitled listing"}"`,
    metadata: { from: listing.status, reason: input.reasonText?.trim() || null },
    ip: input.ip,
  });
  return { ok: true };
}

/** Suspend or restore a user. A suspended user is logged out everywhere at once. */
export async function setUserStatus(input: {
  actor: ModerateActor;
  userId: string;
  suspend: boolean;
  reasonText?: string | null;
  ip?: string | null;
}): Promise<ModerateResult> {
  const allowed = await requireActiveAdmin(input.actor);
  if (!allowed.ok) return allowed;
  if (input.userId === input.actor.id) return { ok: false, error: "You cannot change your own account." };

  const user = await db.user.findUnique({
    where: { id: input.userId },
    select: { id: true, name: true, email: true, role: true, status: true },
  });
  if (!user) return { ok: false, error: "This user does not exist." };
  if (user.role === "ADMIN") return { ok: false, error: "Another admin can only be changed in the database." };

  const reason = input.reasonText?.trim() ?? "";
  if (input.suspend && reason.length < 3) return { ok: false, error: "Write a reason for the suspension." };

  await db.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: user.id },
      data: { status: input.suspend ? "SUSPENDED" : "ACTIVE" },
    });
    // Keeping a suspended session alive would let the user keep working.
    if (input.suspend) await tx.session.deleteMany({ where: { userId: user.id } });
  });

  await recordAudit({
    actor: input.actor,
    action: input.suspend ? "USER_SUSPENDED" : "USER_RESTORED",
    entityType: "USER",
    entityId: user.id,
    summary: `${input.suspend ? "Suspended" : "Restored"} ${user.name} (${user.email ?? user.id})`,
    metadata: { from: user.status, to: input.suspend ? "SUSPENDED" : "ACTIVE", reason: reason || null },
    ip: input.ip,
  });
  return { ok: true };
}

/** Record an outcome on a user complaint (ADM-04). */
export async function reviewReport(input: {
  actor: ModerateActor;
  reportId: string;
  status: Extract<ReportStatus, "IN_REVIEW" | "RESOLVED" | "DISMISSED">;
  outcome?: string | null;
  ip?: string | null;
}): Promise<ModerateResult> {
  const allowed = await requireActiveAdmin(input.actor);
  if (!allowed.ok) return allowed;

  const outcome = input.outcome?.trim() ?? "";
  if (input.status !== "IN_REVIEW" && outcome.length < 3) {
    return { ok: false, error: "Write what you found. It is kept with the report." };
  }

  const report = await db.report.findUnique({
    where: { id: input.reportId },
    select: { id: true, status: true, listingId: true },
  });
  if (!report) return { ok: false, error: "This report does not exist." };

  await db.report.update({
    where: { id: report.id },
    data: {
      status: input.status,
      outcome: outcome || null,
      reviewedById: input.actor.id,
      reviewedAt: new Date(),
    },
  });

  await recordAudit({
    actor: input.actor,
    action: `REPORT_${input.status}`,
    entityType: "REPORT",
    entityId: report.id,
    summary: `Report marked ${input.status.toLowerCase().replace("_", " ")}`,
    metadata: { from: report.status, to: input.status, listingId: report.listingId, outcome: outcome || null },
    ip: input.ip,
  });
  return { ok: true };
}

/** Approve or reject an agent application. Approval is the only way to get the AGENT role. */
export async function reviewAgentApplication(input: {
  actor: ModerateActor;
  applicationId: string;
  approve: boolean;
  reasonText?: string | null;
  ip?: string | null;
}): Promise<ModerateResult> {
  const allowed = await requireActiveAdmin(input.actor);
  if (!allowed.ok) return allowed;

  const reason = input.reasonText?.trim() ?? "";
  if (!input.approve && reason.length < 3) return { ok: false, error: "Write a reason for the rejection." };

  const application = await db.agentApplication.findUnique({
    where: { id: input.applicationId },
    select: { id: true, userId: true, agencyName: true, reraNumber: true, status: true },
  });
  if (!application) return { ok: false, error: "This application does not exist." };
  if (application.status !== "PENDING") return { ok: false, error: "This application was already reviewed." };

  await db.$transaction(async (tx) => {
    await tx.agentApplication.update({
      where: { id: application.id },
      data: {
        status: input.approve ? "APPROVED" : "REJECTED",
        reviewedBy: input.actor.email ?? input.actor.id,
        reviewedAt: new Date(),
        reviewReason: reason || null,
      },
    });
    if (input.approve) {
      await tx.user.update({
        where: { id: application.userId },
        data: {
          role: "AGENT",
          agencyName: application.agencyName,
          ...(application.reraNumber ? { reraNumber: application.reraNumber } : {}),
        },
      });
    }
  });

  await recordAudit({
    actor: input.actor,
    action: input.approve ? "AGENT_APPROVED" : "AGENT_REJECTED",
    entityType: "AGENT_APPLICATION",
    entityId: application.id,
    summary: `${input.approve ? "Approved" : "Rejected"} agent application for ${application.agencyName}`,
    metadata: { reason: reason || null },
    ip: input.ip,
  });
  return { ok: true };
}

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Record a physical visit (Phase 3). The visit earns the only public
 * "Physically verified" badge for six months; evidence keys stay in the
 * private JSON column and are never returned by public queries.
 */
export async function completeVerification(input: {
  actor: ModerateActor;
  listingId: string;
  requestId?: string | null;
  verifiedAt: Date;
  visitNotes?: string | null;
  /** Private storage keys for visit photos or documents. */
  evidenceKeys?: string[] | null;
  ip?: string | null;
}): Promise<ModerateResult> {
  const allowed = await requireActiveAdmin(input.actor);
  if (!allowed.ok) return allowed;

  const now = new Date();
  if (Number.isNaN(input.verifiedAt.getTime())) return { ok: false, error: "Choose the date of the visit." };
  if (input.verifiedAt.getTime() > now.getTime() + DAY_MS) {
    return { ok: false, error: "The visit date cannot be in the future." };
  }

  const listing = await db.listing.findUnique({
    where: { id: input.listingId },
    select: { id: true, title: true, status: true },
  });
  if (!listing) return { ok: false, error: "This listing does not exist." };
  if (listing.status !== "PUBLISHED") {
    return { ok: false, error: "Only a live listing can be physically verified." };
  }

  let request: { id: string; listingId: string; status: string } | null = null;
  if (input.requestId) {
    request = await db.verificationRequest.findUnique({
      where: { id: input.requestId },
      select: { id: true, listingId: true, status: true },
    });
    if (!request || request.listingId !== listing.id) {
      return { ok: false, error: "That visit request does not belong to this listing." };
    }
    if (request.status !== "REQUESTED") {
      return { ok: false, error: "That visit request is already closed." };
    }
  }

  const active = await db.listingVerification.findFirst({
    where: {
      listingId: listing.id,
      level: "PHYSICALLY",
      expiresAt: { gt: now },
    },
    select: { id: true },
  });
  if (active) return { ok: false, error: "This listing already has an active physical verification." };

  const keys = (input.evidenceKeys ?? [])
    .map((key) => key.trim().slice(0, 300))
    .filter(Boolean)
    .slice(0, 50);
  const notes = input.visitNotes?.trim().slice(0, 4000) || null;
  const expiresAt = verificationExpiry(input.verifiedAt);

  const created = await db.$transaction(async (tx) => {
    const verification = await tx.listingVerification.create({
      data: {
        listingId: listing.id,
        level: "PHYSICALLY",
        verifiedAt: input.verifiedAt,
        verifiedById: input.actor.id,
        visitNotes: notes,
        evidence: keys.length > 0 ? { storageKeys: keys } : undefined,
        expiresAt,
      },
      select: { id: true },
    });
    if (request) {
      await tx.verificationRequest.update({
        where: { id: request.id },
        data: { status: "COMPLETED", completedAt: now },
      });
    }
    return verification;
  });

  await recordAudit({
    actor: input.actor,
    action: "LISTING_PHYSICALLY_VERIFIED",
    entityType: "LISTING",
    entityId: listing.id,
    summary: `Recorded a physical visit for "${listing.title || "Untitled listing"}"`,
    metadata: {
      verificationId: created.id,
      level: "PHYSICALLY",
      verifiedAt: input.verifiedAt.toISOString(),
      expiresAt: expiresAt.toISOString(),
      requestId: request?.id ?? null,
      evidenceCount: keys.length,
    },
    ip: input.ip,
  });
  return { ok: true };
}

export async function declineVerificationRequest(input: {
  actor: ModerateActor;
  requestId: string;
  note?: string | null;
  ip?: string | null;
}): Promise<ModerateResult> {
  const allowed = await requireActiveAdmin(input.actor);
  if (!allowed.ok) return allowed;

  const request = await db.verificationRequest.findUnique({
    where: { id: input.requestId },
    select: {
      id: true,
      listingId: true,
      status: true,
      listing: { select: { title: true } },
    },
  });
  if (!request) return { ok: false, error: "This visit request does not exist." };
  if (request.status !== "REQUESTED") return { ok: false, error: "This visit request is already closed." };

  const note = input.note?.trim().slice(0, 1000) || null;
  await db.verificationRequest.update({
    where: { id: request.id },
    data: { status: "DECLINED", adminNote: note },
  });

  await recordAudit({
    actor: input.actor,
    action: "VERIFICATION_REQUEST_DECLINED",
    entityType: "LISTING",
    entityId: request.listingId,
    summary: `Declined a verification visit request for "${request.listing.title || "Untitled listing"}"`,
    metadata: { requestId: request.id, note },
    ip: input.ip,
  });
  return { ok: true };
}

export async function revokeVerification(input: {
  actor: ModerateActor;
  verificationId: string;
  ip?: string | null;
}): Promise<ModerateResult> {
  const allowed = await requireActiveAdmin(input.actor);
  if (!allowed.ok) return allowed;

  const verification = await db.listingVerification.findUnique({
    where: { id: input.verificationId },
    select: {
      id: true,
      listingId: true,
      level: true,
      expiresAt: true,
      listing: { select: { title: true } },
    },
  });
  if (!verification) return { ok: false, error: "This verification does not exist." };

  const now = new Date();
  await db.listingVerification.update({
    where: { id: verification.id },
    data: { expiresAt: now },
  });

  await recordAudit({
    actor: input.actor,
    action: "LISTING_VERIFICATION_REVOKED",
    entityType: "LISTING",
    entityId: verification.listingId,
    summary: `Removed the ${verification.level.toLowerCase()} verification from "${verification.listing.title || "Untitled listing"}"`,
    metadata: { verificationId: verification.id, previousExpiresAt: verification.expiresAt?.toISOString() ?? null },
    ip: input.ip,
  });
  return { ok: true };
}
