import { describe, expect, it } from "vitest";
import { db } from "@/server/db";
import {
  LISTING_VALIDITY_DAYS,
  allowedMoves,
  canTransition,
  changeStatus,
  isMaterialChange,
  TRANSITIONS,
} from "@/server/listings/status";
import { createTestUser } from "./setup";

async function makeListing(ownerId: string, status: Parameters<typeof db.listing.create>[0]["data"]["status"] = "DRAFT") {
  return db.listing.create({
    data: {
      ownerId,
      transactionType: "BUY",
      title: "3 BHK apartment with parking",
      description: "A quiet flat close to the market and the school, with covered parking and a lift.",
      price: 12500000,
      areaValue: 1240,
      areaType: "CARPET",
      areaUnit: "SQ_FT",
      status,
    },
  });
}

describe("state machine rules", () => {
  it("lets an owner submit a draft", () => {
    expect(canTransition("DRAFT", "PENDING_REVIEW", "OWNER")).toEqual({ ok: true });
  });

  it("does not let an owner publish directly", () => {
    expect(canTransition("DRAFT", "PUBLISHED", "OWNER").ok).toBe(false);
    expect(canTransition("PENDING_REVIEW", "PUBLISHED", "OWNER").ok).toBe(false);
  });

  it("lets an admin publish and rejects without a reason", () => {
    expect(canTransition("PENDING_REVIEW", "PUBLISHED", "ADMIN")).toEqual({ ok: true });
    expect(canTransition("PENDING_REVIEW", "REJECTED", "ADMIN")).toMatchObject({
      ok: false,
      code: "REASON_REQUIRED",
    });
    expect(canTransition("PENDING_REVIEW", "REJECTED", "ADMIN", { reason: "Duplicate listing" })).toEqual({
      ok: true,
    });
  });

  it("only sends a live listing back to review on a material change", () => {
    expect(canTransition("PUBLISHED", "PENDING_REVIEW", "OWNER").ok).toBe(false);
    expect(canTransition("PUBLISHED", "PENDING_REVIEW", "SYSTEM")).toMatchObject({
      ok: false,
      code: "MATERIAL_CHANGE_REQUIRED",
    });
    expect(
      canTransition("PUBLISHED", "PENDING_REVIEW", "SYSTEM", { materialChange: true }),
    ).toEqual({ ok: true });
  });

  it("blocks moves that are not in the table", () => {
    expect(canTransition("DRAFT", "CLOSED", "OWNER").ok).toBe(false);
    expect(canTransition("CLOSED", "PUBLISHED", "ADMIN").ok).toBe(false);
    expect(canTransition("REJECTED", "DRAFT", "OWNER").ok).toBe(false);
  });

  it("lists the moves an owner can make from each state", () => {
    expect(allowedMoves("DRAFT", "OWNER")).toEqual(["PENDING_REVIEW"]);
    expect(allowedMoves("PUBLISHED", "OWNER").sort()).toEqual(["CLOSED", "PAUSED"]);
    expect(allowedMoves("PENDING_REVIEW", "OWNER")).toEqual([]);
  });

  it("has no duplicate doors", () => {
    const keys = TRANSITIONS.map((rule) => `${rule.from}>${rule.to}>${rule.actor}`);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it("treats price, place, type and area as material", () => {
    const before = { price: 100, cityId: "a", localityId: "b", propertyTypeId: "c", areaValue: 900, areaType: "CARPET", areaUnit: "SQ_FT" };
    expect(isMaterialChange(before, { ...before, title: "New title" })).toBe(false);
    expect(isMaterialChange(before, { ...before, price: 200 })).toBe(true);
    expect(isMaterialChange(before, { ...before, localityId: "z" })).toBe(true);
  });
});

describe("changeStatus against the database", () => {
  it("submits a draft and sets no expiry yet", async () => {
    const user = await createTestUser();
    const listing = await makeListing(user.id);

    const result = await changeStatus({
      listingId: listing.id,
      actorId: user.id,
      actorRole: "OWNER",
      to: "PENDING_REVIEW",
    });

    expect(result).toEqual({ ok: true, status: "PENDING_REVIEW" });
    const after = await db.listing.findUniqueOrThrow({ where: { id: listing.id } });
    expect(after.status).toBe("PENDING_REVIEW");
    expect(after.expiresAt).toBeNull();
  });

  it("sets a 60 day expiry when an admin publishes", async () => {
    const owner = await createTestUser();
    const admin = await createTestUser({ role: "ADMIN" });
    const listing = await makeListing(owner.id, "PENDING_REVIEW");
    const now = new Date();

    await changeStatus({
      listingId: listing.id,
      actorId: admin.id,
      actorRole: "ADMIN",
      to: "PUBLISHED",
      now,
    });

    const after = await db.listing.findUniqueOrThrow({ where: { id: listing.id } });
    expect(after.status).toBe("PUBLISHED");
    expect(after.publishedAt?.getTime()).toBe(now.getTime());
    expect(after.expiresAt?.getTime()).toBe(
      now.getTime() + LISTING_VALIDITY_DAYS * 24 * 60 * 60 * 1000,
    );
  });

  it("hides another owner's listing", async () => {
    const owner = await createTestUser();
    const stranger = await createTestUser();
    const listing = await makeListing(owner.id);

    const result = await changeStatus({
      listingId: listing.id,
      actorId: stranger.id,
      actorRole: "OWNER",
      to: "PENDING_REVIEW",
    });

    expect(result).toMatchObject({ ok: false, code: "NOT_FOUND" });
    const after = await db.listing.findUniqueOrThrow({ where: { id: listing.id } });
    expect(after.status).toBe("DRAFT");
  });

  it("sends a live listing back to review on a material edit by the owner", async () => {
    const owner = await createTestUser();
    const admin = await createTestUser({ role: "ADMIN" });
    const listing = await makeListing(owner.id, "PENDING_REVIEW");
    await changeStatus({ listingId: listing.id, actorId: admin.id, actorRole: "ADMIN", to: "PUBLISHED" });

    const moved = await changeStatus({
      listingId: listing.id,
      actorId: owner.id,
      actorRole: "OWNER",
      to: "PENDING_REVIEW",
      materialChange: true,
      asSystem: true,
    });

    expect(moved).toEqual({ ok: true, status: "PENDING_REVIEW" });
    const after = await db.listing.findUniqueOrThrow({ where: { id: listing.id } });
    expect(after.expiresAt).toBeNull();
  });

  it("refuses a second move from a stale state", async () => {
    const user = await createTestUser();
    const listing = await makeListing(user.id);
    await changeStatus({ listingId: listing.id, actorId: user.id, actorRole: "OWNER", to: "PENDING_REVIEW" });

    const again = await changeStatus({
      listingId: listing.id,
      actorId: user.id,
      actorRole: "OWNER",
      to: "PENDING_REVIEW",
    });
    expect(again.ok).toBe(false);
  });

  it("refuses an unknown listing", async () => {
    const user = await createTestUser();
    const result = await changeStatus({
      listingId: "does-not-exist",
      actorId: user.id,
      actorRole: "OWNER",
      to: "PENDING_REVIEW",
    });
    expect(result).toMatchObject({ ok: false, code: "NOT_FOUND" });
  });
});
