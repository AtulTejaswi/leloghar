import { createHmac, timingSafeEqual } from "node:crypto";
import Razorpay from "razorpay";

/**
 * Razorpay is the payment gateway for INR payments.
 * Keys come from the environment. Without keys, payments stay switched off and
 * the API refuses to create an order instead of pretending that money moved.
 */
export const PAYMENT_CONFIG = {
  currency: "INR",
  // Razorpay accepts orders from 100 paise (₹1.00).
  minimumAmount: 100,
} as const;

export function isPaymentsEnabled(): boolean {
  return Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET);
}

/** End of one paid period, used for entitlements and featured listing placement. */
export function addCycle(cycle: "MONTHLY" | "YEARLY", from: Date): Date {
  const next = new Date(from);
  if (cycle === "YEARLY") next.setFullYear(next.getFullYear() + 1);
  else next.setMonth(next.getMonth() + 1);
  return next;
}

let client: InstanceType<typeof Razorpay> | null = null;

export function getRazorpay(): InstanceType<typeof Razorpay> {
  const key_id = process.env.RAZORPAY_KEY_ID;
  const key_secret = process.env.RAZORPAY_KEY_SECRET;
  if (!key_id || !key_secret) {
    throw new Error("Razorpay keys are not configured.");
  }
  if (!client) {
    client = new Razorpay({ key_id, key_secret });
  }
  return client;
}

/**
 * Razorpay signs every webhook body with HMAC SHA-256 using the webhook secret.
 * A missing secret fails closed, so a forged body can never mark a payment paid.
 */
export function verifyWebhookSignature(
  body: string,
  signature: string | null | undefined,
  secret = process.env.RAZORPAY_WEBHOOK_SECRET,
): boolean {
  if (!secret || !signature) return false;
  const expected = createHmac("sha256", secret).update(body).digest("hex");
  const expectedBuffer = Buffer.from(expected);
  const receivedBuffer = Buffer.from(signature);
  return (
    expectedBuffer.length === receivedBuffer.length &&
    timingSafeEqual(expectedBuffer, receivedBuffer)
  );
}
