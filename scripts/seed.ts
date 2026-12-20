/**
 * Seed runner used by the remediation plan.
 * The real seed lives in prisma/seed.ts so `prisma db seed` and `npm run db:seed`
 * share one source of truth. This wrapper lets scripts call the same code.
 */
import "../prisma/seed";
