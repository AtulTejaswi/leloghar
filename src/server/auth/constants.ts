/**
 * Edge-safe constants. Middleware runs on the edge runtime, where Node modules
 * such as node:crypto and Prisma are not available, so it may only import this file.
 */
export const SESSION_COOKIE = "lelo_session";
export const SESSION_TTL_DAYS = 7;

/**
 * Set only after an admin passes the authenticator code. The proxy reads it to
 * redirect early, which gives a clean 307 instead of a half-drawn page. The real
 * check is still Session.secondFactorAt in the database (ADM-01).
 */
export const ADMIN_2FA_COOKIE = "lelo_admin_2fa";
