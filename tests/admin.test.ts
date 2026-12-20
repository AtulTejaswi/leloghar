import { describe, expect, it } from "vitest";
import { db } from "@/server/db";
import { adminGate } from "@/server/admin/gate";
import {
  decideListing,
  reviewAgentApplication,
  reviewReport,
  setUserStatus,
  suspendListing,
  restoreListing,
} from "@/server/admin/moderate";
import { changeStatus } from "@/server/listings/status";
import type { SessionUser } from "@/server/auth/session-core";
import { createTestUser } from "./setup";

function fakeSession(overrides: Partial<SessionUser>): SessionUser {
  return {
    id: "someone",
    name: "Someone",
    email: "test-someone@example.com",
    phone: null,
    role: "ADMIN",
    agencyName: null,
    notifyEmail: false,
    notifySms: false,
    notifySavedSearches: false,
    notifyExpiryReminders: false,
    emailVerifiedAt: null,
    phoneVerifiedAt: null,
    secondFactorAt: new Date(),
    ...overrides,
  };
}

async function makeListing(ownerId: string, status: "DRAFT" | "PENDING_REVIEW" | "PUBLISHED" | "SUSPENDED" = "PENDING_REVIEW") {
  return db.listing.create({
    data: {
      ownerId,
      transactionType: "BUY",
      title: "2 BHK in Kothrud near the market",
      description: "Second floor, lift, covered parking, walking distance to the bus stop.",
      price: 8200000,
      areaValue: 980,
      areaType: "CARPET",
      areaUnit: "SQ_FT",
      status,
    },
  });
}

describe("admin gate", () => {
  it("sends a guest to login", () => {
    expect(adminGate(null)).toBe("LOGIN");
  });

  it("hides the area from a non-admin", () => {
    expect(adminGate(fakeSession({ role: "OWNER" }))).toBe("FORBIDDEN");
    expect(adminGate(fakeSession({ role: "SEEKER" }))).toBe("FORBIDDEN");
  });

  it("asks an admin for the second factor", () => {
    expect(adminGate(fakeSession({ secondFactorAt: null }))).toBe("SECOND_FACTOR");
    expect(adminGate(fakeSession({}))).toBe("OK");
  });
});

describe("status history", () => {
  it("writes one row for every move, with the actor and the reason", async () => {
    const owner = await createTestUser({ role: "OWNER" });
    const admin = await createTestUser({ role: "ADMIN" });
    const listing = await makeListing(owner.id, "DRAFT");

    await changeStatus({ listingId: listing.id, actorId: owner.id, actorRole: "OWNER", to: "PENDING_REVIEW" });
    await changeStatus({
      listingId: listing.id,
      actorId: admin.id,
      actorRole: "ADMIN",
      to: "NEEDS_CHANGES",
      reason: "Price looks wrong for this area",
    });

    const rows = await db.listingStatusHistory.findMany({
      where: { listingId: listing.id },
      orderBy: { createdAt: "asc" },
    });

    expect(rows).toHaveLength(2);
    expect(rows[0]).toMatchObject({ fromStatus: "DRAFT", toStatus: "PENDING_REVIEW", actorRole: "OWNER" });
    expect(rows[1]).toMatchObject({
      fromStatus: "PENDING_REVIEW",
      toStatus: "NEEDS_CHANGES",
      actorRole: "ADMIN",
      actorId: admin.id,
      reason: "Price looks wrong for this area",
    });
  });

  it("records a system move with no person behind it", async () => {
    const owner = await createTestUser({ role: "OWNER" });
    const listing = await makeListing(owner.id, "PUBLISHED");

    await changeStatus({
      listingId: listing.id,
      actorId: owner.id,
      actorRole: "OWNER",
      to: "PENDING_REVIEW",
      materialChange: true,
      asSystem: true,
    });

    const row = await db.listingStatusHistory.findFirstOrThrow({ where: { listingId: listing.id } });
    expect(row.actorId).toBeNull();
    expect(row.actorRole).toBe("SYSTEM");
  });
});

describe("moderation decisions", () => {
  it("publishes a listing and writes an audit entry", async () => {
    const owner = await createTestUser({ role: "OWNER" });
    const admin = await createTestUser({ role: "ADMIN" });
    const listing = await makeListing(owner.id);

    const result = await decideListing({
      actor: { id: admin.id, email: admin.email },
      listingId: listing.id,
      decision: "approve",
    });

    expect(result).toEqual({ ok: true });
    const after = await db.listing.findUniqueOrThrow({ where: { id: listing.id } });
    expect(after.status).toBe("PUBLISHED");
    expect(after.expiresAt).not.toBeNull();

    const audit = await db.auditEvent.findFirst({
      where: { entityId: listing.id, action: "LISTING_PUBLISHED" },
    });
    expect(audit).not.toBeNull();
    expect(audit?.actorEmail).toBe(admin.email);
  });

  it("refuses a rejection with no reason", async () => {
    const owner = await createTestUser({ role: "OWNER" });
    const admin = await createTestUser({ role: "ADMIN" });
    const listing = await makeListing(owner.id);

    const result = await decideListing({
      actor: { id: admin.id, email: admin.email },
      listingId: listing.id,
      decision: "reject",
      reasonCode: null,
      reasonText: "   ",
    });

    expect(result.ok).toBe(false);
    const after = await db.listing.findUniqueOrThrow({ where: { id: listing.id } });
    expect(after.status).toBe("PENDING_REVIEW");
  });

  it("keeps the picked reason and the free text together", async () => {
    const owner = await createTestUser({ role: "OWNER" });
    const admin = await createTestUser({ role: "ADMIN" });
    const listing = await makeListing(owner.id);

    await decideListing({
      actor: { id: admin.id, email: admin.email },
      listingId: listing.id,
      decision: "changes",
      reasonCode: "PRICE_WRONG",
      reasonText: "The rent looks too low for Baner.",
    });

    const row = await db.listingStatusHistory.findFirstOrThrow({
      where: { listingId: listing.id, toStatus: "NEEDS_CHANGES" },
    });
    expect(row.reason).toBe("Price looks wrong or misleading. The rent looks too low for Baner.");
  });

  it("refuses an action from a user who is not an admin", async () => {
    const owner = await createTestUser({ role: "OWNER" });
    const admin = await createTestUser({ role: "ADMIN" });
    const listing = await makeListing(owner.id);

    const result = await decideListing({
      actor: { id: owner.id, email: owner.email },
      listingId: listing.id,
      decision: "approve",
    });

    expect(result.ok).toBe(false);
    const after = await db.listing.findUniqueOrThrow({ where: { id: listing.id } });
    expect(after.status).toBe("PENDING_REVIEW");
    // The admin fixture is unused; it only proves a real admin exists in the same database.
    expect(admin.id).toBeTruthy();
  });

  it("suspends and restores with a reason", async () => {
    const owner = await createTestUser({ role: "OWNER" });
    const admin = await createTestUser({ role: "ADMIN" });
    const listing = await makeListing(owner.id, "PUBLISHED");
    const actor = { id: admin.id, email: admin.email };

    expect((await suspendListing({ actor, listingId: listing.id })).ok).toBe(false);
    expect((await suspendListing({ actor, listingId: listing.id, reasonCode: "SPAM" })).ok).toBe(true);
    expect((await db.listing.findUniqueOrThrow({ where: { id: listing.id } })).status).toBe("SUSPENDED");

    expect((await restoreListing({ actor, listingId: listing.id })).ok).toBe(true);
    expect((await db.listing.findUniqueOrThrow({ where: { id: listing.id } })).status).toBe("PUBLISHED");
  });
});

describe("users", () => {
  it("ends every session when a user is suspended", async () => {
    const admin = await createTestUser({ role: "ADMIN" });
    const user = await createTestUser({ role: "OWNER" });
    await db.session.create({
      data: { tokenHash: `test-${user.id}`, userId: user.id, expiresAt: new Date(Date.now() + 86_400_000) },
    });

    const result = await setUserStatus({
      actor: { id: admin.id, email: admin.email },
      userId: user.id,
      suspend: true,
      reasonText: "Repeated spam listings",
    });

    expect(result).toEqual({ ok: true });
    expect((await db.user.findUniqueOrThrow({ where: { id: user.id } })).status).toBe("SUSPENDED");
    expect(await db.session.count({ where: { userId: user.id } })).toBe(0);
  });

  it("does not let an admin suspend another admin", async () => {
    const admin = await createTestUser({ role: "ADMIN" });
    const other = await createTestUser({ role: "ADMIN" });

    const result = await setUserStatus({
      actor: { id: admin.id, email: admin.email },
      userId: other.id,
      suspend: true,
      reasonText: "Testing",
    });
    expect(result.ok).toBe(false);
  });
});

describe("reports and agent requests", () => {
  it("needs a written outcome to resolve a report", async () => {
    const owner = await createTestUser({ role: "OWNER" });
    const admin = await createTestUser({ role: "ADMIN" });
    const reporter = await createTestUser();
    const listing = await makeListing(owner.id, "PUBLISHED");
    const report = await db.report.create({
      data: { listingId: listing.id, reporterId: reporter.id, reason: "WRONG_INFO", comment: "Price is wrong." },
    });

    const refused = await reviewReport({
      actor: { id: admin.id, email: admin.email },
      reportId: report.id,
      status: "RESOLVED",
    });
    expect(refused.ok).toBe(false);

    const done = await reviewReport({
      actor: { id: admin.id, email: admin.email },
      reportId: report.id,
      status: "RESOLVED",
      outcome: "The price was wrong and the owner fixed it.",
    });
    expect(done).toEqual({ ok: true });
    expect((await db.report.findUniqueOrThrow({ where: { id: report.id } })).status).toBe("RESOLVED");
  });

  it("grants the agent role only on approval", async () => {
    const admin = await createTestUser({ role: "ADMIN" });
    const applicant = await createTestUser({ role: "OWNER" });
    const application = await db.agentApplication.create({
      data: { userId: applicant.id, agencyName: "Kothrud Homes", contactNote: "Two years in Kothrud." },
    });

    const result = await reviewAgentApplication({
      actor: { id: admin.id, email: admin.email },
      applicationId: application.id,
      approve: true,
    });

    expect(result).toEqual({ ok: true });
    const after = await db.user.findUniqueOrThrow({ where: { id: applicant.id } });
    expect(after.role).toBe("AGENT");
    expect(after.agencyName).toBe("Kothrud Homes");
  });
});
