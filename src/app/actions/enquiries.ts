"use server";

import { headers } from "next/headers";
import { z } from "zod";
import { db } from "@/server/db";
import { requireUserOrNull } from "@/server/auth/require";
import { consumeRateLimit } from "@/server/auth/rate-limit";
import { fieldErrors } from "@/server/auth/validation";
import {
  isPreferredDateInWindow,
  normalisePreferredDate,
  ENQUIRY_KINDS,
  ENQUIRY_SLOTS,
  type EnquiryKindValue,
  type EnquirySlotValue,
} from "@/lib/contact";
import {
  normaliseIndianPhone,
  notifyProviderOfEnquiry,
  resolveEnquiryMessage,
  startGuestEnquiry,
  verifyGuestEnquiry,
} from "@/server/enquiries";


/**
 * Send an enquiry, callback request or visit request about a published listing
 * (LEAD-01, LEAD-02, LEAD-05, Phase 4.5).
 *
 * The seeker comes from the session, never from the form. Signed-out visitors
 * use the separate phone-OTP guest flow below and no account is created.
 */

export type EnquiryValues = {
  name?: string;
  phone?: string;
  message?: string;
  kind?: EnquiryKindValue;
  preferredDate?: string;
  preferredSlot?: EnquirySlotValue | "";
};

export type EnquiryState = {
  ok?: boolean;
  error?: string;
  fieldErrors?: Record<string, string>;
  values?: EnquiryValues;
};

export type GuestEnquiryState = EnquiryState & {
  step?: "form" | "verify";
  otpId?: string;
  phoneMask?: string;
  devCode?: string | null;
};

const emptyToUndefined = (value: unknown) =>
  value === "" || value === null || value === undefined ? undefined : value;

const phoneField = z
  .string()
  .trim()
  .transform((value) => normaliseIndianPhone(value) ?? "")
  .refine((value) => value.length === 10, "Enter a 10-digit Indian mobile number.");

const kindField = z.preprocess(emptyToUndefined, z.enum(ENQUIRY_KINDS).optional()).default("ENQUIRY");

const dateField = z.preprocess(emptyToUndefined, z.coerce.date().optional());

const slotField = z.preprocess(emptyToUndefined, z.enum(ENQUIRY_SLOTS).optional());

const listingField = z.string().trim().min(1).max(40);
const nameField = z.string().trim().min(2, "Write your name.").max(120);
const messageField = z.string().trim().max(1000, "Keep the message under 1000 characters.").optional().default("");
const consentField = z.literal(true, { message: "Tick the consent box to continue." });

const signedInEnquirySchema = z
  .object({
    listingId: listingField,
    name: nameField,
    phone: phoneField,
    message: messageField,
    kind: kindField,
    preferredDate: dateField,
    preferredSlot: slotField,
    consent: consentField,
  })
  .superRefine((data, ctx) => {
    if (data.kind === "ENQUIRY" && data.message.length < 10) {
      ctx.addIssue({ code: "custom", path: ["message"], message: "Write a short message." });
    }
    if (data.kind !== "ENQUIRY") {
      if (!data.preferredDate) {
        ctx.addIssue({ code: "custom", path: ["preferredDate"], message: "Choose a date." });
      }
      if (!data.preferredSlot) {
        ctx.addIssue({ code: "custom", path: ["preferredSlot"], message: "Choose a time of day." });
      }
    }
  });

const guestEnquirySchema = signedInEnquirySchema;

function text(formData: FormData, name: string): string {
  const value = formData.get(name);
  return typeof value === "string" ? value : "";
}

function rawValues(formData: FormData): EnquiryValues {
  return {
    name: text(formData, "name"),
    phone: text(formData, "phone"),
    message: text(formData, "message"),
    kind: (ENQUIRY_KINDS as readonly string[]).includes(text(formData, "kind"))
      ? (text(formData, "kind") as EnquiryKindValue)
      : "ENQUIRY",
    preferredDate: text(formData, "preferredDate"),
    preferredSlot: (ENQUIRY_SLOTS as readonly string[]).includes(text(formData, "preferredSlot"))
      ? (text(formData, "preferredSlot") as EnquirySlotValue)
      : "",
  };
}

function timingErrors(
  data: { kind: EnquiryKindValue; preferredDate?: Date },
  now: Date,
): { errors: Record<string, string>; preferredDate: Date | null } {
  if (data.kind === "ENQUIRY") return { errors: {}, preferredDate: null };
  const normalised = normalisePreferredDate(data.preferredDate ?? null);
  if (!normalised) return { errors: { preferredDate: "Choose a date." }, preferredDate: null };
  if (!isPreferredDateInWindow(normalised, now)) {
    return { errors: { preferredDate: "Choose a date within the next 30 days." }, preferredDate: null };
  }
  return { errors: {}, preferredDate: normalised };
}

async function clientIp(): Promise<string> {
  try {
    const h = await headers();
    return (h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "unknown").slice(0, 80);
  } catch {
    return "unknown";
  }
}

export async function createEnquiryAction(_prev: EnquiryState, formData: FormData): Promise<EnquiryState> {
  const listingId = text(formData, "listingId").slice(0, 40);
  const values = rawValues(formData);
  const rawPhone = values.phone ?? "";
  const rawDate = values.preferredDate ?? "";
  const rawSlot = values.preferredSlot ?? "";

  const user = await requireUserOrNull();
  if (!user) return { error: "Log in to send an enquiry.", values };

  const parsed = signedInEnquirySchema.safeParse({
    listingId,
    name: values.name,
    phone: rawPhone,
    message: values.message,
    kind: rawKind(values.kind),
    preferredDate: rawDate,
    preferredSlot: rawSlot,
    consent: formData.get("consent") === "on",
  });
  if (!parsed.success) {
    return { fieldErrors: fieldErrors(parsed.error), values };
  }

  const now = new Date();
  const timing = timingErrors(parsed.data, now);
  if (Object.keys(timing.errors).length > 0) {
    return { fieldErrors: timing.errors, values };
  }
  const message = resolveEnquiryMessage(parsed.data.kind, parsed.data.message);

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

  const limit = await consumeRateLimit(`enquiry:${user.id}`, 5, 24 * 60 * 60 * 1000, now);
  if (!limit.allowed) {
    return { error: "You have sent several enquiries today. Try again tomorrow.", values };
  }

  const recent = await db.enquiry.findFirst({
    where: {
      listingId: listing.id,
      seekerId: user.id,
      createdAt: { gte: new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000) },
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
      message,
      consent: true,
      status: "NEW",
      kind: parsed.data.kind,
      preferredDate: timing.preferredDate,
      preferredSlot: parsed.data.preferredSlot ?? null,
    },
  });

  // Notify the owner through the outbox. A mail failure must not lose the lead.
  if (listing.owner.email && listing.owner.notifyEmail) {
    await notifyProviderOfEnquiry({
      listing,
      enquiryId: enquiry.id,
      name: parsed.data.name,
      phone: parsed.data.phone,
      message,
      kind: parsed.data.kind,
      preferredDate: timing.preferredDate,
      preferredSlot: parsed.data.preferredSlot ?? null,
    });
  }

  return { ok: true };
}

function rawKind(value: string | undefined): EnquiryKindValue {
  return value && (ENQUIRY_KINDS as readonly string[]).includes(value) ? (value as EnquiryKindValue) : "ENQUIRY";
}

/**
 * Guest enquiry step 1: validates the details, sends a phone OTP and returns
 * the masked number. No user account or session is created.
 */
export async function requestGuestEnquiryAction(
  _prev: GuestEnquiryState,
  formData: FormData,
): Promise<GuestEnquiryState> {
  const listingId = text(formData, "listingId").slice(0, 40);
  const values = rawValues(formData);
  const parsed = guestEnquirySchema.safeParse({
    listingId,
    name: values.name,
    phone: values.phone,
    message: values.message,
    kind: rawKind(values.kind),
    preferredDate: values.preferredDate,
    preferredSlot: values.preferredSlot,
    consent: formData.get("consent") === "on",
  });
  if (!parsed.success) {
    return { fieldErrors: fieldErrors(parsed.error), values };
  }

  const now = new Date();
  const timing = timingErrors(parsed.data, now);
  if (Object.keys(timing.errors).length > 0) {
    return { fieldErrors: timing.errors, values };
  }
  const message = resolveEnquiryMessage(parsed.data.kind, parsed.data.message);

  const result = await startGuestEnquiry({
    listingId: parsed.data.listingId,
    name: parsed.data.name,
    phone: parsed.data.phone,
    message,
    kind: parsed.data.kind,
    preferredDate: timing.preferredDate,
    preferredSlot: parsed.data.preferredSlot ?? null,
    ip: await clientIp(),
    now,
  });
  if (!result.ok) return { error: result.error, values };

  return {
    step: "verify",
    otpId: result.otpId,
    phoneMask: result.phoneMask,
    devCode: result.devCode,
    values,
  };
}

/** Guest enquiry step 2: checks the code and creates the enquiry. */
export async function verifyGuestEnquiryAction(
  _prev: GuestEnquiryState,
  formData: FormData,
): Promise<GuestEnquiryState> {
  const otpId = text(formData, "otpId").slice(0, 60);
  const code = text(formData, "code").trim();
  if (!/^\d{6}$/.test(code)) {
    return {
      step: "verify",
      otpId,
      fieldErrors: { code: "Enter the 6-digit code." },
    };
  }
  const result = await verifyGuestEnquiry({ otpId, code, ip: await clientIp() });
  if (!result.ok) return { step: "verify", otpId, error: result.error };
  return { ok: true };
}
