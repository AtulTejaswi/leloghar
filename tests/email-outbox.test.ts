import { afterEach, describe, expect, it, vi } from "vitest";
import { db } from "@/server/db";
import { createTestUser, unique } from "./setup";
import { enqueueEmail, processEmailQueue } from "@/server/email-outbox";
import { createEnquiryAction } from "@/app/actions/enquiries";
import { runExpiryReminderJob } from "@/server/jobs/expiry-reminders";
import { runSavedSearchJob } from "@/server/jobs/saved-searches";
import {
  applyUnsubscribeToken,
  readUnsubscribeToken,
  signUnsubscribeToken,
} from "@/server/unsubscribe";

const DAY_MS = 24 * 60 * 60 * 1000;

const sendEmailMock = vi.hoisted(() => vi.fn());
vi.mock("@/server/email", () => ({ sendEmail: sendEmailMock }));

let currentUser: {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  role: "SEEKER" | "OWNER" | "AGENT" | "ADMIN";
  agencyName: string | null;
  notifyEmail: boolean;
  notifySms: boolean;
  notifySavedSearches: boolean;
  notifyExpiryReminders: boolean;
  emailVerifiedAt: Date | null;
  phoneVerifiedAt: Date | null;
  secondFactorAt: Date | null;
} | null = null;

vi.mock("@/server/auth/session", () => ({
  getCurrentUser: async () => currentUser,
  beginSession: async () => {},
  clearSession: async () => {},
}));

afterEach(() => {
  sendEmailMock.mockReset();
  currentUser = null;
});

describe("email outbox", () => {
  it("keeps a failed email and retries it later with backoff", async () => {
    const stamp = unique("outbox");
    const email = `test-${stamp}@example.com`;
    const user = await createTestUser({ email });
    const dedupeKey = `test-retry-${stamp}`;
    try {
      sendEmailMock.mockResolvedValueOnce({ ok: false, error: "mail server down" });
      const row = await enqueueEmail({
        toEmail: email,
        userId: user.id,
        subject: "Test retry",
        text: "Hello",
        kind: "SAVED_SEARCH",
        unsubscribeScope: "saved-searches",
        dedupeKey,
        maxAttempts: 3,
      });

      // The same dedupe key does not create a second row.
      const copy = await enqueueEmail({
        toEmail: email,
        subject: "Test retry",
        text: "Hello",
        kind: "SAVED_SEARCH",
        dedupeKey,
      });
      expect(copy.id).toBe(row.id);

      const now = new Date();
      await processEmailQueue({ now });
      const first = await db.emailOutbox.findUniqueOrThrow({ where: { id: row.id } });
      expect(first.status).toBe("PENDING");
      expect(first.attempts).toBe(1);
      expect(first.lastError).toContain("mail server down");
      expect(first.nextAttemptAt.getTime()).toBeGreaterThan(now.getTime());

      const headers = sendEmailMock.mock.calls[0]?.[0]?.headers as Record<string, string> | undefined;
      expect(headers?.["List-Unsubscribe-Post"]).toBe("List-Unsubscribe=One-Click");
      expect(headers?.["List-Unsubscribe"]).toContain("/api/unsubscribe?token=");

      sendEmailMock.mockResolvedValueOnce({ ok: true });
      await processEmailQueue({ now: new Date(first.nextAttemptAt.getTime() + 1000) });
      const second = await db.emailOutbox.findUniqueOrThrow({ where: { id: row.id } });
      expect(second.status).toBe("SENT");
      expect(second.attempts).toBe(2);
      expect(second.sentAt).not.toBeNull();
    } finally {
      await db.emailOutbox.deleteMany({ where: { toEmail: email } });
      await db.user.delete({ where: { id: user.id } });
    }
  });

  it("turns an email FAILED after the last attempt", async () => {
    const stamp = unique("outbox-fail");
    const email = `test-${stamp}@example.com`;
    let id = "";
    try {
      sendEmailMock.mockResolvedValue({ ok: false, error: "permanent failure" });
      const row = await enqueueEmail({
        toEmail: email,
        subject: "Will fail",
        text: "Hello",
        kind: "ENQUIRY",
        dedupeKey: `test-fail-${stamp}`,
        maxAttempts: 1,
      });
      id = row.id;
      await processEmailQueue({ now: new Date() });
      const after = await db.emailOutbox.findUniqueOrThrow({ where: { id } });
      expect(after.status).toBe("FAILED");
      expect(after.attempts).toBe(1);
    } finally {
      if (id) await db.emailOutbox.deleteMany({ where: { id } });
    }
  });
});

describe("lead notification email", () => {
  it("queues and sends an enquiry email to the listing owner", async () => {
    const stamp = unique("enquiry");
    const ownerEmail = `test-owner-${stamp}@example.com`;
    const owner = await createTestUser({ email: ownerEmail, role: "OWNER" });
    const seeker = await createTestUser({ email: `test-seeker-${stamp}@example.com` });
    const listing = await db.listing.create({
      data: {
        ownerId: owner.id,
        title: `Test home ${stamp}`,
        status: "PUBLISHED",
        transactionType: "RENT",
        price: 25000,
        pricePeriod: "MONTH",
      },
    });

    try {
      sendEmailMock.mockResolvedValue({ ok: true });
      currentUser = {
        id: seeker.id,
        name: seeker.name,
        email: seeker.email,
        phone: null,
        role: "SEEKER",
        agencyName: null,
        notifyEmail: true,
        notifySms: false,
        notifySavedSearches: true,
        notifyExpiryReminders: true,
        emailVerifiedAt: null,
        phoneVerifiedAt: null,
        secondFactorAt: null,
      };

      const form = new FormData();
      form.set("listingId", listing.id);
      form.set("name", "Test Seeker");
      form.set("phone", "9876543210");
      form.set("message", "I want to visit this home this weekend.");
      form.set("consent", "on");

      const result = await createEnquiryAction({}, form);
      expect(result.ok).toBe(true);

      const row = await db.emailOutbox.findFirst({ where: { toEmail: ownerEmail, kind: "ENQUIRY" } });
      expect(row).not.toBeNull();
      expect(row?.status).toBe("SENT");
      expect(row?.subject).toContain("New enquiry");
      expect(row?.subject).toContain(listing.title);
      expect(row?.text).toContain("Test Seeker");
      expect(row?.text).toContain("9876543210");
      expect(row?.text).toContain("I want to visit this home this weekend.");
      expect(row?.text).toContain("/dashboard/leads");
      expect(row?.text).toContain("/unsubscribe/");
    } finally {
      await db.emailOutbox.deleteMany({ where: { toEmail: ownerEmail } });
      await db.enquiry.deleteMany({ where: { seekerId: seeker.id } });
      await db.rateLimitHit.deleteMany({ where: { bucket: `enquiry:${seeker.id}` } });
      await db.listing.deleteMany({ where: { id: listing.id } });
      await db.user.deleteMany({ where: { id: { in: [owner.id, seeker.id] } } });
    }
  });

  it("does not email an owner who turned off listing emails", async () => {
    const stamp = unique("enquiry-off");
    const ownerEmail = `test-owner-${stamp}@example.com`;
    const owner = await createTestUser({ email: ownerEmail, role: "OWNER" });
    const seeker = await createTestUser({ email: `test-seeker-${stamp}@example.com` });
    await db.user.update({ where: { id: owner.id }, data: { notifyEmail: false } });
    const listing = await db.listing.create({
      data: {
        ownerId: owner.id,
        title: `Test home ${stamp}`,
        status: "PUBLISHED",
        transactionType: "RENT",
        price: 25000,
        pricePeriod: "MONTH",
      },
    });

    try {
      sendEmailMock.mockResolvedValue({ ok: true });
      currentUser = {
        id: seeker.id,
        name: seeker.name,
        email: seeker.email,
        phone: null,
        role: "SEEKER",
        agencyName: null,
        notifyEmail: true,
        notifySms: false,
        notifySavedSearches: true,
        notifyExpiryReminders: true,
        emailVerifiedAt: null,
        phoneVerifiedAt: null,
        secondFactorAt: null,
      };

      const form = new FormData();
      form.set("listingId", listing.id);
      form.set("name", "Test Seeker");
      form.set("phone", "9876543210");
      form.set("message", "I want to visit this home this weekend.");
      form.set("consent", "on");

      const result = await createEnquiryAction({}, form);
      expect(result.ok).toBe(true);
      const rows = await db.emailOutbox.findMany({ where: { toEmail: ownerEmail } });
      expect(rows).toHaveLength(0);
    } finally {
      await db.emailOutbox.deleteMany({ where: { toEmail: ownerEmail } });
      await db.enquiry.deleteMany({ where: { seekerId: seeker.id } });
      await db.rateLimitHit.deleteMany({ where: { bucket: `enquiry:${seeker.id}` } });
      await db.listing.deleteMany({ where: { id: listing.id } });
      await db.user.deleteMany({ where: { id: { in: [owner.id, seeker.id] } } });
    }
  });
});

describe("scheduled email jobs", () => {
  it("queues one expiry reminder per listing and skips duplicates", async () => {
    const stamp = unique("expiry");
    const email = `test-${stamp}@example.com`;
    const owner = await createTestUser({ email });
    const now = new Date();
    const expiresAt = new Date(now.getTime() + 5 * DAY_MS);
    const listing = await db.listing.create({
      data: {
        ownerId: owner.id,
        title: `Test expiring ${stamp}`,
        status: "PUBLISHED",
        publishedAt: new Date(now.getTime() - 55 * DAY_MS),
        expiresAt,
      },
    });

    try {
      const first = await runExpiryReminderJob(now);
      expect(first.queued).toBeGreaterThanOrEqual(1);
      const row = await db.emailOutbox.findFirst({ where: { toEmail: email, kind: "EXPIRY_REMINDER" } });
      expect(row).not.toBeNull();
      expect(row?.status).toBe("PENDING");
      expect(row?.subject).toContain("expires in");
      expect(row?.text).toContain(listing.title);
      expect(row?.text).toContain("/dashboard");
      expect(row?.text).toContain("/unsubscribe/");

      const countBefore = await db.emailOutbox.count({ where: { toEmail: email } });
      const second = await runExpiryReminderJob(now);
      expect(second.skipped).toBeGreaterThanOrEqual(1);
      const countAfter = await db.emailOutbox.count({ where: { toEmail: email } });
      expect(countAfter).toBe(countBefore);
    } finally {
      await db.emailOutbox.deleteMany({ where: { toEmail: email } });
      await db.listing.deleteMany({ where: { id: listing.id } });
      await db.user.delete({ where: { id: owner.id } });
    }
  });

  it("sends saved-search alerts only for new matching homes", async () => {
    const stamp = unique("saved");
    const email = `test-${stamp}@example.com`;
    const user = await createTestUser({ email });
    const now = new Date();
    let city = await db.city.findUnique({ where: { name: "Pune" } });
    let createdCity = false;
    if (!city) {
      city = await db.city.create({ data: { name: "Pune", slug: "pune", state: "Maharashtra" } });
      createdCity = true;
    }
    const listing = await db.listing.create({
      data: {
        ownerId: user.id,
        cityId: city.id,
        title: `Test saved home ${stamp}`,
        status: "PUBLISHED",
        transactionType: "RENT",
        publishedAt: now,
        price: 25000,
        pricePeriod: "MONTH",
      },
    });
    const search = await db.savedSearch.create({
      data: {
        userId: user.id,
        name: `Test search ${stamp}`,
        filters: JSON.stringify({ type: "rent" }),
        lastRunAt: new Date(now.getTime() - 60 * 1000),
      },
    });

    try {
      const first = await runSavedSearchJob(now);
      expect(first.queued).toBeGreaterThanOrEqual(1);
      const row = await db.emailOutbox.findFirst({
        where: { toEmail: email, kind: "SAVED_SEARCH", userId: user.id },
      });
      expect(row).not.toBeNull();
      expect(row?.subject).toContain("new home");
      expect(row?.text).toContain(listing.title);
      expect(row?.text).toContain("/search?");
      expect(row?.text).toContain("/unsubscribe/");

      const updated = await db.savedSearch.findUniqueOrThrow({ where: { id: search.id } });
      expect(updated.lastRunAt?.getTime()).toBe(now.getTime());

      await runSavedSearchJob(new Date(now.getTime() + 60 * 1000));
      const rows = await db.emailOutbox.findMany({ where: { toEmail: email, kind: "SAVED_SEARCH" } });
      expect(rows).toHaveLength(1);
    } finally {
      await db.emailOutbox.deleteMany({ where: { toEmail: email } });
      await db.listing.deleteMany({ where: { id: listing.id } });
      await db.user.delete({ where: { id: user.id } });
      if (createdCity) await db.city.deleteMany({ where: { id: city.id } });
    }
  });
});

describe("unsubscribe links", () => {
  it("verifies a signed token and turns off only that email type", async () => {
    const stamp = unique("unsub");
    const email = `test-${stamp}@example.com`;
    const user = await createTestUser({ email });
    try {
      const token = signUnsubscribeToken(user.id, "saved-searches");
      expect(readUnsubscribeToken(token)).toEqual({ userId: user.id, scope: "saved-searches" });
      expect(readUnsubscribeToken("not-a-valid-token")).toBeNull();
      expect((await applyUnsubscribeToken("not-a-valid-token")).ok).toBe(false);

      const result = await applyUnsubscribeToken(token);
      expect(result.ok).toBe(true);
      const after = await db.user.findUniqueOrThrow({ where: { id: user.id } });
      expect(after.notifySavedSearches).toBe(false);
      expect(after.notifyEmail).toBe(true);
      expect(after.notifyExpiryReminders).toBe(true);

      await applyUnsubscribeToken(signUnsubscribeToken(user.id, "expiry-reminders"));
      await applyUnsubscribeToken(signUnsubscribeToken(user.id, "listing-emails"));
      const final = await db.user.findUniqueOrThrow({ where: { id: user.id } });
      expect(final.notifyExpiryReminders).toBe(false);
      expect(final.notifyEmail).toBe(false);
    } finally {
      await db.user.delete({ where: { id: user.id } });
    }
  });
});
