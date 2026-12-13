import { db } from "@/server/db";
import { auth } from "@/server/auth";

export async function createPayment({
  userId,
  planId,
  amountPaise,
}: {
  userId: string;
  planId: string;
  amountPaise: number;
}) {
  const session = await auth();

  if (!session?.user?.id) {
    return { success: false, error: "Unauthorized" };
  }

  // Check if user already has an active entitlement for this plan
  const existingEntitlement = await db.entitlement.findFirst({
    where: {
      userId,
      planId,
      isActive: true,
    },
  });

  if (existingEntitlement) {
    return { success: false, error: "User already has active entitlement for this plan" };
  }

  const payment = await db.payment.create({
    data: {
      userId,
      planId,
      amountPaise,
      status: "PENDING",
    },
  });

  return { success: true, payment };
}

export async function verifyWebhookSignature(
  signature: string,
  payload: string
): Promise<boolean> {
  // In production, verify the signature using the webhook secret
  // For now, return true for testing
  return true;
}

export async function processWebhookEvent(
  eventType: string,
  eventData: any
) {
  const result: any = { success: false, entitlementId: null };

  if (eventType === "payment.success") {
    // Find the payment by gateway payment ID
    const payment = await db.payment.findFirst({
      where: { gatewayPaymentId: eventData.id },
      include: { user: true, plan: true },
    });

    if (!payment || payment.status !== "SUCCESS") {
      return { success: false, error: "Payment not found or not successful" };
    }

    // Check if user already has entitlement
    const existingEntitlement = await db.entitlement.findFirst({
      where: { userId: payment.userId, planId: payment.planId, isActive: true },
    });

    if (existingEntitlement) {
      return { success: true, entitlementId: existingEntitlement.id };
    }

    // Create entitlement
    const entitlement = await db.entitlement.create({
      data: {
        userId: payment.userId,
        planId: payment.planId,
        isActive: true,
        startedAt: new Date(),
        expiresAt: payment.plan?.billingCycle === "YEARLY" 
          ? new Date(Date.now() + 365 * 24 * 60 * 60 * 1000)
          : new Date(Date.now() + 30 * 24 * 60 * 60 * 1000), // 30 days default
      },
    });

    // Update payment status
    await db.payment.update({
      where: { id: payment.id },
      data: { status: "SUCCESS" },
    });

    result.success = true;
    result.entitlementId = entitlement.id;
  }

  if (eventType === "payment.failed") {
    // Find the payment
    const payment = await db.payment.findFirst({
      where: { gatewayPaymentId: eventData.id },
    });

    if (payment) {
      await db.payment.update({
        where: { id: payment.id },
        data: { status: "FAILED" },
      });
    }

    result.success = true;
  }

  if (eventType === "invoice.payment") {
    // Find the invoice
    const invoice = await db.invoice.findFirst({
      where: { gatewayPaymentId: eventData.id },
    });

    if (invoice) {
      await db.invoice.update({
        where: { id: invoice.id },
        data: { status: "PAID", paidAt: new Date() },
      });
    }

    result.success = true;
  }

  return result;
}