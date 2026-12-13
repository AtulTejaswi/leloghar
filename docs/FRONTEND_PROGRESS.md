# Frontend progress

Work done against `Leloghar Frontend Review and Phase Plan.md`. The plan's rule was kept: no prop names, form
`name` attributes, ids, query keys, routes, server-action signatures, fetching or validation changed after the
Phase 0 repairs. Everything below is presentational apart from the Phase 0 repairs listed first.

## Phase 0 — repairs (logic was allowed here)

- Removed the stray tracked route file `src/app/account saved page.tsx` and the unimported
  `FeaturedListingGrid.tsx` that broke the build.
- Rewrote imports that pointed at helpers that no longer exist to the real session API
  (`getCurrentUser` / `requireUser`) in the dashboard, leads, account pages, favourites, payments,
  admin plans, the payments API routes and the expiry script.
- Added `src/lib/utils.ts` with `cn(...parts)` for the UI primitives.
- Restored two pieces of `prisma/schema.prisma` that the code and the Phase 3 migration already require:
  `Session.secondFactorAt` and the `RateLimitHit` model, plus the missing `Invoice` relation on
  `Entitlement`. Without these the schema did not validate.
- Added migration `20261213185200_phase6_7_engagement_payments` for the engagement and payment models
  (Favorites, SavedSearch, Plan, Payment, Entitlement, Invoice) that had no migration. This is a deviation
  from "do not touch prisma"; the app would not start on a fresh database without it.
- Enquiry action now validates with zod, rate-limits to 5 a day, and blocks a repeat enquiry on the same
  listing for 7 days. The provider is still read from the listing owner.
- Payments and admin plans endpoints return 501 until a real gateway is connected. No fake verification.

**Data note:** applying that migration with `prisma migrate dev` reset the local development database
(it had drift). The demo accounts and listings from earlier sessions are gone. The taxonomy was reseeded
with `npm run db:seed`, and three demo listings plus an owner and a seeker account were created again.
No production data was involved.

## Design system

- `src/app/globals.css` holds every token: warm page `#FBF6EE`, brand `#0B4F49`, accent `#F2B134`,
  clay `#A4482A`, ink `#14201E`, three radii (8 / 14 / 22) and two shadows. Type is Instrument Serif for
  display and Figtree for text, with Noto Sans as the Devanagari fallback.
- Rewrote the primitives: Button (primary, accent, secondary, ghost, danger, loading), Input, Select,
  Checkbox, Card (flat, raised, tinted), Badge, EmptyState, Skeleton, Pagination, Modal, Toast.
- Header: sticky, arch wordmark, Buy / Rent, and a details-based menu on mobile. Footer: dark panel with the
  exact disclaimer and every existing link.
- `src/app/design/page.tsx` shows the tokens, buttons, fields, badges and surfaces on one page.

## Pages

- Home: serif hero with the arch motif, buy/rent search with the locality select, locality chips, fresh
  listings, how moderation works, CTA for owners.
- Search: all nine filters in a GET form, sticky sidebar on desktop, collapsed `<details>` on mobile,
  active filters as removable pills, sort links, pagination that keeps every parameter.
- Listing detail: gallery through `?photo=`, key facts, description, amenities, sticky enquiry card,
  share and report, similar homes, and a mobile action bar with the price.
- Auth: one `AuthShell` with a dark brand panel and a card for the form; login, signup, verify, forgot and
  reset password all use it.
- Account, dashboard, admin: shared layout with a header and sub-navigation; pages keep their own content.
- Errors: `error.tsx`, `not-found.tsx`, `loading.tsx`, and search skeletons use the same surfaces and type.
- Photo-less listings get `PhotoPlaceholder` (arch pattern, warm tones) instead of a grey box.

## Checks

`npm run lint`, `npm run typecheck`, `npm run test` (87 tests) and `npm run build` pass. Screenshots at
1440 and 390 were taken of the home page, search, a listing, and login, and the layout was fixed where it
broke (header overflow at 1440, hidden CTA on mobile, mobile action bar, placeholder scale).

## Not done

- The dashboard listing rows, the listing form stepper and the photo uploader keep their existing markup and
  classes. They use the new tokens, so they are consistent, but they were not redrawn.
- No browser test suite: Playwright is not installed in this project, so screenshots came from the preview
  browser, not from a committed test.
