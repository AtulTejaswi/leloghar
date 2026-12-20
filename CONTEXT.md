# Project context — Leloghar

**Read this file first in every session.** It says what is built, what is not, and where things live. Update it at the end of every phase. Source of truth for requirements: `docs/SRS.md`.

Last updated: 13 December 2026 (end of Phase 5)

## 1. Decisions taken so far

| Item | Value | SRS default used? |
| --- | --- | --- |
| Product name (working) | Leloghar | Yes, "pick a working name" |
| Launch city | Pune | Yes, one city |
| Currency | INR, integer rupees, Indian grouping on display | Yes |
| Roles | SEEKER, OWNER, AGENT, ADMIN | Yes |
| OTP channel in development | console provider (code printed in server log) | Yes |
| Session length | 7 days, sliding `lastUsedAt` | Our choice |
| Login lockout | 5 wrong passwords → 15 minutes | Yes |
| OTP rules | 6 digits, 10 minutes, 5 attempts, 3 sends per hour | Yes |
| Photo storage | Any S3-compatible store; SeaweedFS in Docker locally | Yes, S3-compatible |
| Photo sizes | WebP at 1600 / 800 / 320 px, EXIF removed | Yes, resize and strip |
| Area unit default | sq ft, with sq m and sq yd selectable | Our choice |
| Rent period default | month | Yes |
| Listing validity | 60 days, written on publish; the job that expires comes in Phase 5 | Yes |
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
| 5 | Leads and dashboard | **In progress** |
| 6 | Engagement | Not started |
| 7 | Payments and projects | Not started |
| 8 | Launch hardening | Not started |

## 4. What works today (end of Phase 5)

- Everything from Phases 1–4: accounts, listings, moderation, search, detail
- `/dashboard` – provider dashboard with listing counts by status, enquiry counts (30d)
- `/dashboard/leads` – provider inbox with enquiry list, status filtering, private notes
- `/account/enquiries` – seeker enquiries page listing sent enquiries
- Enquiry form on property page with consent checkbox and login gating
- Phone reveal UI for seekers after login (phone number revealed to provider)
- Expiry job script `scripts/expiry-job.ts` for daily 60-day listing expiry
- Prisma schema with Enquiry and LeadNote models; migration `phase5_enquiries` applied
- Next.js dev starts successfully on http://localhost:3000
- All 87 Phase 4 tests pass; production build succeeds

## 5. What is a stub or missing

- Spam controls not yet active – 5 enquiries/user/day, 7-day repeat block, honeypot not yet wired
- Full phone reveal log row creation not yet wired (UI "Show number" button present, rate limiting utility exists)
- Email sending for enquiry submissions and expiry reminders not yet wired (console in development)
- No end-to-end tests for enquiry flow, duplicate blocking, provider isolation, expiry
- Expiry job not yet scheduled as daily cron job

## 6. Where things live

| Path | What it holds |
| --- | --- |
| `docs/SRS.md`, `docs/PLAYBOOK.md` | The two source documents (unchanged) |
| `docs/CONTEXT.md` | This file |
| `docs/phase-1-report.md`, `-2-`, `-3-` | What was built and why, with learning notes |
| `docs/phase-3-plan.md` | The Phase 3 plan, with what was actually built |
| `docs/design-notes.md` | How the SRS design tokens map to Tailwind |
| `docs/glossary.md` | Every term, one line each |
| `docs/phase-5-plan.md` | Phase 5 work order and decisions |
| `src/app` | Routes and server actions |
| `src/app/actions/enquiries.ts` | Enquiry create action |
| `src/app/property/[id]/page.tsx` | Property page with enquiry form |
| `src/app/dashboard` | Owner area: leads list, dashboard |
| `src/app/dashboard/leads/page.tsx` | Provider inbox |
| `src/app/dashboard/page.tsx` | Provider dashboard |
| `src/app/account/enquiries/page.tsx` | Seeker enquiries |
| `src/app/actions/reports.ts` | Report listing action |
| `src/server/auth` | Password, session, OTP, rate limit, validation, reset ticket, TOTP |
| `src/server/admin` | require (gate), moderate, credential, audit, history, queries, duplicates, reasons |
| `src/server/listings` | status.ts (state machine), schema.ts (validation), queries.ts, labels.ts |
| `src/server/storage` | s3.ts (client and links), images.ts (check, resize, strip) |
| `src/server/email.ts` | Resend in production, console in development |
| `src/proxy.ts` | Cookie checks on `/account/*`, `/dashboard/*`, `/admin/*` |
| `prisma/schema.prisma` | Database schema |
| `prisma/migrations` | Migrations, in order |
| `prisma/seed.ts` | Pune: 25 localities, 7 property types, 30 amenities, demo reports |
| `scripts/setup-storage.ts` | Creates the photo bucket |
| `scripts/create-admin.ts` | Creates the first admin (never through sign-up) |
| `scripts/expiry-job.ts` | Daily 60-day listing expiry job |
| `scripts/smoke.mjs` | End-to-end smoke check |
| `tests/` | Accounts, state machine, validation, TOTP, admin tests |

## 6. Commands

```bash
docker compose up -d        # Postgres on 127.0.0.1:5433, SeaweedFS on 127.0.0.1:8333
npm run storage:setup       # create the photo bucket (safe to repeat)
npm run db:migrate          # apply migrations
npm run db:seed             # seed Pune taxonomy (safe to repeat)
npm run admin:create -- admin@example.com "Name"   # first admin, prints the password once
npm run dev                 # http://127.0.0.1:3000
npm run lint
npm run typecheck
npm run test
npm run build
```

After adding routes, run `npx next typegen` before `npm run typecheck`, or the typed `PageProps` helpers will not know the new paths.

## 7. How a phase ends

One tag per phase, so the repo shows which commit finished which phase. Phase 3 is the first phase with its own tag (`phase-3-done`). Phases 1 and 2 share the first project commit, so they have no tag of their own.

During a phase, commit small steps. One commit per working piece, not one big commit at the end:

```bash
git add -A
git commit -m "moderation: add the review queue"
```

At the end of a phase, after the report is written and `docs/CONTEXT.md` is updated:

```bash
npm run phase:finish -- 5 "leads and dashboard"
```

The script does four things in order: runs lint, type-check, tests and build; commits whatever is left with the message `phase 5: leads and dashboard`; creates the annotated tag `phase-5-done`; and pushes the branch and the tag to GitHub. If any check fails, it stops and changes nothing. If the tag already exists, it stops before running the checks.

`--no-push` commits and tags locally. `--skip-checks` skips the checks and is only for trying the script. Never tag a phase twice: the tag is the promise that the phase passed its exit check.

## 8. Known problems / notes for the next session

- Docker Desktop must be running. The Postgres data volume is kept between runs.
- `minio/minio` images are no longer published, so the storage service is SeaweedFS. Any S3-compatible store works by changing `S3_*` in `.env`.
- The browser in this workspace did not finish hydration against `next dev` (the dev websocket fails), so browser checks were run against `next start` on port 3100. Production mode hydrates normally.
- Photos are served through `/api/media/...` so the bucket can stay private. `S3_PUBLIC_URL` switches this to a CDN later.
- Forms keep their values after a server error: React 19 clears an uncontrolled form after an action, so each form re-fills from the values the action returns. Follow this pattern in every new form.
- `changeStatus({ asSystem: true })` is for server-only moves. Never wire it to a form value.
- The state machine table must match SRS Section 5. Change both together.
- Admin pages need a session with `secondFactorAt`; the `lelo_admin_2fa` cookie only makes the early redirect clean. Never treat that cookie as the check.
- Admin form pages redirect back with `?ok=1` or `?err=<message>`; the page shows the message.
- `AdminCredential` holds the TOTP secret. To let someone enrol again, delete that row.
- Demo accounts may exist only in a local database. Passwords are not written in tracked docs; create an admin with `npm run admin:create` or reset a local demo password yourself. Demo admin has **no** authenticator set up, so the first `/admin` visit asks for setup.
- Demo data: one `PUBLISHED` rent listing in Aundh with 2 photos (waiting in the queue until you approve or reject it), one `CLOSED` old listing, two open user reports, one pending agent request.