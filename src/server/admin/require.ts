import { notFound, redirect } from "next/navigation";
import type { SessionUser } from "@/server/auth/session-core";
import { getCurrentUser } from "@/server/auth/session";
import { adminGate } from "./gate";

export { adminGate } from "./gate";

/**
 * Role based access control for the admin area (ADM-01).
 * Hiding a link is not access control, so every admin page and every admin action
 * calls one of these two functions.
 *
 * A non-admin gets 404, not 403: the admin area should not even confirm that it exists.
 */

/** Admin pages and actions: role plus a second factor passed in THIS session. */
export async function requireAdmin(): Promise<SessionUser> {
  const user = await getCurrentUser();
  const gate = adminGate(user);

  if (gate === "LOGIN") redirect("/login?next=/admin");
  if (gate === "FORBIDDEN") notFound();
  if (gate === "SECOND_FACTOR") redirect("/admin/2fa");
  return user as SessionUser;
}

/** The layout and the 2FA page: role only, because the 2FA page must be reachable. */
export async function requireAdminRole(): Promise<SessionUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/admin");
  if (user.role !== "ADMIN") notFound();
  return user;
}
