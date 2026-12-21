import { randomBytes, createHash } from "node:crypto";
import type { Role } from "@prisma/client";
import { db } from "@/server/db";
import { ADMIN_2FA_COOKIE, SESSION_COOKIE, SESSION_TTL_DAYS } from "./constants";

export { ADMIN_2FA_COOKIE, SESSION_COOKIE, SESSION_TTL_DAYS };

export type SessionUser = {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  role: Role;
  agencyName: string | null;
  reraNumber?: string | null;
  notifyEmail: boolean;
  notifySms: boolean;
  notifySavedSearches: boolean;
  notifyExpiryReminders: boolean;
  emailVerifiedAt: Date | null;
  phoneVerifiedAt: Date | null;
  /** Set only after the admin passes the authenticator code in this session. */
  secondFactorAt: Date | null;
};

/** The cookie carries this random token. Only its SHA-256 hash is stored. */
export function newSessionToken(): string {
  return randomBytes(32).toString("base64url");
}

export function hashSessionToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function sessionExpiry(from: Date = new Date()): Date {
  return new Date(from.getTime() + SESSION_TTL_DAYS * 24 * 60 * 60 * 1000);
}

export type StartSessionMeta = { ip?: string | null; userAgent?: string | null };

/**
 * Creates a session row and returns the raw token for the cookie.
 * Called after a successful login or OTP verification.
 */
export async function startSession(
  userId: string,
  meta: StartSessionMeta = {},
): Promise<{ token: string; expiresAt: Date }> {
  const token = newSessionToken();
  const expiresAt = sessionExpiry();

  await db.session.create({
    data: {
      tokenHash: hashSessionToken(token),
      userId,
      expiresAt,
      ip: meta.ip ?? null,
      userAgent: meta.userAgent ?? null,
    },
  });

  return { token, expiresAt };
}

/**
 * Returns the user behind a cookie token, or null.
 * An expired session is deleted on sight so stale rows do not pile up.
 */
export async function resolveSession(token: string | undefined): Promise<SessionUser | null> {
  if (!token) return null;

  const session = await db.session.findUnique({
    where: { tokenHash: hashSessionToken(token) },
    include: { user: true },
  });
  if (!session) return null;

  if (session.expiresAt.getTime() <= Date.now()) {
    await db.session.delete({ where: { id: session.id } }).catch(() => {});
    return null;
  }

  if (session.user.status !== "ACTIVE") return null;

  // Refresh lastUsedAt at most every 10 minutes to avoid a write on every request.
  if (Date.now() - session.lastUsedAt.getTime() > 10 * 60 * 1000) {
    await db.session
      .update({ where: { id: session.id }, data: { lastUsedAt: new Date() } })
      .catch(() => {});
  }

  const u = session.user;
  return {
    id: u.id,
    name: u.name,
    email: u.email,
    phone: u.phone,
    role: u.role,
    agencyName: u.agencyName,
    reraNumber: u.reraNumber,
    notifyEmail: u.notifyEmail,
    notifySms: u.notifySms,
    notifySavedSearches: u.notifySavedSearches,
    notifyExpiryReminders: u.notifyExpiryReminders,
    emailVerifiedAt: u.emailVerifiedAt,
    phoneVerifiedAt: u.phoneVerifiedAt,
    secondFactorAt: session.secondFactorAt,
  };
}

/** Marks the current session as having passed the admin second factor. */
export async function markSecondFactorPassed(token: string, now: Date = new Date()): Promise<void> {
  await db.session.updateMany({
    where: { tokenHash: hashSessionToken(token) },
    data: { secondFactorAt: now },
  });
}

export async function endSession(token: string | undefined): Promise<void> {
  if (!token) return;
  await db.session.deleteMany({ where: { tokenHash: hashSessionToken(token) } });
}

/** Used after a password reset: all other browsers must log in again. */
export async function endAllSessions(userId: string): Promise<void> {
  await db.session.deleteMany({ where: { userId } });
}
