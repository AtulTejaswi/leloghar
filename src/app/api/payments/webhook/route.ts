import { NextResponse } from "next/server";
import type { Prisma } from "@prisma/client";
import { db } from "@/server/db";
import { verifyWebhookSignature } from "@/lib/payments";
import { logError, logRequest } from "@/lib/monitoring";

type RazorpayPaymentEntity = {
  id?: string;
  order_id?: string;
  status?: string;
  error_description?: string;
  error_code?: string;
};

type RazorpayWebhookEvent = {
  event?: string;
  payload?: {
    payment?: { entity?: RazorpayPaymentEntity };
  };
};

/**
 * Razorpay webhook: the only place that marks a payment as paid.
 * The signature is checked against the raw body first. A matching event turns
 * on the plan and records a paid invoice; a failed payment closes it out.
 */
export async function POST(request: Request) {
  const rawBody = await request.text();
  const signature = request.headers.get("x-razorpay-signature");

  if (!verifyWebhookSignature(rawBody, signature)) {
    logRequest("POST", "/api/payments/webhook", 400);
    return NextResponse.json({ success: false, error: "Invalid signature." }, { status: 400 });
  }

  let event: RazorpayWebhookEvent;
  try {
    event = JSON.parse(rawBody) as RazorpayWebhookEvent;
  } catch {
    logRequest("POST", "/api/payments/webhook", 400);
    return NextResponse.json({ success: false, error: "Bad request." }, { status: 400 });
  }

  const entity = event.payload?.payment?.entity;
  const orderId = entity?.order_id;
  if (!orderId) {
    logRequest("POST", "/api/payments/webhook", 200);
    return NextResponse.json({ success: true, ignored: true });
  }

  try {
    const payment = await db.payment.findFirst({ where: { gatewayPaymentId: orderId } });
    if (!payment) {
      logRequest("POST", "/api/payments/webhook", 200);
      return NextResponse.json({ success: true, ignored: true });
    }

    const now = new Date();
    const payload = event as unknown as Prisma.InputJsonValue;

    if (event.event === "payment.captured" || event.event === "order.paid") {
      if (payment.status === "SUCCESS") {
        logRequest("POST", "/api/payments/webhook", 200);
        return NextResponse.json({ success: true, duplicate: true });
      }

      const plan = payment.planId
        ? await db.plan.findUnique({ where: { id: payment.planId } })
        : null;

      await db.$transaction(async (tx) => {
        await tx.payment.update({
          where: { id: payment.id },
          data: {
            status: "SUCCESS",
            gatewayResponse: payload,
            errorMessage: null,
            failedAt: null,
          },
        });

        if (!plan) return;

        const expiresAt = new Date(now);
        if (plan.billingCycle === "YEARLY") expiresAt.setFullYear(expiresAt.getFullYear() + 1);
        else expiresAt.setMonth(expiresAt.getMonth() + 1);

        const entitlement = await tx.entitlement.upsert({
          where: { userId: payment.userId },
          create: {
            userId: payment.userId,
            planId: plan.id,
            isActive: true,
            startedAt: now,
            expiresAt,
          },
          update: {
            planId: plan.id,
            isActive: true,
            startedAt: now,
            expiresAt,
          },
        });

        const existingInvoice = await tx.invoice.findFirst({
          where: { entitlementId: entitlement.id, gatewayPaymentId: orderId },
          select: { id: true },
        });
        if (!existingInvoice) {
          await tx.invoice.create({
            data: {
              entitlementId: entitlement.id,
              userId: payment.userId,
              planId: plan.id,
              amountPaise: payment.amountPaise,
              status: "PAID",
              gatewayPaymentId: orderId,
              issuedAt: now,
              dueAt: now,
              paidAt: now,
            },
          });
        }
      });
    } else if (event.event === "payment.failed") {
      await db.payment.update({
        where: { id: payment.id },
        data: {
          status: "FAILED",
          gatewayResponse: payload,
          errorMessage: entity?.error_description ?? "Payment failed.",
          failedAt: now,
          attempts: { increment: 1 },
        },
      });
    }

    logRequest("POST", "/api/payments/webhook", 200);
    return NextResponse.json({ success: true });
  } catch (error) {
    logError(error, "process payment webhook", { orderId, event: event.event });
    logRequest("POST", "/api/payments/webhook", 500);
    return NextResponse.json({ success: false, error: "Could not process webhook." }, { status: 500 });
  }
}
