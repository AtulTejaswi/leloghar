"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { VerificationSlot } from "@prisma/client";
import { requireUser } from "@/server/auth/require";
import { requestVerificationVisit } from "@/server/listings/verification";

const SLOTS = ["MORNING", "AFTERNOON", "EVENING"] as const;

async function clientIp(): Promise<string> {
  const h = await headers();
  return h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
}

function backWith(kind: "requested" | "error", message?: string): never {
  if (kind === "requested") redirect("/dashboard/listings?verify=requested");
  redirect(`/dashboard/listings?verifyError=${encodeURIComponent(message ?? "Could not send the request.")}`);
}

/**
 * Owner asks for a free physical verification visit. The request lands in the
 * admin queue with a preferred date and slot. Only live listings and one open
 * request per listing are allowed.
 */
export async function requestVerificationAction(formData: FormData): Promise<void> {
  const user = await requireUser(["OWNER", "AGENT", "ADMIN"]);
  const listingId = formData.get("listingId");
  const preferredRaw = formData.get("preferredDate");
  const slot = formData.get("slot");

  if (typeof listingId !== "string" || !listingId) backWith("error", "Choose a listing first.");
  if (typeof preferredRaw !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(preferredRaw)) {
    backWith("error", "Choose a preferred date for the visit.");
  }
  if (typeof slot !== "string" || !SLOTS.includes(slot as (typeof SLOTS)[number])) {
    backWith("error", "Choose a time slot.");
  }

  const result = await requestVerificationVisit({
    listingId,
    requestedById: user.id,
    requestedByEmail: user.email,
    // Noon UTC keeps the calendar date stable across Indian and server time zones.
    preferredDate: new Date(`${preferredRaw}T12:00:00.000Z`),
    slot: slot as VerificationSlot,
    ip: await clientIp(),
  });
  if (!result.ok) backWith("error", result.error);

  revalidatePath("/dashboard/listings");
  revalidatePath("/admin/verifications");
  revalidatePath("/admin");
  backWith("requested");
}
