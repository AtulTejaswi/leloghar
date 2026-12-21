import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { createHmac } from "node:crypto";
import { db } from "@/server/db";
import { GET as getPlans, POST as createOrder } from "@/app/api/payments/route";
import { GET as getPayment } from "@/app/api/payments/[id]/route";
import { POST as webhook } from "@/app/api/payments/webhook/route";
import { verifyWebhookSignature } from "@/lib/payments";
import { isFeaturedActive } from "@/lib/featured";
import { clearExpiredFeatures } from "@/server/payments/featured";
import { parseSearchParams, searchListings } from "@/server/listings/search";
import { createTestUser, unique } from "./setup";

let currentUser: { id: string; role: "SEEKER" | "OWNER" | "ADMIN"; name: string; email: string | null } | null = null;
vi.mock("@/server/auth/session", () => ({
  getCurrentUser: async () => currentUser,
  beginSession: async () => {},
  clearSession: async () => {},
}));

const savedKeyId = process.env.RAZORPAY_KEY_ID;
const savedKeySecret = process.env.RAZORPAY_KEY_SECRET;
const savedWebhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET;

beforeAll(() => {
  delete process.env.RAZORPAY_KEY_ID;
  delete process.env.RAZORPAY_KEY_SECRET;
  delete process.env.RAZORPAY_WEBHOOK_SECRET;
});

afterAll(() => {
  if (savedKeyId !== undefined) process.env.RAZORPAY_KEY_ID = savedKeyId;
  if (savedKeySecret !== undefined) process.env.RAZORPAY_KEY_SECRET = savedKeySecret;
  if (savedWebhookSecret !== undefined) process.env.RAZORPAY_WEBHOOK_SECRET = savedWebhookSecret;
});

function signedWebhookRequest(
  eventName: string,
  payload: Record<string, unknown>,
  eventId: string,
  secret = "test_webhook_secret",
) {
  const body = JSON.stringify({ event: eventName, payload });
  const signature = createHmac("sha256", secret).update(body).digest("hex");
  return new Request("http://localhost/api/payments/webhook", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-razorpay-signature": signature,
      "x-razorpay-event-id": eventId,
    },
    body,
  });
}

describe("payments API", () => {
  it("lists active plans", async () => {
    const stamp = Date.now();
    const plan = await db.plan.create({
      data: {
        name: `Test Plan ${stamp}`,
        pricePaise: 49900,
        billingCycle: "MONTHLY",
        isActive: true,
      },
    });
    try {
      const res = await getPlans();
      expect(res.status).toBe(200);
      const body = (await res.json()) as {
        success: boolean;
        plans: { id: string; feature: string }[];
      };
      expect(body.success).toBe(true);
      expect(body.plans.some((item) => item.id === plan.id && item.feature === "FEATURED_LISTING")).toBe(true);
    } finally {
      await db.plan.delete({ where: { id: plan.id } });
    }
  });

  it("refuses an order when signed out", async () => {
    currentUser = null;
    const req = new Request("http://localhost/api/payments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ planId: "anything" }),
    });
    const res = await createOrder(req);
    expect(res.status).toBe(401);
  });

  it("refuses an order when gateway keys are absent", async () => {
    currentUser = { id: "user-1", role: "SEEKER", name: "Test", email: "test@example.com" };
    const req = new Request("http://localhost/api/payments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ planId: "anything" }),
    });
    const res = await createOrder(req);
    expect(res.status).toBe(503);
    const body = (await res.json()) as { success: boolean };
    expect(body.success).toBe(false);
  });

  it("needs a published listing owned by the buyer before a featured checkout", async () => {
    process.env.RAZORPAY_KEY_ID = "rzp_test_key";
    process.env.RAZORPAY_KEY_SECRET = "rzp_test_secret";
    const stamp = unique("checkout");
    const buyer = await createTestUser({ role: "OWNER", email: `test-buyer-${stamp}@example.com` });
    const other = await createTestUser({ role: "OWNER", email: `test-other-${stamp}@example.com` });
    const plan = await db.plan.create({
      data: { name: `Test Featured ${stamp}`, pricePaise: 49900, billingCycle: "MONTHLY" },
    });
    const draft = await db.listing.create({
      data: { ownerId: buyer.id, title: `Test draft ${stamp}`, status: "DRAFT" },
    });
    const otherListing = await db.listing.create({
      data: { ownerId: other.id, title: `Test other ${stamp}`, status: "PUBLISHED" },
    });
    const featuredListing = await db.listing.create({
      data: {
        ownerId: buyer.id,
        title: `Test already featured ${stamp}`,
        status: "PUBLISHED",
        featured: true,
        featuredUntil: new Date(Date.now() + 10 * 24 * 60 * 60 * 1000),
      },
    });

    currentUser = { id: buyer.id, role: "OWNER", name: buyer.name, email: buyer.email };

    const ask = async (listingId?: string) =>
      createOrder(
        new Request("http://localhost/api/payments", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ planId: plan.id, listingId }),
        }),
      );

    try {
      expect((await ask()).status).toBe(400);
      expect((await ask(draft.id)).status).toBe(400);
      expect((await ask(otherListing.id)).status).toBe(404);
      expect((await ask(featuredListing.id)).status).toBe(409);
    } finally {
      currentUser = null;
      delete process.env.RAZORPAY_KEY_ID;
      delete process.env.RAZORPAY_KEY_SECRET;
      await db.listing.deleteMany({ where: { id: { in: [draft.id, otherListing.id, featuredListing.id] } } });
      await db.plan.delete({ where: { id: plan.id } });
      await db.user.deleteMany({ where: { id: { in: [buyer.id, other.id] } } });
    }
  });
});

describe("webhook signatures", () => {
  it("accepts a valid signature and rejects a wrong one", () => {
    const body = JSON.stringify({ event: "payment.captured" });
    const secret = "test_webhook_secret";
    const signature = createHmac("sha256", secret).update(body).digest("hex");
    expect(verifyWebhookSignature(body, signature, secret)).toBe(true);
    expect(verifyWebhookSignature(body, "bad-signature", secret)).toBe(false);
    expect(verifyWebhookSignature(body, signature, "other-secret")).toBe(false);
    expect(verifyWebhookSignature(body, signature, undefined)).toBe(false);
  });
});

describe("payment webhook workflow", () => {
  it("turns on the plan, features the listing and logs the event", async () => {
    process.env.RAZORPAY_WEBHOOK_SECRET = "test_webhook_secret";
    const stamp = unique("pay");
    const user = await createTestUser({ role: "OWNER", email: `test-payer-${stamp}@example.com` });
    const plan = await db.plan.create({
      data: { name: `Test Paid Plan ${stamp}`, pricePaise: 99900, billingCycle: "MONTHLY" },
    });
    const listing = await db.listing.create({
      data: { ownerId: user.id, title: `Test featured home ${stamp}`, status: "PUBLISHED" },
    });
    const orderId = `order_test_${stamp}`;
    const payment = await db.payment.create({
      data: {
        userId: user.id,
        planId: plan.id,
        listingId: listing.id,
        amountPaise: 99900,
        status: "PENDING",
        gatewayPaymentId: orderId,
      },
    });
    const eventId = `test-evt-capture-${stamp}`;
    const badEventId = `test-evt-bad-${stamp}`;
    const payload = {
      payment: {
        entity: { id: `pay_test_${stamp}`, order_id: orderId, status: "captured" },
      },
    };

    try {
      const bad = await webhook(
        new Request("http://localhost/api/payments/webhook", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-razorpay-signature": "wrong",
            "x-razorpay-event-id": badEventId,
          },
          body: JSON.stringify({ event: "payment.captured", payload }),
        }),
      );
      expect(bad.status).toBe(400);
      const badLog = await db.paymentWebhookEvent.findFirst({ where: { eventId: badEventId } });
      expect(badLog?.status).toBe("INVALID_SIGNATURE");

      const res = await webhook(signedWebhookRequest("payment.captured", payload, eventId));
      expect(res.status).toBe(200);

      const after = await db.payment.findUniqueOrThrow({ where: { id: payment.id } });
      expect(after.status).toBe("SUCCESS");
      expect(after.gatewayPaymentRef).toBe(`pay_test_${stamp}`);

      const entitlement = await db.entitlement.findFirstOrThrow({
        where: { userId: user.id, planId: plan.id },
      });
      expect(entitlement.isActive).toBe(true);
      expect(entitlement.planId).toBe(plan.id);
      expect(entitlement.quota).toBe(plan.quota);

      const featured = await db.listing.findUniqueOrThrow({ where: { id: listing.id } });
      expect(featured.featured).toBe(true);
      expect(featured.featuredPaymentId).toBe(payment.id);
      expect(featured.featuredUntil).not.toBeNull();
      expect(featured.featuredUntil!.getTime()).toBeGreaterThan(Date.now());
      expect(isFeaturedActive(featured)).toBe(true);

      const invoices = await db.invoice.findMany({ where: { userId: user.id } });
      expect(invoices).toHaveLength(1);
      expect(invoices[0].status).toBe("PAID");

      const processedLog = await db.paymentWebhookEvent.findFirst({ where: { eventId } });
      expect(processedLog?.status).toBe("PROCESSED");
      expect(processedLog?.eventType).toBe("payment.captured");
      expect(processedLog?.orderId).toBe(orderId);

      currentUser = { id: user.id, role: "OWNER", name: user.name, email: user.email };
      const statusRes = await getPayment(new Request("http://localhost/api/payments/x"), {
        params: Promise.resolve({ id: payment.id }),
      });
      expect(statusRes.status).toBe(200);
      const statusBody = (await statusRes.json()) as { payment: { status: string; listing: { featured: boolean } } };
      expect(statusBody.payment.status).toBe("SUCCESS");
      expect(statusBody.payment.listing.featured).toBe(true);

      // The same event id must not make a second invoice; it is logged as a duplicate.
      const again = await webhook(signedWebhookRequest("payment.captured", payload, eventId));
      expect(again.status).toBe(200);
      const duplicateBody = (await again.json()) as { duplicate?: boolean };
      expect(duplicateBody.duplicate).toBe(true);
      const invoicesAfter = await db.invoice.findMany({ where: { userId: user.id } });
      expect(invoicesAfter).toHaveLength(1);
      const logs = await db.paymentWebhookEvent.findMany({ where: { eventId } });
      expect(logs.map((log) => log.status).sort()).toEqual(["DUPLICATE", "PROCESSED"]);
    } finally {
      currentUser = null;
      await db.paymentWebhookEvent.deleteMany({
        where: { eventId: { in: [eventId, badEventId] } },
      });
      await db.invoice.deleteMany({ where: { userId: user.id } });
      await db.entitlement.deleteMany({ where: { userId: user.id } });
      await db.payment.deleteMany({ where: { userId: user.id } });
      await db.listing.deleteMany({ where: { id: listing.id } });
      await db.plan.delete({ where: { id: plan.id } });
      await db.user.delete({ where: { id: user.id } });
      delete process.env.RAZORPAY_WEBHOOK_SECRET;
    }
  });

  it("records a refund, marks the payment refunded and removes the Sponsored placement", async () => {
    process.env.RAZORPAY_WEBHOOK_SECRET = "test_webhook_secret";
    const stamp = unique("refund");
    const user = await createTestUser({ role: "OWNER", email: `test-refund-${stamp}@example.com` });
    const plan = await db.plan.create({
      data: { name: `Test Refund Plan ${stamp}`, pricePaise: 49900, billingCycle: "MONTHLY" },
    });
    const listing = await db.listing.create({
      data: { ownerId: user.id, title: `Test refund home ${stamp}`, status: "PUBLISHED" },
    });
    const orderId = `order_refund_${stamp}`;
    const payment = await db.payment.create({
      data: {
        userId: user.id,
        planId: plan.id,
        listingId: listing.id,
        amountPaise: 49900,
        status: "PENDING",
        gatewayPaymentId: orderId,
      },
    });
    const captureEventId = `test-evt-refund-capture-${stamp}`;
    const refundEventId = `test-evt-refund-${stamp}`;
    const paymentRef = `pay_refund_${stamp}`;
    const refundRef = `rfnd_test_${stamp}`;

    try {
      const captured = await webhook(
        signedWebhookRequest(
          "payment.captured",
          { payment: { entity: { id: paymentRef, order_id: orderId, status: "captured" } } },
          captureEventId,
        ),
      );
      expect(captured.status).toBe(200);
      const featured = await db.listing.findUniqueOrThrow({ where: { id: listing.id } });
      expect(featured.featured).toBe(true);

      const refunded = await webhook(
        signedWebhookRequest(
          "refund.processed",
          {
            refund: {
              entity: {
                id: refundRef,
                payment_id: paymentRef,
                amount: 49900,
                status: "processed",
                notes: { reason: "Customer asked for a refund" },
              },
            },
          },
          refundEventId,
        ),
      );
      expect(refunded.status).toBe(200);

      const refund = await db.refund.findUniqueOrThrow({ where: { gatewayRefundId: refundRef } });
      expect(refund.status).toBe("PROCESSED");
      expect(refund.amountPaise).toBe(49900);
      expect(refund.reason).toBe("Customer asked for a refund");
      expect(refund.paymentId).toBe(payment.id);

      const afterPayment = await db.payment.findUniqueOrThrow({ where: { id: payment.id } });
      expect(afterPayment.status).toBe("REFUNDED");

      const afterListing = await db.listing.findUniqueOrThrow({ where: { id: listing.id } });
      expect(afterListing.featured).toBe(false);
      expect(afterListing.featuredUntil).toBeNull();
      expect(afterListing.featuredPaymentId).toBeNull();
      expect(isFeaturedActive(afterListing)).toBe(false);

      const log = await db.paymentWebhookEvent.findFirst({ where: { eventId: refundEventId } });
      expect(log?.status).toBe("PROCESSED");
      expect(log?.eventType).toBe("refund.processed");
      expect(log?.refundId).toBe(refundRef);
    } finally {
      await db.paymentWebhookEvent.deleteMany({
        where: { eventId: { in: [captureEventId, refundEventId] } },
      });
      await db.refund.deleteMany({ where: { gatewayRefundId: refundRef } });
      await db.invoice.deleteMany({ where: { userId: user.id } });
      await db.entitlement.deleteMany({ where: { userId: user.id } });
      await db.payment.deleteMany({ where: { userId: user.id } });
      await db.listing.deleteMany({ where: { id: listing.id } });
      await db.plan.delete({ where: { id: plan.id } });
      await db.user.delete({ where: { id: user.id } });
      delete process.env.RAZORPAY_WEBHOOK_SECRET;
    }
  });
});

describe("enforced featured placement", () => {
  it("clears expired Sponsored flags and sorts active ones first in search", async () => {
    const stamp = unique("featured");
    const owner = await createTestUser({ role: "OWNER", email: `test-owner-${stamp}@example.com` });
    let city = await db.city.findUnique({ where: { name: "Pune" } });
    let createdCity = false;
    if (!city) {
      city = await db.city.create({ data: { name: "Pune", slug: "pune", state: "Maharashtra" } });
      createdCity = true;
    }
    const expired = await db.listing.create({
      data: {
        ownerId: owner.id,
        cityId: city.id,
        title: `Test expired feature ${stamp}`,
        status: "PUBLISHED",
        transactionType: "RENT",
        publishedAt: new Date(Date.now() - 2000),
        featured: true,
        featuredUntil: new Date(Date.now() - 1000),
      },
    });
    const active = await db.listing.create({
      data: {
        ownerId: owner.id,
        cityId: city.id,
        title: `Test active feature ${stamp}`,
        status: "PUBLISHED",
        transactionType: "RENT",
        publishedAt: new Date(Date.now() - 3000),
        featured: true,
        featuredUntil: new Date(Date.now() + 24 * 60 * 60 * 1000),
      },
    });
    const organic = await db.listing.create({
      data: {
        ownerId: owner.id,
        cityId: city.id,
        title: `Test organic ${stamp}`,
        status: "PUBLISHED",
        transactionType: "RENT",
        publishedAt: new Date(),
      },
    });

    try {
      const cleared = await clearExpiredFeatures();
      expect(cleared).toBeGreaterThanOrEqual(1);
      const expiredAfter = await db.listing.findUniqueOrThrow({ where: { id: expired.id } });
      expect(expiredAfter.featured).toBe(false);
      expect(expiredAfter.featuredUntil).toBeNull();

      const result = await searchListings(parseSearchParams({ type: "rent" }));
      const ids = result.rows.map((row) => row.id);
      const activeIndex = ids.indexOf(active.id);
      const organicIndex = ids.indexOf(organic.id);
      expect(activeIndex).toBeGreaterThanOrEqual(0);
      expect(organicIndex).toBeGreaterThanOrEqual(0);
      expect(activeIndex).toBeLessThan(organicIndex);
    } finally {
      await db.listing.deleteMany({ where: { id: { in: [expired.id, active.id, organic.id] } } });
      await db.user.delete({ where: { id: owner.id } });
      if (createdCity) await db.city.deleteMany({ where: { id: city.id } });
    }
  });
});
