"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/server/auth/require";
import { db } from "@/server/db";
import { isLeadStatus } from "@/server/leads";

/** Moves one enquiry through New -> Contacted -> Visit planned -> Closed. */
export async function updateEnquiryStatusAction(formData: FormData): Promise<void> {
  const user = await requireUser(["OWNER", "AGENT", "ADMIN"]);
  const enquiryId = formData.get("enquiryId");
  const status = formData.get("status");
  if (typeof enquiryId !== "string" || typeof status !== "string" || !isLeadStatus(status)) return;

  // Ownership is part of the query: another provider's enquiry is never found.
  const enquiry = await db.enquiry.findFirst({
    where: { id: enquiryId, providerId: user.id },
    select: { id: true, respondedAt: true },
  });
  if (!enquiry) return;

  await db.enquiry.update({
    where: { id: enquiry.id },
    data: {
      status,
      ...(status !== "NEW" && enquiry.respondedAt === null ? { respondedAt: new Date() } : {}),
    },
  });
  revalidatePath("/dashboard/leads");
  revalidatePath("/dashboard");
}

/**
 * Provider confirms a callback or visit request (Phase 4.5). The seeker's
 * request stays visible; confirming records the time and moves the lead on.
 */
export async function confirmEnquiryAction(formData: FormData): Promise<void> {
  const user = await requireUser(["OWNER", "AGENT", "ADMIN"]);
  const enquiryId = formData.get("enquiryId");
  if (typeof enquiryId !== "string") return;

  const enquiry = await db.enquiry.findFirst({
    where: { id: enquiryId, providerId: user.id },
    select: { id: true, kind: true, respondedAt: true, confirmedAt: true },
  });
  if (!enquiry || enquiry.kind === "ENQUIRY" || enquiry.confirmedAt) return;

  const now = new Date();
  await db.enquiry.update({
    where: { id: enquiry.id },
    data: {
      confirmedAt: now,
      status: enquiry.kind === "VISIT" ? "VISIT_PLANNED" : "CONTACTED",
      ...(enquiry.respondedAt === null ? { respondedAt: now } : {}),
    },
  });
  revalidatePath("/dashboard/leads");
  revalidatePath("/dashboard");
}

/** Adds a private note to an enquiry. Only the provider sees it. */
export async function addLeadNoteAction(formData: FormData): Promise<void> {
  const user = await requireUser(["OWNER", "AGENT", "ADMIN"]);
  const enquiryId = formData.get("enquiryId");
  const note = formData.get("note");
  if (typeof enquiryId !== "string" || typeof note !== "string") return;
  const text = note.trim();
  if (text.length === 0 || text.length > 2000) return;

  const enquiry = await db.enquiry.findFirst({
    where: { id: enquiryId, providerId: user.id },
    select: { id: true },
  });
  if (!enquiry) return;

  await db.leadNote.create({
    data: { enquiryId: enquiry.id, authorId: user.id, note: text },
  });
  revalidatePath("/dashboard/leads");
}
