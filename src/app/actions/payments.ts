import { verifyWebhookSignature as checkSignature } from "@/lib/payments";

/**
 * These helpers stay for callers that still import the old module.
 * Orders and webhooks now live in src/app/api/payments.
 */
export type PaymentResult = { success: false; error: string };

export function paymentUnavailable(): PaymentResult {
  return { success: false, error: "Payments are not enabled yet." };
}

export function verifyWebhookSignature(
  body = "",
  signature: string | null | undefined = null,
): boolean {
  return checkSignature(body, signature);
}
