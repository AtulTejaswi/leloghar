import { createHash } from "node:crypto";
import { db } from "@/server/db";
import { site } from "@/config/site";
import {
  generateRecoveryCodes,
  generateTotpSecret,
  otpauthUrl,
  verifyTotpCode,
} from "@/server/auth/totp";

/**
 * The admin second factor (ADM-01).
 * The secret lives in its own table, never in the User row, so a profile dump
 * does not leak a way into the admin area.
 */

function hashRecoveryCode(code: string): string {
  return createHash("sha256").update(code.replace(/[\s-]/g, "").toUpperCase()).digest("hex");
}

export function getAdminCredential(userId: string) {
  return db.adminCredential.findUnique({ where: { userId } });
}

export type Enrolment = { secret: string; recoveryCodes: string[]; otpauth: string; account: string };

/**
 * Starts (or restarts) enrolment: a new secret, new recovery codes, still
 * unconfirmed until the admin enters one working code.
 */
export async function startEnrolment(user: { id: string; email: string | null; phone: string | null }): Promise<Enrolment> {
  const secret = generateTotpSecret();
  const recoveryCodes = generateRecoveryCodes();
  const account = user.email ?? user.phone ?? user.id;

  await db.adminCredential.upsert({
    where: { userId: user.id },
    create: {
      userId: user.id,
      secret,
      recoveryCodeHashes: recoveryCodes.map(hashRecoveryCode),
    },
    update: {
      secret,
      confirmedAt: null,
      lastUsedStep: null,
      recoveryCodeHashes: recoveryCodes.map(hashRecoveryCode),
    },
  });

  return { secret, recoveryCodes, otpauth: otpauthUrl({ issuer: site.name, account, secret }), account };
}

export type SecondFactorResult = { ok: true } | { ok: false; error: string };

/** Called right after enrolment. Proves the phone and the server hold the same secret. */
export async function confirmEnrolment(userId: string, code: string, now = new Date()): Promise<SecondFactorResult> {
  const credential = await getAdminCredential(userId);
  if (!credential) return { ok: false, error: "Start the setup again." };

  const accepted = verifyTotpCode(credential.secret, code, { now, lastUsedStep: credential.lastUsedStep });
  if (!accepted) return { ok: false, error: "That code is not correct. Check the time on your phone and try the next code." };

  await db.adminCredential.update({
    where: { userId },
    data: { confirmedAt: now, lastUsedStep: accepted.step },
  });
  return { ok: true };
}

/**
 * Checks a code (or a recovery code) and marks the session as passed.
 * The caller must already know the user is an admin.
 */
export async function verifySecondFactor(
  userId: string,
  code: string,
  options: { now?: Date } = {},
): Promise<SecondFactorResult> {
  const now = options.now ?? new Date();
  const credential = await getAdminCredential(userId);
  if (!credential) return { ok: false, error: "Set up the authenticator app first." };
  if (!credential.confirmedAt) return { ok: false, error: "Finish the authenticator setup first." };

  const accepted = verifyTotpCode(credential.secret, code, { now, lastUsedStep: credential.lastUsedStep });
  if (accepted) {
    await db.adminCredential.update({
      where: { userId },
      data: { lastUsedStep: accepted.step },
    });
    return { ok: true };
  }

  // A recovery code works once, then it is removed.
  const hash = hashRecoveryCode(code);
  if (credential.recoveryCodeHashes.includes(hash)) {
    await db.adminCredential.update({
      where: { userId },
      data: { recoveryCodeHashes: credential.recoveryCodeHashes.filter((item) => item !== hash) },
    });
    return { ok: true };
  }

  return { ok: false, error: "That code is not correct." };
}
