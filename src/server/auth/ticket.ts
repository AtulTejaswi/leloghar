import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

export const RESET_TICKET_COOKIE = "lelo_reset";
const TTL_MS = 15 * 60 * 1000;

/**
 * A tiny signed token. It proves "this browser passed the OTP step for user X"
 * without letting the browser pick the user id. Same idea as a JWT, fewer parts.
 */
function sign(payload: string): string {
  const secret = process.env.AUTH_SECRET ?? "";
  return createHmac("sha256", secret).update(payload).digest("base64url");
}

export function createTicketValue(userId: string, now: Date = new Date()): string {
  const payload = `${userId}.${now.getTime() + TTL_MS}`;
  return `${payload}.${sign(payload)}`;
}

export function readTicketValue(value: string | undefined, now: Date = new Date()): string | null {
  if (!value) return null;
  const parts = value.split(".");
  if (parts.length !== 3) return null;
  const [userId, expiresRaw, signature] = parts;
  const payload = `${userId}.${expiresRaw}`;
  const expected = sign(payload);
  const a = Buffer.from(signature);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  if (Number(expiresRaw) <= now.getTime()) return null;
  return userId;
}

export async function setResetTicket(userId: string): Promise<void> {
  const jar = await cookies();
  jar.set(RESET_TICKET_COOKIE, createTicketValue(userId), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: TTL_MS / 1000,
  });
}

export async function getResetUserId(): Promise<string | null> {
  const jar = await cookies();
  return readTicketValue(jar.get(RESET_TICKET_COOKIE)?.value);
}

export async function clearResetTicket(): Promise<void> {
  const jar = await cookies();
  jar.delete(RESET_TICKET_COOKIE);
}
