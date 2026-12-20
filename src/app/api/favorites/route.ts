import { toggleFavorite } from "@/app/actions/favorites";
import { NextResponse } from "next/server";
import { logError, logRequest } from "@/lib/monitoring";

export async function POST(request: Request) {
  try {
    const { listingId } = await request.json();
    const result = await toggleFavorite(listingId);
    await logRequest("POST", "/api/favorites", 200);
    return NextResponse.json(result);
  } catch (error) {
    await logError(error, "toggle favorite");
    await logRequest("POST", "/api/favorites", 500);
    return NextResponse.json(
      { success: false, error: "Failed to update favorites" },
      { status: 500 }
    );
  }
}