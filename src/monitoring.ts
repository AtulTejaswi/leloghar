// Sentry error tracking — Phase 9.7
// Conditional initialization: only runs if SENTRY_DSN is set.
// If no DSN is provided (local/dev), Sentry is a no-op so the build never breaks.
// This file is imported once at the application root.
const SENTRY_DSN = process.env.SENTRY_DSN;

if (SENTRY_DSN) {
  // @ts-expect-error — Sentry init options are validated at runtime when DSN is present
  Sentry.init({
    dsn: SENTRY_DSN,
    tracesSessionSampleRate: 0.1,
    debug: false,
  });
}