import { describe, expect, it, vi } from "vitest";
import nextConfig from "../next.config";
import { db } from "@/server/db";
import { createTestUser, TEST_PASSWORD, unique } from "./setup";
import type { SessionUser } from "@/server/auth/session-core";
import { verifyPassword } from "@/server/auth/password";
import { GET as exportData } from "@/app/api/account/export/route";
import { closeAccountAction } from "@/app/actions/account";

let currentUser: SessionUser | null = null;
const clearSessionMock = vi.hoisted(() => vi.fn(async () => {}));

vi.mock("@/server/auth/session", () => ({
  getCurrentUser: async () => currentUser,
  clearSession: clearSessionMock,
}));

vi.mock("next/headers", () => ({
  headers: async () => new Headers({ "x-forwarded-for": "127.0.0.1" }),
}));

vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`REDIRECT:${url}`);
  },
}));

function sessionFor(user: {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  role: "SEEKER" | "OWNER" | "AGENT" | "ADMIN";
  agencyName: string | null;
}): SessionUser {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    phone: user.phone,
    role: user.role,
    agencyName: user.agencyName,
    notifyEmail: true,
    notifySms: false,
    notifySavedSearches: true,
    notifyExpiryReminders: true,
    emailVerifiedAt: null,
    phoneVerifiedAt: null,
    secondFactorAt: null,
  };
}

describe("security headers", () => {
  it("sets security headers on every route", async () => {
    const rules = await nextConfig.headers?.();
    const rule = rules?.find((item) => item.source === "/(.*)");
    expect(rule).toBeDefined();
    const headers = Object.fromEntries((rule?.headers ?? []).map((header) => [header.key, header.value]));
    expect(headers["X-Content-Type-Options"]).toBe("nosniff");
    expect(headers["X-Frame-Options"]).toBe("DENY");
    expect(headers["Referrer-Policy"]).toBe("strict-origin-when-cross-origin");
    expect(headers["Permissions-Policy"]).toContain("camera=()");
    expect(headers["Content-Security-Policy"]).toContain("default-src 'self'");
    expect(headers["Content-Security-Policy"]).toContain("frame-ancestors 'none'");
    expect(headers["Content-Security-Policy"]).toContain("https://checkout.razorpay.com");
  });
});

describe("account data export", () => {
  it("refuses a signed-out download", async () => {
    currentUser = null;
    const res = await exportData();
    expect(res.status).toBe(401);
  });

  it("returns the user's own data as a JSON attachment without secrets", async () => {
    const stamp = unique("export");
    const email = `test-${stamp}@example.com`;
    const user = await createTestUser({ role: "OWNER", email });
    const stored = await db.user.findUniqueOrThrow({ where: { id: user.id } });
    const listing = await db.listing.create({
      data: { ownerId: user.id, title: `Test export home ${stamp}`, status: "PUBLISHED" },
    });
    const search = await db.savedSearch.create({
      data: { userId: user.id, name: `Test saved ${stamp}`, filters: JSON.stringify({ type: "rent" }) },
    });

    try {
      currentUser = sessionFor(user);
      const res = await exportData();
      expect(res.status).toBe(200);
      expect(res.headers.get("Content-Type")).toContain("application/json");
      expect(res.headers.get("Content-Disposition")).toContain("attachment");
      expect(res.headers.get("Cache-Control")).toBe("no-store");

      const body = (await res.json()) as {
        account: { email: string; closedAt: string | null };
        listings: { id: string }[];
        savedSearches: { id: string }[];
      };
      expect(body.account.email).toBe(email);
      expect(body.account.closedAt).toBeNull();
      expect(body.listings.some((row) => row.id === listing.id)).toBe(true);
      expect(body.savedSearches.some((row) => row.id === search.id)).toBe(true);
      const text = JSON.stringify(body);
      expect(text).not.toContain("passwordHash");
      expect(text).not.toContain(stored.passwordHash);
      expect(text).not.toContain("tokenHash");
      expect(text).not.toContain("secret");
    } finally {
      currentUser = null;
      await db.auditEvent.deleteMany({ where: { entityId: user.id } });
      await db.rateLimitHit.deleteMany({ where: { bucket: `data-export:${user.id}` } });
      await db.user.delete({ where: { id: user.id } });
    }
  });
});

describe("account closure", () => {
  it("anonymises the account, closes listings and removes sessions", async () => {
    const stamp = unique("close");
    const email = `test-${stamp}@example.com`;
    const phone = `9${String(Date.now()).slice(-9)}`;
    const user = await createTestUser({ role: "OWNER", email, phone });
    const listing = await db.listing.create({
      data: {
        ownerId: user.id,
        title: `Test closing home ${stamp}`,
        status: "PUBLISHED",
        featured: true,
        featuredUntil: new Date(Date.now() + 24 * 60 * 60 * 1000),
      },
    });
    await db.savedSearch.create({
      data: { userId: user.id, name: "Test saved search", filters: JSON.stringify({ type: "buy" }) },
    });
    await db.favorites.create({ data: { userId: user.id, listingId: listing.id } });
    await db.session.create({
      data: { userId: user.id, tokenHash: `test-session-${stamp}`, expiresAt: new Date(Date.now() + 1000) },
    });

    try {
      currentUser = sessionFor(user);
      const form = new FormData();
      form.set("password", TEST_PASSWORD);
      form.set("confirm", "on");

      await expect(closeAccountAction({}, form)).rejects.toThrow("REDIRECT:/?closed=1");
      expect(clearSessionMock).toHaveBeenCalled();

      const after = await db.user.findUniqueOrThrow({ where: { id: user.id } });
      expect(after.status).toBe("CLOSED");
      expect(after.name).toBe("Closed account");
      expect(after.email).toBeNull();
      expect(after.phone).toBeNull();
      expect(after.agencyName).toBeNull();
      expect(after.closedAt).not.toBeNull();
      expect(after.notifyEmail).toBe(false);
      expect(await verifyPassword(TEST_PASSWORD, after.passwordHash)).toBe(false);

      const closedListing = await db.listing.findUniqueOrThrow({ where: { id: listing.id } });
      expect(closedListing.status).toBe("CLOSED");
      expect(closedListing.featured).toBe(false);
      expect(closedListing.featuredUntil).toBeNull();
      const history = await db.listingStatusHistory.findFirst({
        where: { listingId: listing.id, toStatus: "CLOSED" },
      });
      expect(history?.reason).toBe("Account closed by the owner.");

      expect(await db.savedSearch.count({ where: { userId: user.id } })).toBe(0);
      expect(await db.favorites.count({ where: { userId: user.id } })).toBe(0);
      expect(await db.session.count({ where: { userId: user.id } })).toBe(0);

      const audit = await db.auditEvent.findFirst({ where: { entityId: user.id, action: "ACCOUNT_CLOSED" } });
      expect(audit?.actorEmail).toBe(email);
    } finally {
      currentUser = null;
      await db.auditEvent.deleteMany({ where: { OR: [{ entityId: user.id }, { actorEmail: email }] } });
      await db.rateLimitHit.deleteMany({ where: { bucket: `close-account:${user.id}` } });
      await db.user.delete({ where: { id: user.id } });
    }
  });
});
