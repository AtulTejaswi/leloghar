import { NextResponse } from "next/server";
import type { Prisma, RefundStatus, WebhookEventStatus } from "@prisma/client";
import { db } from "@/server/db";
import { addCycle, verifyWebhookSignature } from "@/lib/payments";
import { logError, logRequest } from "@/lib/monitoring";

type RazorpayPaymentEntity = {
  id?: string;
  order_id?: string;
  status?: string;
  error_description?: string;
  error_code?: string;
};

type RazorpayRefundEntity = {
  id?: string;
  payment_id?: string;
  order_id?: string;
  amount?: number;
  status?: string;
  reason?: string;
  notes?: Record<string, unknown>;
};

type RazorpayWebhookEvent = {
  event?: string;
  payload?: {
    payment?: { entity?: RazorpayPaymentEntity };
    order?: { entity?: { id?: string } };
    refund?: { entity?: RazorpayRefundEntity };
  };
};

async function finishLog(id: string, status: WebhookEventStatus, error?: string) {
  await db.paymentWebhookEvent.update({
    where: { id },
    data: { status, error: error ?? null, processedAt: new Date() },
  });
}

/**
 * Razorpay webhook: the only place that marks a payment as paid or refunded.
 * The signature is checked against the raw body first. Every valid request is
 * logged in PaymentWebhookEvent. Captured payments turn on the plan and listing
 * placement, failed payments close out, and refunds update the payment and
 * remove the paid placement when that payment is refunded.
 */
export async function POST(request: Request) {
  const rawBody = await request.text();
  const signature = request.headers.get("x-razorpay-signature");

  const invalidEventId = request.headers.get("x-razorpay-event-id");
  if (!verifyWebhookSignature(rawBody, signature)) {
    try {
      await db.paymentWebhookEvent.create({
        data: {
          eventId: invalidEventId,
          eventType: "unknown",
          status: "INVALID_SIGNATURE",
          error: "Invalid signature.",
        },
      });
    } catch (error) {
      await logError(error, "log invalid payment webhook", {});
    }
    await logRequest("POST", "/api/payments/webhook", 400);
    return NextResponse.json({ success: false, error: "Invalid signature." }, { status: 400 });
  }

  let event: RazorpayWebhookEvent;
  try {
    event = JSON.parse(rawBody) as RazorpayWebhookEvent;
  } catch {
    try {
      await db.paymentWebhookEvent.create({
        data: {
          eventId: invalidEventId,
          eventType: "invalid_json",
          status: "FAILED",
          error: "Bad JSON.",
        },
      });
    } catch (error) {
      await logError(error, "log bad payment webhook", {});
    }
    await logRequest("POST", "/api/payments/webhook", 400);
    return NextResponse.json({ success: false, error: "Bad request." }, { status: 400 });
  }

  const paymentEntity = event.payload?.payment?.entity;
  const refundEntity = event.payload?.refund?.entity;
  const orderEntity = event.payload?.order?.entity;
  const eventType = event.event ?? "unknown";
  const eventId = request.headers.get("x-razorpay-event-id");
  const orderId = paymentEntity?.order_id ?? orderEntity?.id ?? refundEntity?.order_id ?? null;
  const paymentRef = paymentEntity?.id ?? refundEntity?.payment_id ?? null;
  const refundId = refundEntity?.id ?? null;
  const payload = event as unknown as Prisma.InputJsonValue;

  let logId: string;
  try {
    const log = await db.paymentWebhookEvent.create({
      data: {
        eventId,
        eventType,
        orderId,
        paymentId: paymentRef,
        refundId,
        payload,
        status: "RECEIVED",
      },
    });
    logId = log.id;
  } catch (error) {
    await logError(error, "create payment webhook log", { eventType, orderId });
    await logRequest("POST", "/api/payments/webhook", 500);
    return NextResponse.json({ success: false, error: "Could not log webhook." }, { status: 500 });
  }

  try {
    // Razorpay retries the same event id on network errors. If an earlier copy
    // already reached a final state, do not apply it twice.
    if (eventId) {
      const handled = await db.paymentWebhookEvent.findFirst({
        where: {
          eventId,
          id: { not: logId },
          status: { in: ["PROCESSED", "IGNORED", "DUPLICATE"] },
        },
        select: { id: true },
      });
      if (handled) {
        await finishLog(logId, "DUPLICATE");
        await logRequest("POST", "/api/payments/webhook", 200);
        return NextResponse.json({ success: true, duplicate: true });
      }
    }

    if (eventType === "payment.captured" || eventType === "order.paid") {
      const payment = orderId
        ? await db.payment.findFirst({ where: { gatewayPaymentId: orderId } })
        : null;
      if (!payment) {
        await finishLog(logId, "IGNORED");
        await logRequest("POST", "/api/payments/webhook", 200);
        return NextResponse.json({ success: true, ignored: true });
      }
      if (payment.status === "SUCCESS" || payment.status === "REFUNDED") {
        await finishLog(logId, "DUPLICATE");
        await logRequest("POST", "/api/payments/webhook", 200);
        return NextResponse.json({ success: true, duplicate: true });
      }

      const plan = payment.planId ? await db.plan.findUnique({ where: { id: payment.planId } }) : null;
      const now = new Date();

      await db.$transaction(async (tx) => {
        await tx.payment.update({
          where: { id: payment.id },
          data: {
            status: "SUCCESS",
            gatewayPaymentRef: paymentRef ?? payment.gatewayPaymentRef,
            gatewayResponse: payload,
            errorMessage: null,
            failedAt: null,
          },
        });

        if (plan) {
          const existing = await tx.entitlement.findFirst({
            where: { userId: payment.userId, planId: plan.id },
          });
          const entitlementStart =
            existing?.isActive && existing.expiresAt && existing.expiresAt > now
              ? existing.expiresAt
              : now;
          const expiresAt = addCycle(plan.billingCycle, entitlementStart);
          const quota = (existing?.quota ?? 0) + plan.quota;

          const entitlement = existing
            ? await tx.entitlement.update({
                where: { id: existing.id },
                data: {
                  isActive: true,
                  startedAt: existing.startedAt,
                  expiresAt,
                  quota,
                },
              })
            : await tx.entitlement.create({
                data: {
                  userId: payment.userId,
                  planId: plan.id,
                  isActive: true,
                  startedAt: now,
                  expiresAt,
                  quota,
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

          // Paid placement: only this plan type turns on the Sponsored label.
          if (plan.feature === "FEATURED_LISTING" && payment.listingId) {
            const listing = await tx.listing.findUnique({
              where: { id: payment.listingId },
              select: { id: true, featuredUntil: true },
            });
            if (listing) {
              const start =
                listing.featuredUntil && listing.featuredUntil > now ? listing.featuredUntil : now;
              const featuredUntil = addCycle(plan.billingCycle, start);
              await tx.listing.update({
                where: { id: listing.id },
                data: { featured: true, featuredUntil, featuredPaymentId: payment.id },
              });
            }
          }
        }

        await tx.paymentWebhookEvent.update({
          where: { id: logId },
          data: { status: "PROCESSED", processedAt: new Date() },
        });
      });

      await logRequest("POST", "/api/payments/webhook", 200);
      return NextResponse.json({ success: true });
    }

    if (eventType === "payment.failed") {
      const payment = orderId
        ? await db.payment.findFirst({ where: { gatewayPaymentId: orderId } })
        : paymentRef
          ? await db.payment.findFirst({ where: { gatewayPaymentRef: paymentRef } })
          : null;
      if (!payment) {
        await finishLog(logId, "IGNORED");
        await logRequest("POST", "/api/payments/webhook", 200);
        return NextResponse.json({ success: true, ignored: true });
      }
      if (payment.status === "SUCCESS" || payment.status === "REFUNDED") {
        await finishLog(logId, "IGNORED", "Failure received after a successful payment.");
        await logRequest("POST", "/api/payments/webhook", 200);
        return NextResponse.json({ success: true, ignored: true });
      }

      const now = new Date();
      await db.$transaction(async (tx) => {
        await tx.payment.update({
          where: { id: payment.id },
          data: {
            status: "FAILED",
            gatewayPaymentRef: paymentRef ?? payment.gatewayPaymentRef,
            gatewayResponse: payload,
            errorMessage: paymentEntity?.error_description ?? "Payment failed.",
            failedAt: now,
            attempts: { increment: 1 },
          },
        });
        await tx.paymentWebhookEvent.update({
          where: { id: logId },
          data: { status: "PROCESSED", processedAt: new Date() },
        });
      });

      await logRequest("POST", "/api/payments/webhook", 200);
      return NextResponse.json({ success: true });
    }

    if (eventType === "refund.created" || eventType === "refund.processed" || eventType === "refund.failed") {
      const refundKey = refundEntity?.id;
      const refundPaymentRef = refundEntity?.payment_id;
      if (!refundKey || !refundPaymentRef) {
        await finishLog(logId, "IGNORED");
        await logRequest("POST", "/api/payments/webhook", 200);
        return NextResponse.json({ success: true, ignored: true });
      }

      const payment = await db.payment.findFirst({
        where: {
          OR: [
            { gatewayPaymentRef: refundPaymentRef },
            { gatewayPaymentId: refundPaymentRef },
            ...(refundEntity?.order_id ? [{ gatewayPaymentId: refundEntity.order_id }] : []),
          ],
        },
      });
      if (!payment) {
        await finishLog(logId, "IGNORED");
        await logRequest("POST", "/api/payments/webhook", 200);
        return NextResponse.json({ success: true, ignored: true });
      }

      const rawStatus = refundEntity?.status?.toLowerCase();
      const refundStatus: RefundStatus =
        rawStatus === "processed" || eventType === "refund.processed"
          ? "PROCESSED"
          : rawStatus === "failed" || eventType === "refund.failed"
            ? "FAILED"
            : "CREATED";
      const amount =
        typeof refundEntity?.amount === "number" &&
        Number.isInteger(refundEntity.amount) &&
        refundEntity.amount >= 0
          ? refundEntity.amount
          : payment.amountPaise;
      const reason =
        typeof refundEntity?.notes?.reason === "string"
          ? refundEntity.notes.reason
          : typeof refundEntity?.reason === "string"
            ? refundEntity.reason
            : null;
      const now = new Date();

      await db.$transaction(async (tx) => {
        await tx.refund.upsert({
          where: { gatewayRefundId: refundKey },
          create: {
            paymentId: payment.id,
            gatewayRefundId: refundKey,
            amountPaise: amount,
            status: refundStatus,
            reason,
            gatewayResponse: payload,
            processedAt: refundStatus === "CREATED" ? null : now,
          },
          update: {
            amountPaise: amount,
            status: refundStatus,
            reason: reason ?? undefined,
            gatewayResponse: payload,
            processedAt: refundStatus === "CREATED" ? null : now,
          },
        });

        if (refundStatus === "PROCESSED") {
          await tx.payment.update({ where: { id: payment.id }, data: { status: "REFUNDED" } });
          if (payment.listingId) {
            // Remove placement only if this payment is still the one that granted it.
            await tx.listing.updateMany({
              where: { id: payment.listingId, featuredPaymentId: payment.id },
              data: { featured: false, featuredUntil: null, featuredPaymentId: null },
            });
          }
        }

        await tx.paymentWebhookEvent.update({
          where: { id: logId },
          data: { status: "PROCESSED", processedAt: new Date() },
        });
      });

      await logRequest("POST", "/api/payments/webhook", 200);
      return NextResponse.json({ success: true });
    }

    await finishLog(logId, "IGNORED");
    await logRequest("POST", "/api/payments/webhook", 200);
    return NextResponse.json({ success: true, ignored: true });
  } catch (error) {
    await logError(error, "process payment webhook", { orderId, event: eventType, logId });
    try {
      await finishLog(logId, "FAILED", error instanceof Error ? error.message : String(error));
    } catch (logErrorValue) {
      await logError(logErrorValue, "update failed payment webhook log", { logId });
    }
    await logRequest("POST", "/api/payments/webhook", 500);
    return NextResponse.json({ success: false, error: "Could not process webhook." }, { status: 500 });
  }
}
