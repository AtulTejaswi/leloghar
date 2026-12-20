import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { createHmac } from "node:crypto";
import { db } from "@/server/db";
import { GET as getPlans, POST as createOrder } from "@/app/api/payments/route";
import { POST as webhook } from "@/app/api/payments/webhook/route";
import { verifyWebhookSignature } from "@/lib/payments";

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
      const body = (await res.json()) as { success: boolean; plans: { id: string }[] };
      expect(body.success).toBe(true);
      expect(body.plans.some((item) => item.id === plan.id)).toBe(true);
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
  it("turns on the plan and makes one invoice for a captured payment", async () => {
    process.env.RAZORPAY_WEBHOOK_SECRET = "test_webhook_secret";
    const stamp = Date.now();
    const user = await db.user.create({
      data: {
        name: "Test Payer",
        email: `test-payer-${stamp}@example.com`,
        passwordHash: "hash",
        role: "SEEKER",
      },
    });
    const plan = await db.plan.create({
      data: { name: `Test Paid Plan ${stamp}`, pricePaise: 99900, billingCycle: "MONTHLY" },
    });
    const payment = await db.payment.create({
      data: {
        userId: user.id,
        planId: plan.id,
        amountPaise: 99900,
        status: "PENDING",
        gatewayPaymentId: `order_test_${stamp}`,
      },
    });

    const payload = {
      event: "payment.captured",
      payload: {
        payment: {
          entity: { id: `pay_test_${stamp}`, order_id: `order_test_${stamp}`, status: "captured" },
        },
      },
    };
    const body = JSON.stringify(payload);
    const signature = createHmac("sha256", "test_webhook_secret").update(body).digest("hex");

    try {
      const makeRequest = () =>
        new Request("http://localhost/api/payments/webhook", {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-razorpay-signature": signature },
          body,
        });

      const bad = await webhook(
        new Request("http://localhost/api/payments/webhook", {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-razorpay-signature": "wrong" },
          body,
        }),
      );
      expect(bad.status).toBe(400);

      const res = await webhook(makeRequest());
      expect(res.status).toBe(200);

      const after = await db.payment.findUniqueOrThrow({ where: { id: payment.id } });
      expect(after.status).toBe("SUCCESS");

      const entitlement = await db.entitlement.findUniqueOrThrow({ where: { userId: user.id } });
      expect(entitlement.isActive).toBe(true);
      expect(entitlement.planId).toBe(plan.id);

      const invoices = await db.invoice.findMany({ where: { userId: user.id } });
      expect(invoices).toHaveLength(1);
      expect(invoices[0].status).toBe("PAID");

      // The same event again must not make a second invoice.
      const again = await webhook(makeRequest());
      expect(again.status).toBe(200);
      const invoicesAfter = await db.invoice.findMany({ where: { userId: user.id } });
      expect(invoicesAfter).toHaveLength(1);
    } finally {
      await db.invoice.deleteMany({ where: { userId: user.id } });
      await db.entitlement.deleteMany({ where: { userId: user.id } });
      await db.payment.deleteMany({ where: { userId: user.id } });
      await db.plan.delete({ where: { id: plan.id } });
      await db.user.delete({ where: { id: user.id } });
      delete process.env.RAZORPAY_WEBHOOK_SECRET;
    }
  });
});
