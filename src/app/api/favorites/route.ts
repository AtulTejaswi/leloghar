import { toggleFavorite } from "@/app/actions/favorites";
import { NextResponse } from "next/server";

export async function POST(request: Request) {
  try {
    const { listingId } = await request.json();
    const result = await toggleFavorite(listingId);
    
    return NextResponse.json(result);
  } catch (error) {
    console.error("Favorite toggle error:", error);
    return NextResponse.json(
      { success: false, error: "Failed to update favorites" },
      { status: 500 }
    );
  }
}