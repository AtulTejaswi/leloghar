import { NextResponse } from "next/server";

/**
 * Payments are disabled until a real gateway is connected.
 * The old handler took userId, planId and amount from the request body and
 * accepted every webhook, so anyone could create a "paid" record.
 */
export function POST() {
  return NextResponse.json(
    { success: false, error: "Payments are not enabled. No money can be taken." },
    { status: 501 },
  );
}
