import { NextResponse } from "next/server";
import { getHealth } from "@/server/health";

export const dynamic = "force-dynamic";

/** Public read-only health check for uptime monitors and deploys. */
export async function GET() {
  const { statusCode, body } = await getHealth();
  return NextResponse.json(body, {
    status: statusCode,
    headers: { "Cache-Control": "no-store" },
  });
}
