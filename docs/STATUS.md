# Leloghar — Project Status

Single source of truth for where the project stands. Updated after each phase of the
99acres gap plan (`LELOGHAR_99ACRES_GAP_PLAN.md`).

**Last updated:** 21 December 2026
**Current release:** v1.0.0-client-ready
**Branch:** `main`

## Quality gate

Run before every commit:

```bash
npm run lint
npm run typecheck
npm run test
npm run build
```

## Gap plan progress

| Phase | Scope | Status |
|-------|-------|--------|
| 0 | Foundations & hygiene (FKs, read-path writes, enums, JSON, docs, CI drift) | ✅ Complete |
| 1 | SEO & landing pages | ✅ Complete |
| 2 | Search & filter parity | ✅ Complete |
| 3 | Trust & verification (tiers, visits, RERA, freshness, poster trust, photo/text hints) | ✅ Complete |
| 4 | Property page depth | ⏳ Pending |
| 5 | Owner & agent tools | ⏳ Pending |
| 6 | Seeker engagement & market data | ⏳ Pending |
| 7 | Monetisation expansion | ⏳ Pending |
| 8 | Builders & projects | ⏳ Pending |
| 9 | Platform scale (PWA, i18n, multi-city, caching) | ⏳ Pending |

## Completed core phases

- Phase 0–4: accounts, listings, moderation, search, property pages
- Phase 5: enquiries, provider inbox, expiry
- Phase 6: favorites, saved searches
- Phase 7: plans, Razorpay payments, entitlements, invoices, refunds

## Environment

- Launch city: Pune. Currency: INR. OTP provider: console (dev).
- Payments return `503` when Razorpay keys are absent.
- Schema is applied with `npx prisma migrate deploy`; tests hit Postgres on port 5433.
- Legal contact values are env-driven: `SUPPORT_EMAIL`, `GRIEVANCE_EMAIL`, `GRIEVANCE_OFFICER`.
- Featured-placement cleanup: `npm run jobs:cleanup` (schedule every 5–15 min).

## Phase notes

- Phase 2: see `docs/SEARCH.md`.
- Phase 3: see `docs/VERIFICATION.md` (physical verification badge validity,
  owner visit requests, RERA “as supplied”, day 20/40 freshness checks,
  poster trust, perceptual-hash duplicate hints and description screening).
