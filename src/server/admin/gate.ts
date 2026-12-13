import type { SessionUser } from "@/server/auth/session-core";

/**
 * The admin rule, as a pure function, so it can be tested without a request.
 * require.ts turns each answer into a redirect or a 404.
 */
export type AdminGate = "LOGIN" | "FORBIDDEN" | "SECOND_FACTOR" | "OK";

export function adminGate(user: SessionUser | null): AdminGate {
  if (!user) return "LOGIN";
  if (user.role !== "ADMIN") return "FORBIDDEN";
  // A password alone is not enough for an admin session.
  if (!user.secondFactorAt) return "SECOND_FACTOR";
  return "OK";
}
