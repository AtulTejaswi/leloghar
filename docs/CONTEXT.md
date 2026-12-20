# Project context: Leloghar

**Read this file first in every session.** It says what is built, what is not, and where things live.
Update it at the end of every phase. Source of truth for requirements: `docs/SRS.md`.

Last updated: 20 December 2026 (after client delivery follow-ups)

## 1. Decisions taken so far

| Item | Value | SRS default used? |
| --- | --- | --- |
| Product name (working) | Leloghar | Yes, "pick a working name" |
| Launch city | Pune | Yes, one city |
| Currency | INR, integer rupees, Indian grouping on display | Yes |
| Roles | SEEKER, OWNER, AGENT, ADMIN | Yes |
| OTP channel in development | console provider (code printed in server log) | Yes |
| Session length | 7 days, sliding `lastUsedAt` | Our choice |
| Login lockout | 5 wrong passwords -> 15 minutes | Yes |
| OTP rules | 6 digits, 10 minutes, 5 attempts, 3 sends per hour | Yes |
| Photo storage | Any S3-compatible store; SeaweedFS in Docker locally | Yes, S3-compatible |
| Photo sizes | WebP at 1600 / 800 / 320 px, EXIF removed | Yes, resize and strip |
| Area unit default | sq ft, with sq m and sq yd selectable | Our choice |
| Rent period default | month | Yes |
| Listing validity | 60 days, written on publish; `npm run jobs:daily` expires listings and sends 7-day reminders | Yes |
| Posting by a seeker | One-click switch to an owner account | SRS 3: "one account can be a seeker and an owner" |
| Admin second factor | TOTP (authenticator app), own implementation on `node:crypto` | ADM-01 |
| Admin session | A session needs `secondFactorAt` before any admin page opens | ADM-01 |
| Moderation reasons | Fixed list in `src/server/admin/reasons.ts` plus free text | Yes, "configurable list plus free text" |
| Duplicate hint | Same owner, same locality, price or area within 10 % | LIST-09, informational |
| Suspended user | Sessions deleted at once; listings untouched | ADM-03 |

All changeable values live in `src/config/site.ts` (name, city) or `.env` (secrets, providers, buckets).

## 2. Stack as installed

- Next.js 16.5.1 (App Router), React 19.3.1, TypeScript strict, Tailwind CSS 4.3.3
- PostgreSQL 16 (Docker, host port **5433**), Prisma 6.19
- Storage: SeaweedFS (Docker, host port **8333**), `@aws-sdk/client-s3` with signed upload links,
  `sharp` for resizing
- Auth: own session + OTP code (`bcryptjs` for password hashing), own TOTP module for admins
- Tests: Vitest 3
- Node 25, npm 11 on Windows (commands run in Git Bash)

## 3. Phase status

| Phase | Name | Status |
| --- | --- | --- |
| 0 | Setup (foundation) | **Done** |
| 1 | Accounts (AUTH-01 to AUTH-05) | **Done** |
| 2 | Listings (LIST-01 to LIST-07) | **Done** |
| 3 | Moderation (ADM-01 to ADM-05, ADM-07, LIST-09, LIST-10) | **Done** |
| 4 | Search and detail | **Done** |
| 5 | Leads and dashboard | **Done** | `phase-5-done` |
| 6 | Engagement | **Done** | `phase-6-engagement` |
| 7 | Payments and projects | **Done**, checkout, refunds and featured listings added | `phase-7-payments` |
| 8 | Launch hardening | Not started |

UI Improvement Plan (`Leloghar-UI-Improvement-Plan.md`): phases 0 to 8 are **done** and committed
without separate tags. Details are in `docs/FRONTEND_PROGRESS.md`.

## 4. What works today

- Accounts, listing form with autosave, photo upload, nine-state lifecycle, owner actions, preview.
- `/admin`, reachable only by an `ADMIN` account that also passed the authenticator code in this
  session. A non-admin gets 404; a guest gets the login page.
- Second factor: enrol with a secret and an `otpauth` link, 8 one-time backup codes, a used code
  cannot be replayed, 10 tries per 15 minutes.
- Review queue, oldest first, with photos, owner details and a "possible duplicate" hint.
- Approve, request changes, reject with a required reason; the owner gets one email and sees the
  reason and the history on the preview page.
- Suspend and restore a listing, suspend and restore a user (with a required reason).
- Reports queue with an outcome; agent request approval that grants the `AGENT` role.
- Audit log with filters and keyset pagination; append-only, no edit or delete path.
- Taxonomy screens: add and hide localities and amenities, rename property types.
- `ListingStatusHistory` row for every status move, written in the same transaction as the move.
- Home page: search block over real localities, browse by locality, newest listings, trust block.
- `/search`: list and grid views, filters in the URL, 280 px desktop filter column, mobile filter
  sheet, sort, pagination, active filter chips, save this search; daily email alerts list new matches.
- `/property/[id]`: gallery with full-screen lightbox, key facts, price details, amenities,
  locality only, contact panel with logged phone reveal (`PHONE_REVEALED` in the audit log),
  enquiry form, report dialog, similar homes, status banners for paused/closed/expired listings,
  and JSON-LD plus Open Graph / Twitter tags with the cover photo for live listings.
- Auth screens: one `AuthShell` (left-aligned form, short aside on desktop), segmented signup
  choice, six-box `OtpInput` with expiry countdown, paste and resend limit, `PasswordInput` with
  Show/Hide and strength words.
- `/account`: left nav on desktop and tab strip on phones; profile grouped into contact details,
  password, owner switch and agent application; favourites grid with Undo toast; saved searches
  with filter chips; enquiries sent list.
- `/dashboard`: "Needs your attention" list (changes requested, expiring in 7 days, new enquiries),
  recent listings and enquiries. `/dashboard/listings`: status tabs, desktop table and phone cards,
  row menu with confirm dialogs. `/dashboard/leads`: two-pane inbox with status tabs, listing
  filter, call/WhatsApp links (consent only), status update and private notes.
- Listing form: live `ListingCard` side preview, review checklist, step progress on phones, field
  error summary, drop-zone photo uploader with per-file progress and drag reorder, and
  "Saved HH:MM" autosave text.
- Design kit: tokens in `src/app/globals.css`, components in `src/components/ui`, `/design` page.
  `npm run check:kit` scans the kit, `src/components/auth`, auth routes, `src/app/account`,
  `src/app/dashboard` and `src/components/listings`.
- The public report action writes to the admin reports queue.
- `/pricing`: Razorpay hosted checkout for featured-listing plans, with listing choice,
  payment status poll and `Payments` page in the account area for payments, invoices and refunds.
- Paid placement: captured webhook sets `Listing.featuredUntil`; active listings sort first in
  search and carry a `Sponsored` badge on cards and the property page. Expired flags are cleared
  before search queries and by the daily job. A processed refund removes the placement.
- Every payment webhook request is logged in `PaymentWebhookEvent`; refund events create `Refund`
  rows. Admin Plans shows recent payments, entitlements, refunds and webhook events.
- `/account/data`: download all own data as JSON (`GET /api/account/export`) and close the account
  with password confirmation. Closure anonymises the profile, closes all listings, removes sessions,
  favourites, saved searches and pending email, and keeps enquiry, payment, invoice and audit records.
- Security: all routes send Content-Security-Policy, nosniff, frame-deny, referrer, permissions and
  (in production) HSTS headers. `npm run check:secrets` scans tracked files for keys in CI. Payment
  order creation is rate limited (20 per hour per user).
- Operations: `GET /api/health` checks the database with a timeout (200 or 503, no-store). Every
  response has `x-request-id` from the proxy, and logs include `requestId`. Server errors send one
  deduplicated alert to `ALERT_WEBHOOK_URL` or `ERROR_WEBHOOK_URL`. `npm run check:uptime` checks
  health and alerts; `npm run smoke:post` runs read-only checks after deploy; `npm run db:backup`
  and `npm run db:restore-test` (plus daily Backup and 15-minute Uptime workflows) cover backups,
  restore tests and uptime.
- New enquiries queue an email to the owner (unless listing emails are off) and send it at once.
- Notification emails (enquiries, expiry reminders, saved-search alerts) use an outbox with retry,
  backoff, deduplication and one-click unsubscribe links. Profile has separate switches for
  listing/enquiry emails, saved-search alerts and expiry reminders.

## 5. What is a stub or missing

- No screen adds a **city** or reorders taxonomy lists. ADM-07 is mostly met.
- The audit log has no detail page; a row shows the summary and the entity id.
- Suspending a user does not touch their listings.
- Moderation decision emails still go directly through `sendEmail`, not the outbox.
- The daily email job and expiry script are built (`npm run jobs:daily`, `npm run jobs:emails`) but no
  scheduler is included in the repo. Set one up on the host, as in `docs/operations.md`.
- Saved-search alerts are daily only; the account page has no choice of daily or weekly.
- Project listings are not built. Refunds are tracked from Razorpay webhooks; there is no admin
  button to start a refund from the site.
- CI runs on every push: lint, `check:kit`, `check:secrets`, typecheck, test, build, smoke and Playwright.
- Phases 3 to 7 have tags. The UI Improvement Plan phases 0 to 7 are committed on `main` without
  separate tags.

## 6. Where things live

| Path | What it holds |
| --- | --- |
| `docs/SRS.md`, `docs/PLAYBOOK.md` | The two source documents (unchanged) |
| `docs/CONTEXT.md` | This file |
| `docs/FRONTEND_PROGRESS.md` | What each frontend UI phase changed and what is left |
| `docs/deploy.md`, `docs/operations.md` | Staging deploy steps, backup and restore |
| `docs/phase-1-report.md`, `-2-`, `-3-`, `phase-4-report.md` | What was built and why, with learning notes |
| `docs/phase-3-plan.md`, `phase-5-plan.md` | Phase plans, with what was actually built |
| `docs/design-notes.md` | How the SRS design tokens map to Tailwind and the kit |
| `docs/glossary.md` | Every term, one line each |
| `src/app` | Routes and server actions |
| `src/app/actions` | Auth, account, listings, enquiries, favourites, saved searches, reports, payments |
| `src/app/(auth routes)` | `login`, `signup`, `forgot-password`, `reset-password`, `verify`, `apply-agent` |
| `src/app/search`, `src/app/property/[id]` | Public search and property detail pages |
| `src/app/account` | Profile, favourites, saved searches, enquiries sent, shared nav |
| `src/app/admin` | Admin area: queue, listing page, reports, audit, users, taxonomy, agents, 2FA |
| `src/app/dashboard` | Owner area: overview, leads, listings list, new, edit, preview |
| `src/app/design` | `/design` page with every kit component and state |
| `src/app/api` | Presigned uploads, photo attach, photo order, media streaming, favourites, payments, unsubscribe |
| `src/app/pricing`, `src/app/account/payments` | Checkout screen and payment/invoice history |
| `src/app/account/data`, `src/app/api/account/export` | Data download and account closure screen |
| `next.config.ts`, `scripts/check-secrets.mjs` | Security headers and secret scan |
| `src/app/api/health`, `src/server/health.ts` | Health endpoint (database check with timeout) |
| `src/lib/monitoring.ts`, `src/proxy.ts` | Request IDs, JSON logs and error alerts |
| `scripts/check-uptime.mjs`, `scripts/post-deploy-smoke.mjs` | Uptime check and read-only post-deploy smoke |
| `scripts/backup-db.sh`, `scripts/restore-test.sh` | Backup and tagged restore test |
| `.github/workflows/uptime.yml`, `backup.yml` | Scheduled uptime check and backup with restore test |
| `src/server/payments/featured.ts`, `src/lib/featured.ts` | Sponsored placement cleanup and active check |
| `src/components/auth/AuthShell.tsx` | Shared frame for every auth screen |
| `src/components/ui` | Button, Input, PasswordInput, OtpInput, SegmentedControl, Select, Checkbox, Card, Badge, Chip, Notice, Tabs, Modal/Sheet, Toast, Pagination, EmptyState, Skeleton, Icon, PageHeader |
| `src/components/listings` | ListingForm, PhotoUploader, ListingDetail, ListingCard, Gallery, FavoriteButton, ContactPanel, ReportListing |
| `src/server/auth` | Password, session, OTP, rate limit, validation, reset ticket, TOTP |
| `src/server/admin` | require (gate), moderate, credential, audit, history, queries, duplicates, reasons |
| `src/server/listings` | status.ts (state machine), schema.ts (validation), queries.ts, search.ts, labels.ts |
| `src/server/storage` | s3.ts (client and links), images.ts (check, resize, strip) |
| `src/server/email.ts`, `src/server/email-outbox.ts` | Resend in production, console in development; outbox with retry and unsubscribe headers |
| `src/server/jobs` | Expiry, expiry reminders, saved-search alerts and daily runner |
| `src/server/unsubscribe.ts`, `src/app/unsubscribe/[token]` | Signed unsubscribe page and API (`/api/unsubscribe`) |
| `src/proxy.ts` | Cookie checks on `/account/*`, `/dashboard/*`, `/admin/*` |
| `prisma/schema.prisma` | Database schema |
| `prisma/migrations` | Migrations, in order |
| `prisma/seed.ts` | Pune: 25 localities, 7 property types, 30 amenities; demo reports when accounts and a live listing exist |
| `scripts/setup-storage.ts` | Creates the photo bucket |
| `scripts/create-admin.ts` | Creates the first admin (never through sign-up) |
| `scripts/check-kit.mjs` | Fails on hex colours, off-palette classes or raw controls outside the kit |
| `scripts/expiry-job.ts` | Flips `PUBLISHED` listings to `EXPIRED` after 60 days |
| `scripts/run-jobs.ts`, `scripts/send-emails.ts` | Daily job runner and email retry worker for a scheduler |
| `scripts/smoke.mjs` | End-to-end smoke check against a running app |
| `tests/` | Accounts, state machine, validation, TOTP, admin, search tests |

## 7. Commands

```bash
docker compose up -d        # Postgres on 127.0.0.1:5433, SeaweedFS on 127.0.0.1:8333
npm run storage:setup       # create the photo bucket (safe to repeat)
npm run db:migrate          # apply migrations
npm run db:seed             # seed Pune taxonomy (safe to repeat)
npm run admin:create -- admin@example.com "Name"   # first admin, prints the password once
npm run dev                 # http://127.0.0.1:3000
npm run check:kit
npm run check:secrets
npm run lint
npm run typecheck
npm run test
npm run build
npm run smoke               # against a running server (creates a temporary listing)
npm run smoke:post          # read-only check of a deployed URL (SMOKE_BASE_URL)
npm run check:uptime        # health check with alert (UPTIME_URL)
npm run db:backup           # local Docker or BACKUP_DATABASE_URL
npm run db:restore-test     # restore newest dump into a temporary local database
npx tsx scripts/expiry-job.ts   # expire listings older than 60 days
npm run jobs:daily             # expire, queue reminders and saved-search alerts, send due email
npm run jobs:emails            # retry due outbox emails (run every 5-15 minutes)
```

After adding routes, run `npx next typegen` before `npm run typecheck`, or the typed `PageProps`
helpers will not know the new paths.

## 8. How a phase ends

One tag per phase, so the repo shows which commit finished which phase. Phases 3 to 7 have tags:
`phase-3-done`, `phase-4-done`, `phase-5-done`, `phase-6-engagement` and `phase-7-payments`.
Phases 1 and 2 share the first project commit, so they have no tag of their own. The UI Improvement
Plan (phases 0 to 7) used one commit per phase on `main` and no tags.

During a phase, commit small steps. One commit per working piece, not one big commit at the end:

```bash
git add -A
git commit -m "moderation: add the review queue"
```

At the end of a phase, after the report is written and `docs/CONTEXT.md` is updated:

```bash
npm run phase:finish -- 4 "search and detail"
```

The script does four things in order: runs lint, type-check, tests and build; commits whatever is
left with the message `phase 4: search and detail`; creates the annotated tag `phase-4-done`; and
pushes the branch and the tag to GitHub. If any check fails, it stops and changes nothing. If the
tag already exists, it stops before running the checks.

`--no-push` commits and tags locally. `--skip-checks` skips the checks and is only for trying the
script. Never tag a phase twice: the tag is the promise that the phase passed its exit check.

## 9. Known problems / notes for the next session

- Docker Desktop must be running. The Postgres data volume is kept between runs.
- `minio/minio` images are no longer published, so the storage service is SeaweedFS. Any S3-compatible
  store works by changing `S3_*` in `.env`.
- The browser in this workspace did not finish hydration against `next dev` (the dev websocket fails),
  so browser checks were run against `next start` on port 3100. Production mode hydrates normally.
- Photos are served through `/api/media/...` so the bucket can stay private. `S3_PUBLIC_URL` switches
  this to a CDN later.
- Forms keep their values after a server error: React 19 clears an uncontrolled form after an action,
  so each form re-fills from the values the action returns. Follow this pattern in every new form.
- `changeStatus({ asSystem: true })` is for server-only moves. Never wire it to a form value.
- The state machine table must match SRS Section 5. Change both together.
- Admin pages need a session with `secondFactorAt`; the `lelo_admin_2fa` cookie only makes the early
  redirect clean. Never treat that cookie as the check.
- Admin form pages redirect back with `?ok=1` or `?err=<message>`; the page shows the message.
- `AdminCredential` holds the TOTP secret. To let someone enrol again, delete that row.
- Demo accounts exist only in a local database. Passwords are not stored in tracked docs. Create
  an admin with `npm run admin:create`, and reset local demo passwords yourself. The demo admin has
  **no** authenticator set up, so the first `/admin` visit asks for setup.
- Demo data in the local database: four `PUBLISHED` listings (Baner 2 BHK rent with 3 photos and
  its same-locality sibling "3 BHK in Baner with a large balcony" with no photos, Aundh 3 BHK buy,
  Kothrud 1 BHK rent) and one empty `DRAFT`. No open reports or pending agent requests right now.
- `npm run check:kit` scans `src/components/ui`, `src/components/auth`, the auth routes and
  `src/app/account`. Hidden inputs are allowed because they carry values, not user controls.
