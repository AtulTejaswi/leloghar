"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/server/db";
import { requireUserOrNull } from "@/server/auth/require";
import { consumeRateLimit } from "@/server/auth/rate-limit";

/**
 * Send an enquiry about a published listing (LEAD-01, LEAD-02, LEAD-05).
 *
 * The form posts here directly. The seeker comes from the session, never from
 * the form. The provider is the listing owner, read from the database.
 */

const enquirySchema = z.object({
  listingId: z.string().min(1).max(40),
  name: z.string().trim().min(2, "Write your name.").max(120),
  phone: z
    .string()
    .trim()
    .regex(/^(\+91[\s-]?)?[6-9]\d{9}$/, "Enter a 10-digit Indian mobile number."),
  message: z.string().trim().min(10, "Write a short message.").max(1000),
  consent: z.literal(true, { message: "Tick the consent box to continue." }),
});

function text(formData: FormData, name: string): string | null {
  const value = formData.get(name);
  return typeof value === "string" ? value : null;
}

async function clientIp(): Promise<string> {
  const h = await headers();
  return h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "127.0.0.1";
}

function backTo(listingId: string, message: { ok: boolean; text: string }): never {
  const suffix = message.ok ? "sent=1" : `err=${encodeURIComponent(message.text)}`;
  redirect(`/property/${encodeURIComponent(listingId)}?${suffix}`);
}

export async function createEnquiryAction(formData: FormData): Promise<void> {
  const listingId = text(formData, "listingId")?.slice(0, 40) ?? "";

  const user = await requireUserOrNull();
  if (!user) backTo(listingId || "unknown", { ok: false, text: "Log in to send an enquiry." });

  const parsed = enquirySchema.safeParse({
    listingId,
    name: text(formData, "name") ?? "",
    phone: text(formData, "phone") ?? "",
    message: text(formData, "message") ?? "",
    consent: formData.get("consent") === "on",
  });
  if (!parsed.success) {
    backTo(listingId || "unknown", { ok: false, text: parsed.error.issues[0]?.message ?? "Check the form." });
  }

  const listing = await db.listing.findFirst({
    where: { id: parsed.data.listingId, status: "PUBLISHED" },
    select: { id: true, ownerId: true },
  });
  if (!listing) backTo(parsed.data.listingId, { ok: false, text: "This listing is not public." });
  if (listing.ownerId === user.id) {
    backTo(listing.id, { ok: false, text: "This is your own listing." });
  }

  const ip = await clientIp();
  const limit = await consumeRateLimit(`enquiry:${user.id}`, 5, 24 * 60 * 60 * 1000);
  if (!limit.allowed) {
    backTo(listing.id, { ok: false, text: "You have sent several enquiries today. Try again tomorrow." });
  }

  const recent = await db.enquiry.findFirst({
    where: {
      listingId: listing.id,
      seekerId: user.id,
      createdAt: { gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) },
    },
    select: { id: true },
  });
  if (recent) {
    backTo(listing.id, { ok: false, text: "You already sent an enquiry for this home in the last 7 days." });
  }

  await db.enquiry.create({
    data: {
      listingId: listing.id,
      seekerId: user.id,
      providerId: listing.ownerId,
      name: parsed.data.name,
      phone: parsed.data.phone,
      message: parsed.data.message,
      consent: true,
      status: "New",
    },
  });

  // The email to the provider arrives with app notifications; it is logged for now.
  console.info(`[enquiry] listing=${listing.id} provider=${listing.ownerId} from=${ip}`);

  backTo(listing.id, { ok: true, text: "" });
}
