import { NextResponse } from "next/server";
import { applyUnsubscribeToken } from "@/server/unsubscribe";

/** One-click unsubscribe target used by mail clients (List-Unsubscribe-Post). */
export async function POST(request: Request) {
  const url = new URL(request.url);
  let token = url.searchParams.get("token") ?? "";

  if (!token) {
    try {
      const form = await request.formData();
      const value = form.get("token");
      if (typeof value === "string") token = value;
    } catch {
      // A one-click request can have an empty form body. The token is in the URL.
    }
  }

  const result = await applyUnsubscribeToken(token);
  if (!result.ok) {
    return NextResponse.json({ success: false, error: result.error }, { status: 400 });
  }
  return NextResponse.json({ success: true, scope: result.scope });
}

/** A click on the API link opens the confirmation page instead of changing settings. */
export async function GET(request: Request) {
  const token = new URL(request.url).searchParams.get("token") ?? "";
  return NextResponse.redirect(new URL(`/unsubscribe/${encodeURIComponent(token)}`, request.url));
}
