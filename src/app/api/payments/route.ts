import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { db } from "@/server/db";
import { requireUserOrNull } from "@/server/auth/require";
import {
  PAYMENT_CONFIG,
  getRazorpay,
  isPaymentsEnabled,
} from "@/lib/payments";
import { logError, logRequest } from "@/lib/monitoring";

/** Public list of active plans. */
export async function GET() {
  const plans = await db.plan.findMany({
    where: { isActive: true },
    orderBy: { sortOrder: "asc" },
    select: {
      id: true,
      name: true,
      description: true,
      pricePaise: true,
      billingCycle: true,
    },
  });
  logRequest("GET", "/api/payments", 200);
  return NextResponse.json({ success: true, enabled: isPaymentsEnabled(), plans });
}

/**
 * Starts a payment for one active plan.
 * The user comes from the session cookie and the amount comes from the plan row,
 * never from the request body.
 */
export async function POST(request: Request) {
  const user = await requireUserOrNull();
  if (!user) {
    logRequest("POST", "/api/payments", 401);
    return NextResponse.json({ success: false, error: "Log in first." }, { status: 401 });
  }

  if (!isPaymentsEnabled()) {
    logRequest("POST", "/api/payments", 503);
    return NextResponse.json(
      { success: false, error: "Payments are not enabled yet." },
      { status: 503 },
    );
  }

  let body: { planId?: string };
  try {
    body = await request.json();
  } catch {
    logRequest("POST", "/api/payments", 400);
    return NextResponse.json({ success: false, error: "Bad request." }, { status: 400 });
  }

  const planId = typeof body.planId === "string" ? body.planId : "";
  if (!planId) {
    logRequest("POST", "/api/payments", 400);
    return NextResponse.json({ success: false, error: "Choose a plan." }, { status: 400 });
  }

  const plan = await db.plan.findFirst({ where: { id: planId, isActive: true } });
  if (!plan) {
    logRequest("POST", "/api/payments", 404);
    return NextResponse.json({ success: false, error: "Plan not found." }, { status: 404 });
  }
  if (plan.pricePaise < PAYMENT_CONFIG.minimumAmount) {
    logRequest("POST", "/api/payments", 400);
    return NextResponse.json(
      { success: false, error: "This plan price is too low for the payment gateway." },
      { status: 400 },
    );
  }

  try {
    const receipt = `lr_${Date.now().toString(36)}_${randomBytes(4).toString("hex")}`;
    const order = await getRazorpay().orders.create({
      amount: plan.pricePaise,
      currency: PAYMENT_CONFIG.currency,
      receipt,
      notes: { userId: user.id, planId: plan.id },
    });

    const payment = await db.payment.create({
      data: {
        userId: user.id,
        planId: plan.id,
        amountPaise: plan.pricePaise,
        status: "PENDING",
        gatewayPaymentId: order.id,
        receiptNumber: receipt,
        gatewayResponse: { orderId: order.id, status: order.status },
      },
    });

    logRequest("POST", "/api/payments", 200);
    return NextResponse.json({
      success: true,
      paymentId: payment.id,
      orderId: order.id,
      amount: plan.pricePaise,
      currency: PAYMENT_CONFIG.currency,
      keyId: process.env.RAZORPAY_KEY_ID,
    });
  } catch (error) {
    logError(error, "create payment order", { userId: user.id, planId: plan.id });
    logRequest("POST", "/api/payments", 500);
    return NextResponse.json(
      { success: false, error: "Payment initialization failed." },
      { status: 500 },
    );
  }
}
