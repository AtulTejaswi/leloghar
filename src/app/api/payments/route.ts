import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { db } from "@/server/db";
import { requireUserOrNull } from "@/server/auth/require";
import { consumeRateLimit } from "@/server/auth/rate-limit";
import { PAYMENT_CONFIG, getRazorpay, isPaymentsEnabled } from "@/lib/payments";
import { logError, logRequest } from "@/lib/monitoring";

/** Public list of active plans. */
export async function GET() {
  const plans = await db.plan.findMany({
    where: { isActive: true },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    select: {
      id: true,
      name: true,
      description: true,
      pricePaise: true,
      billingCycle: true,
      feature: true,
    },
  });
  await logRequest("GET", "/api/payments", 200);
  return NextResponse.json({ success: true, enabled: isPaymentsEnabled(), plans });
}

/**
 * Starts a payment for one active plan.
 * The user comes from the session cookie and the amount comes from the plan row,
 * never from the request body. A featured-listing plan also needs one published
 * listing owned by the same user.
 */
export async function POST(request: Request) {
  const user = await requireUserOrNull();
  if (!user) {
    await logRequest("POST", "/api/payments", 401);
    return NextResponse.json({ success: false, error: "Log in first." }, { status: 401 });
  }

  const limit = await consumeRateLimit(`payment:${user.id}`, 20, 60 * 60 * 1000);
  if (!limit.allowed) {
    await logRequest("POST", "/api/payments", 429);
    return NextResponse.json(
      { success: false, error: "Too many payment attempts. Try again later." },
      { status: 429 },
    );
  }

  if (!isPaymentsEnabled()) {
    await logRequest("POST", "/api/payments", 503);
    return NextResponse.json({ success: false, error: "Payments are not enabled yet." }, { status: 503 });
  }

  let body: { planId?: string; listingId?: string };
  try {
    body = await request.json();
  } catch {
    await logRequest("POST", "/api/payments", 400);
    return NextResponse.json({ success: false, error: "Bad request." }, { status: 400 });
  }

  const planId = typeof body.planId === "string" ? body.planId.slice(0, 40) : "";
  const listingId = typeof body.listingId === "string" ? body.listingId.slice(0, 40) : "";
  if (!planId) {
    await logRequest("POST", "/api/payments", 400);
    return NextResponse.json({ success: false, error: "Choose a plan." }, { status: 400 });
  }

  const plan = await db.plan.findFirst({ where: { id: planId, isActive: true } });
  if (!plan) {
    await logRequest("POST", "/api/payments", 404);
    return NextResponse.json({ success: false, error: "Plan not found." }, { status: 404 });
  }
  if (plan.pricePaise < PAYMENT_CONFIG.minimumAmount) {
    await logRequest("POST", "/api/payments", 400);
    return NextResponse.json(
      { success: false, error: "This plan price is too low for the payment gateway." },
      { status: 400 },
    );
  }

  let targetListingId: string | null = null;
  if (plan.feature === "FEATURED_LISTING") {
    if (!listingId) {
      await logRequest("POST", "/api/payments", 400);
      return NextResponse.json({ success: false, error: "Choose a listing to feature." }, { status: 400 });
    }
    const listing = await db.listing.findFirst({
      where: { id: listingId, ownerId: user.id },
      select: { id: true, status: true, featured: true, featuredUntil: true },
    });
    if (!listing) {
      await logRequest("POST", "/api/payments", 404);
      return NextResponse.json({ success: false, error: "Listing not found." }, { status: 404 });
    }
    if (listing.status !== "PUBLISHED") {
      await logRequest("POST", "/api/payments", 400);
      return NextResponse.json(
        { success: false, error: "Only published listings can be featured." },
        { status: 400 },
      );
    }
    if (listing.featured && listing.featuredUntil && listing.featuredUntil.getTime() > Date.now()) {
      await logRequest("POST", "/api/payments", 409);
      return NextResponse.json(
        { success: false, error: "This listing is already featured." },
        { status: 409 },
      );
    }
    targetListingId = listing.id;
  }

  try {
    const receipt = `lr_${Date.now().toString(36)}_${randomBytes(4).toString("hex")}`;
    const order = await getRazorpay().orders.create({
      amount: plan.pricePaise,
      currency: PAYMENT_CONFIG.currency,
      receipt,
      notes: {
        userId: user.id,
        planId: plan.id,
        ...(targetListingId ? { listingId: targetListingId } : {}),
      },
    });

    const payment = await db.payment.create({
      data: {
        userId: user.id,
        planId: plan.id,
        listingId: targetListingId,
        amountPaise: plan.pricePaise,
        status: "PENDING",
        gatewayPaymentId: order.id,
        receiptNumber: receipt,
        gatewayResponse: { orderId: order.id, status: order.status },
      },
    });

    await logRequest("POST", "/api/payments", 200);
    return NextResponse.json({
      success: true,
      paymentId: payment.id,
      listingId: targetListingId,
      orderId: order.id,
      amount: plan.pricePaise,
      currency: PAYMENT_CONFIG.currency,
      keyId: process.env.RAZORPAY_KEY_ID,
    });
  } catch (error) {
    await logError(error, "create payment order", { userId: user.id, planId: plan.id, listingId: targetListingId });
    await logRequest("POST", "/api/payments", 500);
    return NextResponse.json({ success: false, error: "Payment initialization failed." }, { status: 500 });
  }
}
