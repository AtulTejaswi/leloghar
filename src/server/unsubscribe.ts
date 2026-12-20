import { createHmac, timingSafeEqual } from "node:crypto";
import { appUrl } from "@/lib/app-url";
import { db } from "@/server/db";

export const UNSUBSCRIBE_SCOPES = ["saved-searches", "expiry-reminders", "listing-emails"] as const;
export type UnsubscribeScope = (typeof UNSUBSCRIBE_SCOPES)[number];

export const unsubscribeLabel: Record<UnsubscribeScope, string> = {
  "saved-searches": "saved search alert",
  "expiry-reminders": "listing expiry reminder",
  "listing-emails": "listing and enquiry",
};

function isScope(value: string): value is UnsubscribeScope {
  return (UNSUBSCRIBE_SCOPES as readonly string[]).includes(value);
}

function secret(): string {
  const value = process.env.AUTH_SECRET;
  if (!value) throw new Error("AUTH_SECRET is required to sign unsubscribe links.");
  return value;
}

function signature(payload: string): string {
  return createHmac("sha256", secret()).update(payload).digest("base64url");
}

/** Signed token used in email links. It contains no secret and needs no database row. */
export function signUnsubscribeToken(userId: string, scope: UnsubscribeScope): string {
  const payload = Buffer.from(`${userId}:${scope}`).toString("base64url");
  return `${payload}.${signature(payload)}`;
}

export function readUnsubscribeToken(token: string): { userId: string; scope: UnsubscribeScope } | null {
  const [payload, provided] = token.split(".");
  if (!payload || !provided) return null;

  const expected = signature(payload);
  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;

  const decoded = Buffer.from(payload, "base64url").toString("utf8");
  const separator = decoded.lastIndexOf(":");
  if (separator <= 0) return null;

  const userId = decoded.slice(0, separator);
  const scope = decoded.slice(separator + 1);
  if (!userId || !isScope(scope)) return null;
  return { userId, scope };
}

export function unsubscribePageUrl(userId: string, scope: UnsubscribeScope): string {
  return `${appUrl()}/unsubscribe/${signUnsubscribeToken(userId, scope)}`;
}

export function unsubscribeApiUrl(userId: string, scope: UnsubscribeScope): string {
  return `${appUrl()}/api/unsubscribe?token=${encodeURIComponent(signUnsubscribeToken(userId, scope))}`;
}

/** Turns off one email category. Safe to call more than once. */
export async function applyUnsubscribeToken(
  token: string,
): Promise<{ ok: true; scope: UnsubscribeScope; email: string | null } | { ok: false; error: string }> {
  const parsed = readUnsubscribeToken(token);
  if (!parsed) return { ok: false, error: "This unsubscribe link is not valid." };

  const data =
    parsed.scope === "saved-searches"
      ? { notifySavedSearches: false }
      : parsed.scope === "expiry-reminders"
        ? { notifyExpiryReminders: false }
        : { notifyEmail: false };

  try {
    const user = await db.user.update({
      where: { id: parsed.userId },
      data,
      select: { email: true },
    });
    return { ok: true, scope: parsed.scope, email: user.email };
  } catch {
    return { ok: false, error: "This unsubscribe link is not valid." };
  }
}
