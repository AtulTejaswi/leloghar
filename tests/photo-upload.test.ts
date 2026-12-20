import { describe, expect, it, vi } from "vitest";
import { db } from "@/server/db";
import { createTestUser } from "./setup";
import { POST as presignPOST } from "@/app/api/uploads/presign/route";
import { POST as photosPOST } from "@/app/api/listings/[id]/photos/route";
import type { ListingStatus } from "@prisma/client";
import type { SessionUser } from "@/server/auth/session-core";

// Mock session to return a test user (null means signed out).
let testUser: SessionUser | null = null;
vi.mock("@/server/auth/session", () => ({
  getCurrentUser: async () => testUser,
  beginSession: async () => {},
  clearSession: async () => {},
}));

async function makeListing(ownerId: string, status: ListingStatus = "DRAFT") {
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

describe("photo upload API", () => {
  it("presign returns 401 when not authenticated", async () => {
    // Without a user, requireUserOrNull returns null, leading to 401.
    const req = new Request("http://localhost/api/uploads/presign", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ listingId: "fake", contentType: "image/jpeg", size: 1000 }),
    });
    testUser = null;
    const res = await presignPOST(req);
    expect(res.status).toBe(401);
  });

  it("photos finish returns 401 when not authenticated", async () => {
    testUser = null;
    const user = await createTestUser();
    const listing = await makeListing(user.id);
    const req = new Request(`http://localhost/api/listings/${listing.id}/photos`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ key: `listings/${listing.id}/tmp-123`, contentType: "image/jpeg" }),
    });
    const res = await photosPOST(req, { params: Promise.resolve({ id: listing.id }) });
    expect(res.status).toBe(401);
  });
});
