import { createPlan } from "@/app/admin/actions/plans";
import { NextResponse } from "next/server";

export async function POST(request: Request) {
  try {
    const data = await request.json();
    const result = await createPlan(data);
    
    return NextResponse.json(result);
  } catch (error) {
    console.error("Create plan error:", error);
    return NextResponse.json(
      { success: false, error: "Failed to create plan" },
      { status: 500 }
    );
  }
}