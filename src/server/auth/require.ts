import { redirect } from "next/navigation";
import type { Role } from "@prisma/client";
import { getCurrentUser } from "./session";
import type { SessionUser } from "./session-core";

export class HttpError extends Error {
  constructor(
    public status: 401 | 403 | 404,
    message: string,
  ) {
    super(message);
  }
}

/** Pure role check, so the rule can be unit-tested without a request. */
export function isAllowedRole(userRole: Role, role?: Role | Role[]): boolean {
  if (!role) return true;
  return Array.isArray(role) ? role.includes(userRole) : role === userRole;
}

/**
 * The one gate every protected page and action calls.
 * Hidden buttons are not security: the server asks this question on every
 * request, using the session cookie, not anything the browser sent.
 */
export async function requireUser(role?: Role | Role[]): Promise<SessionUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (!isAllowedRole(user.role, role)) redirect("/account/profile?denied=1");
  return user;
}

/** Same check for API routes and server actions: returns null instead of redirecting. */
export async function requireUserOrNull(role?: Role | Role[]): Promise<SessionUser | null> {
  const user = await getCurrentUser();
  if (!user) return null;
  if (!isAllowedRole(user.role, role)) return null;
  return user;
}

/** Ownership check helper: 404 (not 403) so an attacker cannot probe for existence. */
export function assertOwner(ownerId: string, userId: string): void {
  if (ownerId !== userId) throw new HttpError(404, "Not found");
}
