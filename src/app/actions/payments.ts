/**
 * Payments are not enabled. There is no gateway integration, so nothing here
 * may move money or mark a payment as paid.
 *
 * SRS PAY-02 and PAY-03: a real gateway collects the money and a verified
 * webhook switches a paid feature on. Until that exists, every entry point
 * refuses, and the route answers 501.
 */

export type PaymentResult = { success: false; error: string };

export function paymentUnavailable(): PaymentResult {
  return { success: false, error: "Payments are not enabled yet." };
}

export function verifyWebhookSignature(): boolean {
  // Never trust a webhook without a secret we can actually check.
  return false;
}
