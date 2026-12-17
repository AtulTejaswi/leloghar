# Project context: Leloghar

**Read this file first in every session.** It says what is built, what is not, and where things live.
Update it at the end of every phase. Source of truth for requirements: `docs/SRS.md`.

Last updated: 17 December 2026 (after UI Improvement Plan Phase 8)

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
| Listing validity | 60 days, written on publish; `scripts/expiry-job.ts` expires listings, not yet scheduled | Yes |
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
| 7 | Payments and projects | **Done**, gateway not connected | `phase-7-payments` |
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
  sheet, sort, pagination, active filter chips, save this search without email alerts.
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

## 5. What is a stub or missing

- No screen adds a **city** or reorders taxonomy lists. ADM-07 is mostly met.
- The audit log has no detail page; a row shows the summary and the entity id.
- Suspending a user does not touch their listings.
- Emails are sent directly (console in development). No queue and no retry yet.
- The expiry script `scripts/expiry-job.ts` flips `PUBLISHED` to `EXPIRED` after 60 days and writes
  a status history row, but it is not scheduled. The 7-day reminder email is not built.
- Saved searches do not send email alerts; the pages say so.
- Payment and admin plan endpoints return 501 until a real gateway is connected. Project listings
  are not built.
- CI runs on every push: lint, `check:kit`, typecheck, test, build, smoke.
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
| `src/app/actions` | Auth, listings, enquiries, favourites, saved searches, reports, payments |
| `src/app/(auth routes)` | `login`, `signup`, `forgot-password`, `reset-password`, `verify`, `apply-agent` |
| `src/app/search`, `src/app/property/[id]` | Public search and property detail pages |
| `src/app/account` | Profile, favourites, saved searches, enquiries sent, shared nav |
| `src/app/admin` | Admin area: queue, listing page, reports, audit, users, taxonomy, agents, 2FA |
| `src/app/dashboard` | Owner area: overview, leads, listings list, new, edit, preview |
| `src/app/design` | `/design` page with every kit component and state |
| `src/app/api` | Presigned uploads, photo attach, photo order, media streaming, favourites |
| `src/components/auth/AuthShell.tsx` | Shared frame for every auth screen |
| `src/components/ui` | Button, Input, PasswordInput, OtpInput, SegmentedControl, Select, Checkbox, Card, Badge, Chip, Notice, Tabs, Modal/Sheet, Toast, Pagination, EmptyState, Skeleton, Icon, PageHeader |
| `src/components/listings` | ListingForm, PhotoUploader, ListingDetail, ListingCard, Gallery, FavoriteButton, ContactPanel, ReportListing |
| `src/server/auth` | Password, session, OTP, rate limit, validation, reset ticket, TOTP |
| `src/server/admin` | require (gate), moderate, credential, audit, history, queries, duplicates, reasons |
| `src/server/listings` | status.ts (state machine), schema.ts (validation), queries.ts, search.ts, labels.ts |
| `src/server/storage` | s3.ts (client and links), images.ts (check, resize, strip) |
| `src/server/email.ts` | Resend in production, console in development |
| `src/proxy.ts` | Cookie checks on `/account/*`, `/dashboard/*`, `/admin/*` |
| `prisma/schema.prisma` | Database schema |
| `prisma/migrations` | Migrations, in order |
| `prisma/seed.ts` | Pune: 25 localities, 7 property types, 30 amenities; demo reports when accounts and a live listing exist |
| `scripts/setup-storage.ts` | Creates the photo bucket |
| `scripts/create-admin.ts` | Creates the first admin (never through sign-up) |
| `scripts/check-kit.mjs` | Fails on hex colours, off-palette classes or raw controls outside the kit |
| `scripts/expiry-job.ts` | Flips `PUBLISHED` listings to `EXPIRED` after 60 days; not scheduled |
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
npm run lint
npm run typecheck
npm run test
npm run build
npm run smoke               # against a running server
npx tsx scripts/expiry-job.ts   # expire listings older than 60 days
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
- Demo admin `admin@leloghar.example` / `qVhvednjYAth` has **no** authenticator set up, so the
  first `/admin` visit asks for setup. Demo owner `rohit.owner@example.com` / `newpass2026`, demo
  seeker `asha.test@example.com` / `punehome2026`.
- Demo data in the local database: four `PUBLISHED` listings (Baner 2 BHK rent with 3 photos and
  its same-locality sibling "3 BHK in Baner with a large balcony" with no photos, Aundh 3 BHK buy,
  Kothrud 1 BHK rent) and one empty `DRAFT`. No open reports or pending agent requests right now.
- `npm run check:kit` scans `src/components/ui`, `src/components/auth`, the auth routes and
  `src/app/account`. Hidden inputs are allowed because they carry values, not user controls.
