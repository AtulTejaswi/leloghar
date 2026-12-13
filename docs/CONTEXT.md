# Project context �?" Leloghar

**Read this file first in every session.** It says what is built, what is not, and where things live.
Update it at the end of every phase. Source of truth for requirements: `docs/SRS.md`.

Last updated: 13 December 2026 (end of Phase 3)

## 1. Decisions taken so far

| Item | Value | SRS default used? |
| --- | --- | --- |
| Product name (working) | Leloghar | Yes, "pick a working name" |
| Launch city | Pune | Yes, one city |
| Currency | INR, integer rupees, Indian grouping on display | Yes |
| Roles | SEEKER, OWNER, AGENT, ADMIN | Yes |
| OTP channel in development | console provider (code printed in server log) | Yes |
| Session length | 7 days, sliding `lastUsedAt` | Our choice |
| Login lockout | 5 wrong passwords �+' 15 minutes | Yes |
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
| 5 | Leads and dashboard | In progress |
| 6 | Engagement | **Done** | `phase-6-engagement` |
| 7 | Payments and projects | **In progress** |
| 8 | Launch hardening | Not started |

## 4. What works today (end of Phase 3)

- Everything from Phases 1 and 2: accounts, listing form with autosave, photo upload, nine-state
  lifecycle, owner actions, preview.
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

## 5. What is a stub or missing

- No screen adds a **city** or reorders taxonomy lists. ADM-07 is mostly met.
- The audit log has no detail page; a row shows the summary and the entity id.
- Suspending a user does not touch their listings.
- Emails are sent directly (console in development). No queue and no retry until Phase 5.
- No expiry job (LIST-08, Phase 5): `expiresAt` is written, nothing flips `PUBLISHED` �+' `EXPIRED`.
- `/property/[id]-[slug]` and `/search?type=buy` are live; the public report button writes to the admin queue.
- CI runs on every push: lint, typecheck, test, build, smoke.
- All four phases 0�?"4 are committed and tagged.

## 6. Where things live

| Path | What it holds |
| --- | --- |
| `docs/SRS.md`, `docs/PLAYBOOK.md` | The two source documents (unchanged) |
| `docs/CONTEXT.md` | This file |
| `docs/phase-1-report.md`, `-2-`, `-3-` | What was built and why, with learning notes |
| `docs/phase-3-plan.md` | The Phase 3 plan, with what was actually built |
| `docs/design-notes.md` | How the SRS design tokens map to Tailwind |
| `docs/glossary.md` | Every term, one line each |
| `src/app` | Routes and server actions |
| `src/app/actions/auth.ts`, `listings.ts` | Account actions, listing actions |
| `src/app/admin` | Admin area: queue, listing page, reports, audit, users, taxonomy, agents, 2FA |
| `src/app/admin/actions.ts` | Every admin form action |
| `src/app/dashboard` | Owner area: listings list, new, edit, preview |
| `src/app/api` | Presigned uploads, photo attach, photo order, media streaming |
| `src/components/ui` | Button, Input, Select, Checkbox, Card, Badge, Modal, Toast, Pagination, EmptyState, Skeleton |
| `src/components/listings` | ListingForm, PhotoUploader, ListingDetail, ListingCard |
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
| `tests/` | Accounts, state machine, validation, TOTP, admin tests |

## 7. Commands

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

After adding routes, run `npx next typegen` before `npm run typecheck`, or the typed `PageProps`
helpers will not know the new paths.

## 8. How a phase ends

One tag per phase, so the repo shows which commit finished which phase. Phase 3 is the first
phase with its own tag (`phase-3-done`). Phases 1 and 2 share the first project commit, so they
have no tag of their own.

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
- Demo admin `admin@leloghar.example` / `review-team-2026` has **no** authenticator set up, so the
  first `/admin` visit asks for setup. Demo owner `rohit.owner@example.com` / `newpass2026`, demo
  seeker `asha.test@example.com` / `punehome2026`.
- Demo data: one `PUBLISHED` rent listing in Aundh with 2 photos (waiting in the queue until you
  approve or reject it), one `CLOSED` old listing, two open user reports, one pending agent request.
