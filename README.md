# Leloghar

A property marketplace for Pune: post a listing, search homes, send enquiries.
Every new listing is checked by a person before it goes live.

Built with Next.js (App Router) + TypeScript, Tailwind CSS, PostgreSQL + Prisma, and S3-compatible
photo storage.

## What is built

- **Phase 1, accounts:** sign-up with email or mobile, OTP verification, login, logout, password reset,
  profile, agent application, rate limits and lockout.
- **Phase 2, listings:** six-step listing form with autosave, photo upload with resizing, nine-state
  lifecycle, owner actions (submit, pause, resume, close, renew, delete draft), preview page.
- **Phase 3, moderation:** admin area with an authenticator-app second factor, review queue, approve /
  request changes / reject with a reason, suspend and restore, user reports, agent requests, taxonomy
  screens, an append-only audit log and a status history for every listing.

See `docs/CONTEXT.md` for the full status.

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
npm run lint
npm run typecheck
npm run test
npm run build
```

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
- `docs/phase-1-report.md`, `docs/phase-2-report.md`, `docs/phase-3-report.md` — how accounts,
  listings and moderation work, step by step.
- `docs/glossary.md` — every term in one line.
