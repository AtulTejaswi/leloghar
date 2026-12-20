# Leloghar

A property marketplace for Pune: post a listing, search homes, send enquiries.
Every new listing is checked by a person before it goes live.

Built with Next.js (App Router) + TypeScript, Tailwind CSS, PostgreSQL + Prisma, and S3-compatible
photo storage.

## What is built

- **Accounts:** sign-up with email or mobile, six-box OTP verification with expiry countdown and
  resend limit, login, logout, password reset with strength hints, and a profile grouped into contact
  details, password, owner switch and agent application. Rate limits and lockout are in place.
- **Listings:** six-step listing form with autosave, photo upload with resizing, nine-state
  lifecycle, owner actions (submit, pause, resume, close, renew, delete draft) and a preview page.
- **Moderation:** admin area with an authenticator-app second factor, review queue, approve /
  request changes / reject with a reason, suspend and restore, user reports, agent requests, taxonomy
  screens, an append-only audit log and a status history for every listing.
- **Search and property page:** list and grid views, filters in the URL, desktop filter column and a
  mobile filter sheet, save-this-search, gallery with a full-screen lightbox, contact panel with a
  logged phone reveal, JSON-LD and Open Graph / Twitter tags, and similar homes.
- **Account area and engagement:** favourites grid with an Undo toast on removal, saved searches
  with filter chips, enquiries sent list, owner dashboard and leads.
- **Design kit:** shared components in `src/components/ui`, design tokens in `src/app/globals.css`,
  and `npm run check:kit` to keep auth, account and kit screens on-system.

UI improvement phases 0 to 7 are done. See `docs/FRONTEND_PROGRESS.md` for the details.
Payments and project listings are not built yet; the payment endpoints return 501 until a real
gateway is connected.

## Setup

You need Node 22 or newer and Docker Desktop running.

```bash
cp .env.example .env      # then edit AUTH_SECRET
docker compose up -d      # Postgres on 127.0.0.1:5433, photo storage on 127.0.0.1:8333
npm install
npm run storage:setup     # create the photo bucket
npx prisma migrate dev    # create the tables
npm run db:seed           # Pune: 25 localities, property types, amenities
npm run admin:create -- admin@example.com "Review Team"   # prints a password once
npm run dev               # http://127.0.0.1:3000
```

Local photo storage is SeaweedFS, which speaks the S3 API. MinIO images are no longer published.
For production set `S3_ENDPOINT`, `S3_BUCKET`, `S3_ACCESS_KEY_ID` and `S3_SECRET_ACCESS_KEY` to your
Cloudflare R2 or AWS S3 values. No code changes are needed.

## Checks

```bash
npm run check:kit
npm run lint
npm run typecheck
npm run test
npm run build
npm run test:e2e   # Playwright: build first, or set PW_USE_DEV=1 with a free port 3000
```

`npm run test:e2e` runs the browser flows in Chromium on a desktop and a phone view.
It needs the seeded database (or any database with the Pune city row) and the Playwright browser:
`npx playwright install chromium`. In CI it runs after the build and seed steps.

## Payments

Payments use Razorpay. Set `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET` and
`RAZORPAY_WEBHOOK_SECRET` in `.env` to switch them on. Point the Razorpay webhook at
`/api/payments/webhook` with the `payment.captured`, `order.paid` and `payment.failed` events.
Without the keys, `POST /api/payments` returns `503` and no order is made. See `docs/API.md`
for the full HTTP API reference, and set `ERROR_WEBHOOK_URL` if you want server errors posted
to an external collector.

## End of a phase

Each finished phase gets one commit and one tag, so the repo shows where a phase ended.
Commit small steps while you work, then run this once at the end:

```bash
npm run phase:finish -- 4 "search and detail"
```

It runs the checks, commits what is left, tags the commit `phase-4-done` and pushes both. It
stops without changing anything when a check fails or the tag already exists.

Tests use the same database. They create users with a `test-` prefix and delete them after the run.

## Sign-up codes in development

`OTP_PROVIDER=console` means no SMS or email is sent. The 6-digit code is printed in the terminal
that runs `npm run dev`:

```
[OTP:console] to=you@example.com channel=EMAIL purpose=SIGNUP code=482913 (valid 10 min)
```

## The admin area

Only an `ADMIN` account can open `/admin`, and it must also enter a 6-digit code from an
authenticator app. Use `npm run admin:create` for the first admin: the sign-up form cannot grant the
role. The first visit to `/admin` shows the setup: add the key to an app, confirm one code, and write
down the 8 backup codes. If the phone is lost, an admin can enrol again after someone deletes the
`admin_credentials` row for that account.

## Where to read next

- `docs/SRS.md` — the requirements, with IDs and phases.
- `docs/PLAYBOOK.md` — the phase plan and the report template.
- `docs/CONTEXT.md` — progress, decisions, file map, known gaps.
- `docs/FRONTEND_PROGRESS.md` — what each frontend UI phase changed and what is left.
- `docs/API.md` — HTTP routes, server actions, request and response examples.
- `docs/deploy.md` and `docs/operations.md` — deployment and day-to-day operations.
- `docs/phase-1-report.md`, `docs/phase-2-report.md`, `docs/phase-3-report.md` — how accounts,
  listings and moderation work, step by step.
- `docs/glossary.md` — every term in one line.
