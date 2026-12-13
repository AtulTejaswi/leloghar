import { createHash, randomInt } from "node:crypto";
import type { OtpChannel, OtpPurpose } from "@prisma/client";
import { db } from "@/server/db";
import { consumeRateLimit } from "./rate-limit";
import { getOtpProvider, isDeveloperProvider } from "@/server/otp/provider";

export const OTP_LENGTH = 6;
export const OTP_TTL_MINUTES = 10;
export const OTP_MAX_ATTEMPTS = 5;
export const OTP_RESEND_LIMIT = 3;
export const OTP_RESEND_WINDOW_MS = 60 * 60 * 1000;

export function generateOtp(): string {
  // randomInt is cryptographically safe; Math.random is not.
  return String(randomInt(0, 10 ** OTP_LENGTH)).padStart(OTP_LENGTH, "0");
}

function hashCode(userId: string, purpose: OtpPurpose, code: string): string {
  // The user id and purpose are part of the hash, so a code cannot be reused
  // for another account or another purpose.
  return createHash("sha256").update(`${userId}:${purpose}:${code}`).digest("hex");
}

export type IssueOtpResult =
  | { ok: true; devCode: string | null }
  | { ok: false; reason: "RESEND_LIMIT"; retryAfterSeconds: number }
  | { ok: false; reason: "SEND_FAILED" };

/**
 * Creates a fresh code, invalidates older unused codes for the same purpose,
 * and hands it to the delivery provider.
 */
export async function issueOtp(input: {
  userId: string;
  purpose: OtpPurpose;
  channel: OtpChannel;
  destination: string;
  now?: Date;
}): Promise<IssueOtpResult> {
  const now = input.now ?? new Date();

  const limit = await consumeRateLimit(
    `otp-send:${input.destination}:${input.purpose}`,
    OTP_RESEND_LIMIT,
    OTP_RESEND_WINDOW_MS,
    now,
  );
  if (!limit.allowed) {
    return { ok: false, reason: "RESEND_LIMIT", retryAfterSeconds: limit.retryAfterSeconds };
  }

  const code = generateOtp();
  const expiresAt = new Date(now.getTime() + OTP_TTL_MINUTES * 60 * 1000);

  await db.$transaction([
    db.otpCode.updateMany({
      where: { userId: input.userId, purpose: input.purpose, consumedAt: null },
      data: { consumedAt: now },
    }),
    db.otpCode.create({
      data: {
        userId: input.userId,
        purpose: input.purpose,
        channel: input.channel,
        destination: input.destination,
        codeHash: hashCode(input.userId, input.purpose, code),
        expiresAt,
      },
    }),
  ]);

  try {
    await getOtpProvider().send({
      channel: input.channel,
      destination: input.destination,
      code,
      purpose: input.purpose,
      minutesValid: OTP_TTL_MINUTES,
    });
  } catch (error) {
    console.error("OTP delivery failed", error);
    return { ok: false, reason: "SEND_FAILED" };
  }

  return { ok: true, devCode: isDeveloperProvider() ? code : null };
}

export type VerifyOtpResult =
  | { ok: true }
  | { ok: false; reason: "NO_CODE" | "EXPIRED" | "TOO_MANY_ATTEMPTS" | "WRONG_CODE" };

/**
 * Checks a code. Each wrong guess burns one attempt; after 5 wrong guesses the
 * code is dead. A correct code is consumed exactly once.
 */
export async function verifyOtp(input: {
  userId: string;
  purpose: OtpPurpose;
  code: string;
  now?: Date;
}): Promise<VerifyOtpResult> {
  const now = input.now ?? new Date();

  const latest = await db.otpCode.findFirst({
    where: { userId: input.userId, purpose: input.purpose, consumedAt: null },
    orderBy: { createdAt: "desc" },
  });
  if (!latest) return { ok: false, reason: "NO_CODE" };
  if (latest.expiresAt.getTime() <= now.getTime()) return { ok: false, reason: "EXPIRED" };
  if (latest.attempts >= OTP_MAX_ATTEMPTS) return { ok: false, reason: "TOO_MANY_ATTEMPTS" };

  const matches = hashCode(input.userId, input.purpose, input.code.trim()) === latest.codeHash;

  if (!matches) {
    const updated = await db.otpCode.update({
      where: { id: latest.id },
      data: { attempts: { increment: 1 } },
    });
    return {
      ok: false,
      reason: updated.attempts >= OTP_MAX_ATTEMPTS ? "TOO_MANY_ATTEMPTS" : "WRONG_CODE",
    };
  }

  const consumed = await db.otpCode.updateMany({
    where: { id: latest.id, consumedAt: null },
    data: { consumedAt: now, attempts: { increment: 1 } },
  });
  // Someone else consumed it between our read and write.
  if (consumed.count === 0) return { ok: false, reason: "NO_CODE" };

  return { ok: true };
}
