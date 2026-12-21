import { createHmac, randomInt, timingSafeEqual } from "node:crypto";
import { site } from "@/config/site";
import { appUrl } from "@/lib/app-url";
import { logError } from "@/lib/monitoring";
import { db } from "@/server/db";
import { consumeRateLimit } from "@/server/auth/rate-limit";
import { enqueueEmail, processEmailQueue } from "@/server/email-outbox";
import { getOtpProvider, isDeveloperProvider } from "@/server/otp/provider";
import type { EnquiryKind, VerificationSlot } from "@prisma/client";
import { ENQUIRY_KIND_BADGE, ENQUIRY_SLOT_LABEL } from "@/lib/contact";

export const GUEST_OTP_TTL_MINUTES = 10;
export const GUEST_OTP_MAX_ATTEMPTS = 5;

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

export type EnquiryListing = {
  id: string;
  title: string;
  ownerId: string;
  owner: { name: string; email: string | null; notifyEmail: boolean };
};

export type EnquiryIntent = {
  kind: EnquiryKind;
  preferredDate: Date | null;
  preferredSlot: VerificationSlot | null;
};

export type ResolvedEnquiryInput = EnquiryIntent & {
  listingId: string;
  name: string;
  phone: string;
  message: string;
};

/** Strip spaces, dashes and +91; returns the 10-digit Indian mobile or null. */
export function normaliseIndianPhone(input: string | null | undefined): string | null {
  if (!input) return null;
  let digits = input.replace(/[\s-]/g, "").replace(/^\+/, "");
  if (digits.length === 12 && digits.startsWith("91")) digits = digits.slice(2);
  if (digits.length === 11 && digits.startsWith("0")) digits = digits.slice(1);
  return /^[6-9]\d{9}$/.test(digits) ? digits : null;
}

export function maskPhone(phone: string): string {
  return phone.length === 10 ? `••••••${phone.slice(-4)}` : "your phone";
}

/** Callback and visit requests do not need a typed message; default to a clear sentence. */
export function resolveEnquiryMessage(kind: EnquiryKind, message: string): string {
  const text = message.trim();
  if (text.length > 0) return text;
  return kind === "CALLBACK"
    ? "Please call me about this home."
    : kind === "VISIT"
      ? "I would like to schedule a visit to this home."
      : "";
}

export async function notifyProviderOfEnquiry({
  listing,
  enquiryId,
  name,
  phone,
  message,
  kind,
  preferredDate,
  preferredSlot,
}: {
  listing: EnquiryListing;
  enquiryId: string;
  name: string;
  phone: string;
  message: string;
  kind: EnquiryKind;
  preferredDate: Date | null;
  preferredSlot: VerificationSlot | null;
}): Promise<void> {
  if (!listing.owner.email || !listing.owner.notifyEmail) return;
  try {
    const listingTitle = listing.title || "your listing";
    const subjectPrefix =
      kind === "CALLBACK" ? "New callback request" : kind === "VISIT" ? "New visit request" : "New enquiry";
    const details: string[] = [];
    if (kind !== "ENQUIRY") {
      const day = preferredDate ? preferredDate.toISOString().slice(0, 10) : "a day to confirm";
      const slot = preferredSlot ? ENQUIRY_SLOT_LABEL[preferredSlot] : "a time to confirm";
      details.push(`Requested: ${day}, ${slot}`);
    }
    await enqueueEmail({
      userId: listing.ownerId,
      toEmail: listing.owner.email,
      kind: "ENQUIRY",
      unsubscribeScope: "listing-emails",
      dedupeKey: `enquiry:${enquiryId}`,
      subject: `${subjectPrefix} for "${listingTitle}" — ${site.name}`,
      text:
        `Hi ${listing.owner.name},\n\n` +
        `${name} sent ${kind === "ENQUIRY" ? "an enquiry" : `a ${ENQUIRY_KIND_BADGE[kind].toLowerCase()}`} about "${listingTitle}".\n\n` +
        (details.length ? `${details.join("\n")}\n` : "") +
        `Phone: ${phone}\n` +
        `Message: ${message}\n\n` +
        `Reply from your inbox: ${appUrl()}/dashboard/leads\n\n` +
        site.name,
    });
    await processEmailQueue({ limit: 5 });
  } catch (error) {
    await logError(error, "queue enquiry notification", { enquiryId, listingId: listing.id });
  }
}

function guestCodeHash(id: string, code: string): string {
  const secret = process.env.AUTH_SECRET || "leloghar-development-guest-otp";
  return createHmac("sha256", secret).update(`${id}:${code}`).digest("hex");
}

function sameHash(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}

export type StartGuestEnquiryResult =
  | { ok: true; otpId: string; phoneMask: string; devCode: string | null }
  | { ok: false; error: string };

/**
 * Starts a phone-OTP-verified guest enquiry. No account is created.
 * The same code is delivered through the existing OTP provider (SMS gateway
 * in production, server log in development).
 */
export async function startGuestEnquiry(
  input: ResolvedEnquiryInput & { ip: string; now?: Date },
): Promise<StartGuestEnquiryResult> {
  const now = input.now ?? new Date();
  const listing = await db.listing.findFirst({
    where: { id: input.listingId, status: "PUBLISHED" },
    select: {
      id: true,
      title: true,
      ownerId: true,
      owner: { select: { name: true, email: true, notifyEmail: true } },
    },
  });
  if (!listing) return { ok: false, error: "This listing is not public." };

  const ip = input.ip.slice(0, 80);
  const ipLimit = await consumeRateLimit(`guest-enquiry:${ip}`, 5, DAY_MS, now);
  if (!ipLimit.allowed) {
    return { ok: false, error: "You have sent several enquiries today. Try again tomorrow." };
  }
  const phoneLimit = await consumeRateLimit(`guest-otp:${input.phone}`, 3, HOUR_MS, now);
  if (!phoneLimit.allowed) {
    return { ok: false, error: "Too many codes requested for this number. Try again in an hour." };
  }

  const recent = await db.enquiry.findFirst({
    where: {
      listingId: listing.id,
      phone: input.phone,
      createdAt: { gte: new Date(now.getTime() - 7 * DAY_MS) },
    },
    select: { id: true },
  });
  if (recent) {
    return { ok: false, error: "You already sent an enquiry for this home in the last 7 days." };
  }

  // Only the newest code for a number stays valid.
  await db.guestContactOtp.updateMany({
    where: { phone: input.phone, consumedAt: null },
    data: { consumedAt: now },
  });

  const id = crypto.randomUUID();
  const code = randomInt(0, 1_000_000).toString().padStart(6, "0");
  const expiresAt = new Date(now.getTime() + GUEST_OTP_TTL_MINUTES * 60 * 1000);
  await db.guestContactOtp.create({
    data: {
      id,
      listingId: listing.id,
      name: input.name,
      phone: input.phone,
      message: input.message,
      kind: input.kind,
      preferredDate: input.preferredDate,
      preferredSlot: input.preferredSlot,
      codeHash: guestCodeHash(id, code),
      expiresAt,
      createdAt: now,
    },
  });

  try {
    await getOtpProvider().send({
      channel: "PHONE",
      destination: input.phone,
      code,
      purpose: "GUEST_ENQUIRY",
      minutesValid: GUEST_OTP_TTL_MINUTES,
    });
  } catch (error) {
    await logError(error, "send guest enquiry otp", { listingId: listing.id, otpId: id });
    await db.guestContactOtp.update({ where: { id }, data: { consumedAt: now } });
    return { ok: false, error: "We could not send the code right now. Try again in a little while." };
  }

  return {
    ok: true,
    otpId: id,
    phoneMask: maskPhone(input.phone),
    devCode: isDeveloperProvider() ? code : null,
  };
}

export type VerifyGuestEnquiryResult = { ok: true; enquiryId: string } | { ok: false; error: string };

/** Checks the phone code and, only on success, creates the guest's enquiry. */
export async function verifyGuestEnquiry(input: {
  otpId: string;
  code: string;
  ip: string;
  now?: Date;
}): Promise<VerifyGuestEnquiryResult> {
  const now = input.now ?? new Date();
  const ip = input.ip.slice(0, 80);
  const limit = await consumeRateLimit(`guest-verify:${ip}`, 20, HOUR_MS, now);
  if (!limit.allowed) return { ok: false, error: "Too many attempts. Try again in an hour." };

  const otp = await db.guestContactOtp.findUnique({
    where: { id: input.otpId },
    include: {
      listing: {
        select: {
          id: true,
          title: true,
          status: true,
          ownerId: true,
          owner: { select: { name: true, email: true, notifyEmail: true } },
        },
      },
    },
  });
  if (
    !otp ||
    otp.consumedAt !== null ||
    otp.expiresAt.getTime() <= now.getTime() ||
    otp.attempts >= GUEST_OTP_MAX_ATTEMPTS
  ) {
    return { ok: false, error: "That code has expired. Request a new one." };
  }
  if (otp.listing.status !== "PUBLISHED") return { ok: false, error: "This listing is not public." };

  const candidate = guestCodeHash(otp.id, input.code.trim());
  if (!sameHash(candidate, otp.codeHash)) {
    await db.guestContactOtp.update({
      where: { id: otp.id },
      data: { attempts: { increment: 1 } },
    });
    return { ok: false, error: "That code is not right. Check the SMS and try again." };
  }

  const claimed = await db.guestContactOtp.updateMany({
    where: { id: otp.id, consumedAt: null, attempts: { lt: GUEST_OTP_MAX_ATTEMPTS } },
    data: { consumedAt: now },
  });
  if (claimed.count === 0) return { ok: false, error: "That code has expired. Request a new one." };

  const recent = await db.enquiry.findFirst({
    where: {
      listingId: otp.listingId,
      phone: otp.phone,
      createdAt: { gte: new Date(now.getTime() - 7 * DAY_MS) },
    },
    select: { id: true },
  });
  if (recent) {
    return { ok: false, error: "You already sent an enquiry for this home in the last 7 days." };
  }

  const enquiry = await db.enquiry.create({
    data: {
      listingId: otp.listingId,
      seekerId: null,
      providerId: otp.listing.ownerId,
      name: otp.name,
      phone: otp.phone,
      message: otp.message,
      consent: true,
      status: "NEW",
      kind: otp.kind,
      preferredDate: otp.preferredDate,
      preferredSlot: otp.preferredSlot,
    },
  });

  await notifyProviderOfEnquiry({
    listing: {
      id: otp.listing.id,
      title: otp.listing.title,
      ownerId: otp.listing.ownerId,
      owner: otp.listing.owner,
    },
    enquiryId: enquiry.id,
    name: otp.name,
    phone: otp.phone,
    message: otp.message,
    kind: otp.kind,
    preferredDate: otp.preferredDate,
    preferredSlot: otp.preferredSlot,
  });

  return { ok: true, enquiryId: enquiry.id };
}
