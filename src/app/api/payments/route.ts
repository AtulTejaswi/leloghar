import { createPayment, verifyWebhookSignature, processWebhookEvent } from "@/app/actions/payments";
import { NextResponse } from "next/server";

export async function POST(request: Request) {
  try {
    const { action, data } = await request.json();

    switch (action) {
      case "create_payment": {
        const { userId, planId, amountPaise } = data;
        const result = await createPayment({ userId, planId, amountPaise });
        return NextResponse.json(result);
      }

      case "verify_signature": {
        const { signature, payload } = data;
        const isValid = await verifyWebhookSignature(signature, payload);
        return NextResponse.json({ valid: isValid });
      }

      case "process_event": {
        const { eventType, eventData } = data;
        const result = await processWebhookEvent(eventType, eventData);
        return NextResponse.json(result);
      }

      default:
        return NextResponse.json(
          { success: false, error: "Unknown action" },
          { status: 400 }
        );
    }
  } catch (error) {
    console.error("Payment API error:", error);
    return NextResponse.json(
      { success: false, error: "Internal server error" },
      { status: 500 }
    );
  }
}