import { NextResponse } from "next/server";

/**
 * Plans are created through the admin form, which checks the two-factor
 * session. This JSON endpoint is closed until a real API client needs it.
 */
export function POST() {
  return NextResponse.json({ success: false, error: "Use the admin form." }, { status: 501 });
}
