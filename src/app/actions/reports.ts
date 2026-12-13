"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import type { ReportReason } from "@prisma/client";
import { db } from "@/server/db";
import { getCurrentUser } from "@/server/auth/session";
import { consumeRateLimit } from "@/server/auth/rate-limit";
import { reportReasonLabel } from "@/server/listings/labels";

/**
 * Report a listing from its public page (SRCH-10).
 * Guests may report, because a bad listing should not need an account to flag.
 * The endpoint is rate limited per IP, and one person cannot file the same
 * report twice in a day.
 */

function text(formData: FormData, name: string): string | null {
  const value = formData.get(name);
  return typeof value === "string" ? value : null;
}

async function clientIp(): Promise<string> {
  const h = await headers();
  return h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "127.0.0.1";
}

function backTo(listingId: string, message: { ok: boolean; text: string }): never {
  const search = message.ok ? "reported=1" : `err=${encodeURIComponent(message.text)}`;
  redirect(`/property/${encodeURIComponent(listingId)}?${search}`);
}

export async function reportListingAction(formData: FormData): Promise<void> {
  const listingId = text(formData, "listingId")?.slice(0, 40) ?? "";

  const listing = await db.listing.findFirst({
    where: { id: listingId, status: "PUBLISHED" },
    select: { id: true },
  });
  if (!listing) {
    backTo(listingId || "unknown", { ok: false, text: "This listing is no longer public." });
  }

  const reason = text(formData, "reason") as ReportReason | null;
  if (!reason || !(reason in reportReasonLabel)) {
    backTo(listing.id, { ok: false, text: "Choose a reason for the report." });
  }

  const comment = (text(formData, "comment") ?? "").trim().slice(0, 1000);
  if (reason === "OTHER" && comment.length < 5) {
    backTo(listing.id, { ok: false, text: "Please write a short note when you choose Other." });
  }

  const ip = await clientIp();
  const limit = await consumeRateLimit(`report:${ip}`, 5, 60 * 60 * 1000);
  if (!limit.allowed) {
    backTo(listing.id, {
      ok: false,
      text: "You have sent several reports in the last hour. Try again later.",
    });
  }

  const user = await getCurrentUser();

  // Repeat suppression: the same signed-in person on the same listing, once a day.
  if (user) {
    const recent = await db.report.findFirst({
      where: {
        listingId: listing.id,
        reporterId: user.id,
        createdAt: { gte: new Date(Date.now() - 24 * 60 * 60 * 1000) },
      },
      select: { id: true },
    });
    if (recent) {
      backTo(listing.id, { ok: true, text: "" });
    }
  }

  await db.report.create({
    data: {
      listingId: listing.id,
      reporterId: user?.id ?? null,
      reason,
      comment: comment || null,
    },
  });

  backTo(listing.id, { ok: true, text: "" });
}
