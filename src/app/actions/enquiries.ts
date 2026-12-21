"use server";

import { z } from "zod";
import { site } from "@/config/site";
import { appUrl } from "@/lib/app-url";
import { logError } from "@/lib/monitoring";
import { db } from "@/server/db";
import { requireUserOrNull } from "@/server/auth/require";
import { consumeRateLimit } from "@/server/auth/rate-limit";
import { fieldErrors } from "@/server/auth/validation";
import { enqueueEmail, processEmailQueue } from "@/server/email-outbox";

/**
 * Send an enquiry about a published listing (LEAD-01, LEAD-02, LEAD-05).
 *
 * Called from the client enquiry form with useActionState. The seeker comes
 * from the session, never from the form. The provider is the listing owner,
 * read from the database.
 */

export type EnquiryState = {
  ok?: boolean;
  error?: string;
  fieldErrors?: Record<string, string>;
  /** Kept after an error so the seeker does not retype the message. */
  values?: { name?: string; phone?: string; message?: string };
};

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

export async function createEnquiryAction(_prev: EnquiryState, formData: FormData): Promise<EnquiryState> {
  const listingId = text(formData, "listingId")?.slice(0, 40) ?? "";
  const values = {
    name: text(formData, "name") ?? "",
    phone: text(formData, "phone") ?? "",
    message: text(formData, "message") ?? "",
  };

  const user = await requireUserOrNull();
  if (!user) return { error: "Log in to send an enquiry.", values };

  const parsed = enquirySchema.safeParse({
    listingId,
    ...values,
    consent: formData.get("consent") === "on",
  });
  if (!parsed.success) {
    return { fieldErrors: fieldErrors(parsed.error), values };
  }

  const listing = await db.listing.findFirst({
    where: { id: parsed.data.listingId, status: "PUBLISHED" },
    select: {
      id: true,
      title: true,
      ownerId: true,
      owner: { select: { name: true, email: true, notifyEmail: true } },
    },
  });
  if (!listing) return { error: "This listing is not public.", values };
  if (listing.ownerId === user.id) return { error: "This is your own listing.", values };

  const limit = await consumeRateLimit(`enquiry:${user.id}`, 5, 24 * 60 * 60 * 1000);
  if (!limit.allowed) {
    return { error: "You have sent several enquiries today. Try again tomorrow.", values };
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
    return { error: "You already sent an enquiry for this home in the last 7 days.", values };
  }

  const enquiry = await db.enquiry.create({
    data: {
      listingId: listing.id,
      seekerId: user.id,
      providerId: listing.ownerId,
      name: parsed.data.name,
      phone: parsed.data.phone,
      message: parsed.data.message,
      consent: true,
      status: "NEW",
    },
  });

  // Notify the owner through the outbox. A mail failure must not lose the lead.
  if (listing.owner.email && listing.owner.notifyEmail) {
    try {
      const listingTitle = listing.title || "your listing";
      await enqueueEmail({
        userId: listing.ownerId,
        toEmail: listing.owner.email,
        kind: "ENQUIRY",
        unsubscribeScope: "listing-emails",
        dedupeKey: `enquiry:${enquiry.id}`,
        subject: `New enquiry for "${listingTitle}" · ${site.name}`,
        text:
          `Hi ${listing.owner.name},\n\n` +
          `${parsed.data.name} sent an enquiry about "${listingTitle}".\n\n` +
          `Phone: ${parsed.data.phone}\n` +
          `Message: ${parsed.data.message}\n\n` +
          `Reply from your inbox: ${appUrl()}/dashboard/leads\n\n` +
          site.name,
      });
      await processEmailQueue({ limit: 5 });
    } catch (error) {
      await logError(error, "queue enquiry notification", { enquiryId: enquiry.id, listingId: listing.id });
    }
  }

  return { ok: true };
}
