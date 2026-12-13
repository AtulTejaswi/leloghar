import { cookies } from "next/headers";
import {
  ADMIN_2FA_COOKIE,
  SESSION_COOKIE,
  SESSION_TTL_DAYS,
  endSession,
  resolveSession,
  markSecondFactorPassed,
  startSession,
  type SessionUser,
  type StartSessionMeta,
} from "./session-core";

/**
 * Browser-side half of sessions: read and write the httpOnly cookie.
 * httpOnly means JavaScript in the page cannot read the token, which blocks
 * the most common session-theft trick (malicious script reading document.cookie).
 */
export async function getCurrentUser(): Promise<SessionUser | null> {
  const jar = await cookies();
  return resolveSession(jar.get(SESSION_COOKIE)?.value);
}

export async function beginSession(userId: string, meta: StartSessionMeta = {}): Promise<void> {
  const { token, expiresAt } = await startSession(userId, meta);
  const jar = await cookies();
  jar.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: expiresAt,
    maxAge: SESSION_TTL_DAYS * 24 * 60 * 60,
  });
}

/** Only the current browser is marked, so other sessions still need the code. */
export async function passAdminSecondFactor(): Promise<void> {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (!token) return;

  await markSecondFactorPassed(token);
  jar.set(ADMIN_2FA_COOKIE, "1", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 12 * 60 * 60,
  });
}

export async function clearSession(): Promise<void> {
  const jar = await cookies();
  await endSession(jar.get(SESSION_COOKIE)?.value);
  jar.delete(SESSION_COOKIE);
  // Logging out also forgets the second factor for this browser.
  jar.delete(ADMIN_2FA_COOKIE);
}
