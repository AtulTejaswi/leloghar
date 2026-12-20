import { NextResponse } from "next/server";
import { db } from "@/server/db";
import { requireUserOrNull } from "@/server/auth/require";
import { logRequest } from "@/lib/monitoring";

/** Payment status for the signed-in owner of the payment, used by the checkout poll. */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await requireUserOrNull();
  if (!user) {
    await logRequest("GET", "/api/payments/[id]", 401);
    return NextResponse.json({ success: false, error: "Log in first." }, { status: 401 });
  }

  const { id } = await params;
  const payment = await db.payment.findFirst({
    where: { id, userId: user.id },
    select: {
      id: true,
      status: true,
      amountPaise: true,
      receiptNumber: true,
      errorMessage: true,
      createdAt: true,
      updatedAt: true,
      listingId: true,
      plan: { select: { name: true, billingCycle: true, feature: true } },
      listing: { select: { id: true, title: true, featured: true, featuredUntil: true } },
    },
  });
  if (!payment) {
    await logRequest("GET", "/api/payments/[id]", 404);
    return NextResponse.json({ success: false, error: "Payment not found." }, { status: 404 });
  }

  await logRequest("GET", "/api/payments/[id]", 200);
  return NextResponse.json({ success: true, payment });
}
