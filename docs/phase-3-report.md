# Phase 3 report: moderation

13 December 2026 · Migration `20261213075705_phase3_moderation` · Requirements ADM-01 to ADM-05, ADM-07, LIST-09, LIST-10

## 1. What we built (plain language)

There is now a private admin area at `/admin`. Only an admin account can open it, and an admin must
also enter a 6-digit code from an authenticator app on their phone. The code is tied to the browser
session, so a stolen password is not enough.

Inside, the review queue shows every listing that is waiting, oldest first. Each listing opens with
its photos, its facts, the owner's contact details and a warning if the same owner already has a
similar listing. The admin can publish it, ask for changes, or reject it. Changes and rejections need
a reason, and the owner sees that reason on their own listing page and gets an email.

Every status change is saved with who made it, when and why, so a listing has a history. Every admin
action is also written to an audit log: a table that can be read and searched but never edited or
deleted. There are screens for user reports, for agent requests, for suspending users and for the
controlled lists (localities, amenities, property types).

## 2. How it works, step by step

Trace: **an admin rejects a listing with a reason.**

1. The admin opens `/admin/listings`. The page calls `requireAdmin()` (`src/server/admin/require.ts`).
   That reads the session cookie, finds the user row, and checks three things: logged in, role
   `ADMIN`, and `Session.secondFactorAt` is set. If any is missing the request stops.
2. The queue comes from `listingQueue()` in `src/server/admin/queries.ts`: `status = PENDING_REVIEW`,
   ordered by `updatedAt` ascending (oldest first), 20 per page.
3. The admin opens `/admin/listings/[id]`. `getAdminListing()` loads the listing with photos,
   amenities, owner, status history and its reports. `findPossibleDuplicates()` looks for other
   listings by the same owner in the same locality, with price or area within 10 %.
4. The form posts to `decideListingAction` (`src/app/admin/actions.ts`). The action calls
   `requireAdmin()` again, then `decideListing()` in `src/server/admin/moderate.ts`.
5. `decideListing()` checks the reason on the server: a rejection needs a picked reason, and
   "Other" needs free text. It re-reads the actor from the database and refuses a non-admin.
6. It calls `changeStatus()` with actor `ADMIN` and the reason. That function checks the transition
   table (`PENDING_REVIEW → REJECTED` is allowed for an admin), then in **one transaction** updates
   the status and inserts a `ListingStatusHistory` row. If either fails, neither happens.
7. Back in `moderate.ts`, `recordAudit()` inserts an `AuditEvent` with the action
   `LISTING_REJECTED`, the admin's id and email, and a small JSON note.
8. `sendEmail()` sends one message to the owner if they have an email and want listing emails.
9. The action revalidates the admin and owner paths, then redirects to the queue with `?ok=1`.
10. The owner opens `/dashboard/listings/[id]/preview` and sees "This listing was not accepted" with
    the reason, plus the last five status changes.

## 3. Files and folders added or changed

| Path | What it does | Why it lives there |
| --- | --- | --- |
| `src/app/admin/layout.tsx` | Thin admin nav with open counts | Admin pages share one shell |
| `src/app/admin/page.tsx` | Counts and the five oldest waiting listings | First screen after the code |
| `src/app/admin/2fa/page.tsx` | Enrol or verify the second factor | Must be outside the second-factor check, or it loops |
| `src/app/admin/listings/page.tsx` | Review queue with status tabs | The main daily screen |
| `src/app/admin/listings/[id]/page.tsx` | One listing: decision, suspend, restore, history, reports | Where a decision is made |
| `src/app/admin/reports/page.tsx`, `reports/[id]/page.tsx` | User complaints and their outcome | ADM-04 |
| `src/app/admin/audit/page.tsx` | Searchable, append-only log | ADM-05 |
| `src/app/admin/users/page.tsx` | Find a user, suspend or restore | ADM-03 |
| `src/app/admin/taxonomy/page.tsx` | Localities, amenities, property types | ADM-07 |
| `src/app/admin/agents/page.tsx` | Approve or reject agent requests | SRS 3: agent status is granted |
| `src/app/admin/actions.ts` | Server actions for every admin form | All writes for the area in one file |
| `src/app/admin/loading.tsx`, `error.tsx` | Loading and error states | SRS 6.4 wants them on every page |
| `src/server/admin/require.ts` | `requireAdmin()` and `requireAdminRole()` | One gate for every admin page and action |
| `src/server/admin/gate.ts` | `adminGate()`, a pure rule | Unit-testable without a request |
| `src/server/admin/moderate.ts` | Decide, suspend, restore, review a report, review an agent | One place that writes history and audit |
| `src/server/admin/credential.ts` | Enrol and verify the authenticator app | Second-factor secrets stay in one module |
| `src/server/admin/audit.ts` | `recordAudit()`, the only writer of the log | Append-only by design |
| `src/server/admin/history.ts` | `recordStatusHistory()` | Used inside the status transaction |
| `src/server/admin/queries.ts` | Reads for the admin screens | Separate from writes |
| `src/server/admin/duplicates.ts` | The "possible duplicate" hint | LIST-09 |
| `src/server/admin/reasons.ts` | Reason list and labels | Configurable list, no database change |
| `src/server/auth/totp.ts` | Base32, TOTP codes, recovery codes | About 100 lines, no new package |
| `src/server/email.ts` | Resend in production, console in development | One place to add a queue later |
| `scripts/create-admin.ts` | `npm run admin:create` | The first admin never comes from the sign-up form |
| `src/proxy.ts` | Early redirect for missing session or second-factor cookie | Fast, clean redirect before rendering |
| `src/app/dashboard/listings/[id]/preview/page.tsx` | Owner sees the reason and the history | The "in-app notice" |
| `prisma/seed.ts` | Two demo reports | The reports queue is not empty while you learn |

## 4. Database changes

Migration `20261213075705_phase3_moderation`.

| Table / column | Meaning |
| --- | --- |
| `listing_status_history` | `listingId`, `fromStatus`, `toStatus`, `actorId?` (null = system), `actorRole` (copy at the time), `reason?`, `createdAt` |
| `audit_events` | `actorId?`, `actorEmail` (copy), `action`, `entityType`, `entityId`, `summary`, `metadata` (JSON), `ip?`, `createdAt` |
| `reports` | `listingId`, `reporterId?`, `reason` (enum), `comment?`, `status` (OPEN, IN_REVIEW, RESOLVED, DISMISSED), `outcome?`, `reviewedById?`, `reviewedAt?` |
| `admin_credentials` | `userId` (unique), `secret` (base32), `confirmedAt?`, `recoveryCodeHashes[]`, `lastUsedStep?` |
| `sessions.secondFactorAt` | Set when this browser passed the code |
| `localities.isActive`, `amenities.isActive` | Hide from forms without deleting, because listings point at them |

Relations: `Listing 1—n ListingStatusHistory`, `Listing 1—n Report`, `User 1—n AuditEvent`,
`User 1—1 AdminCredential`.

## 5. Concepts you learned

**Second factor (2FA).** Something you know (password) plus something you hold (phone app).
`totpCode(secret, step)` in `src/server/auth/totp.ts` is an HMAC-SHA1 of the 30-second step, so only
the holder of the secret can predict the next code. Common mistake: storing the secret with the
profile data, or accepting any code forever. We store it in its own table and refuse a step already
used (`lastUsedStep`), so a glimpsed code cannot be replayed.

**Audit log.** An append-only record of privileged actions. `recordAudit()` is the only writer; no
update or delete exists in the code. Common mistake: letting the same table serve as the normal
record and as the log, so an edit erases the evidence.

**Status history vs audit log.** History answers "what happened to this listing"; the audit answers
"what did this admin do". One admin click writes one history row (through `changeStatus`) and one
audit row. Not every history row is an audit row: an owner's own moves have no audit entry.

**Keyset pagination.** The audit page asks for rows older than the last id you saw
(`cursor: { id }, skip: 1`), not "page 3". New entries arriving do not shift the pages under you.

**Defence in depth.** The proxy blocks the request early, the page checks the role and the second
factor, and `moderate.ts` checks the role in the database again. Each layer alone would work; together
a mistake in one does not become a hole.

## 6. Decisions and trade-offs

- **No new dependency.** TOTP is 100 lines on `node:crypto`. A package would add supply-chain risk for
  a function the standard library already covers.
- **`AdminCredential` is a separate table**, not columns on `User`, so a profile export cannot leak a
  way into the admin area.
- **A second cookie, `lelo_admin_2fa`, in the proxy.** Without it, the redirect happened after the
  page shell was sent (status 200 with a refresh). With it, `/admin` answers a clean 307. The database
  flag is still the real check, and the page refuses a session without it.
- **Non-admins get 404, not 403.** The admin area should not confirm that it exists.
- **Reasons are stored as one line**: the picked label plus the free text, for example
  "Price looks wrong or misleading. The rent looks too low for Baner."
- **The owner's "in-app notice" is the history block and the reason banner** on their preview page.
  The SRS has no notification table yet, and I did not invent one.
- **Email is best-effort.** A failed email does not undo the decision; the console provider prints the
  message in development.
- **Duplicates are a hint only** (LIST-09 says informational). Same owner, same locality, price or
  area within 10 %.

## 7. Security and privacy notes

- Every admin page and action calls `requireAdmin()`. A unit test proves the rule; the browser check
  proves the redirect for a guest, a seeker and an admin without the code.
- `moderate.ts` re-reads the actor's role and status from the database before it writes.
- Second-factor codes are rate limited (10 per 15 minutes). A used step is refused.
- An admin cannot suspend another admin, and cannot change their own status.
- A suspended user's sessions are deleted in the same transaction, so the next request is logged out.
- The audit log has no update or delete path. Test data cleanup is the only delete, and it lives in
  `tests/setup.ts`, not in the app.
- Owner contact details are visible to admins only, behind the role check.

An attacker would try: a copied session cookie (blocked by `secondFactorAt`), a fake
`lelo_admin_2fa` cookie (blocked by the page check), replaying a code (blocked by `lastUsedStep`),
guessing codes (rate limit), and calling an action directly as a seeker (blocked by `requireActiveAdmin`).

## 8. How to run and test it

```bash
docker compose up -d
npm run db:migrate
npm run admin:create -- admin@leloghar.example "Review Team"   # password is printed once
npm run dev
```

Then:

1. Log in as the admin, open `/admin`. You land on `/admin/2fa`.
2. Click **Start setup**. Add the key to your authenticator app (or open the `otpauth` link on your
   phone). Write down the 8 backup codes: they are shown once.
3. Enter the current 6-digit code. You reach `/admin` with the counts.
4. Open **Review queue**. There is a listing waiting: "2 BHK in Aundh near Bremen Chowk".
5. Open it. Check the photos, the facts, the owner and the duplicate hint.
6. Press **Approve and publish**. The queue is empty and the listing shows as published.
7. Submit another listing from `/dashboard/listings/new`, then reject it with a reason.
8. Open **Audit log**: both actions are there with your email.
9. Log in as the owner (`rohit.owner@example.com` / `newpass2026`) and open the listing preview:
   the reason and the history are shown.

By hand, the results should be: a seeker who opens `/admin` sees 404; a guest is sent to login; an
admin in a fresh browser is sent to `/admin/2fa` before any admin page.

Demo accounts: `admin@leloghar.example` / `review-team-2026` (second factor unset, so you set it up
yourself), `rohit.owner@example.com` / `newpass2026`, `asha.test@example.com` / `punehome2026`.

## 9. Results

- `npm run lint`: 0 problems.
- `npm run typecheck`: 0 errors.
- `npm run test`: 75 tests pass in 5 files (24 accounts, 14 state machine, 14 validation, 9 TOTP,
  14 admin).
- `npm run build`: passes, 27 routes, proxy present.
- Browser checks on the production build (`next start`, port 3100) with curl and a real session
  cookie: guest 307 to login; seeker 404; admin without the code 307 to `/admin/2fa` on all seven
  admin pages; admin with the code 200 on all seven. Approve, reject, reject-without-a-reason and
  restore were each posted through the real form and checked in the database, history and audit log.
- Not checked in a phone-sized browser this phase; the admin pages use the same tokens and single
  column layout as Phase 2, but I did not view them at 360 px.

## 10. Known gaps and next phase

- No screen adds a **city** or reorders the lists; only localities and amenities can be added, hidden
  or renamed, and property types renamed. ADM-07 is mostly met, not fully.
- The audit log has no detail page; the row shows the summary and the entity id.
- Suspending a user does not suspend their listings. SRS does not ask for it; keep it in mind.
- A decision email is sent but not queued or retried. Phase 5 adds the queue.
- The public report button, share button and property page are Phase 4; `Report` rows exist and the
  admin queue already works on them.
- `expiresAt` is still written but nothing expires a listing; the job is Phase 5 (LIST-08).

## 11. Quiz yourself

1. Why does `/admin/2fa` sit inside the admin layout but outside `requireAdmin()`?
2. An admin approves a listing. How many rows change, and in which tables?
3. What stops an attacker who copied the session cookie from opening `/admin`?
4. Why is `lastUsedStep` stored with the secret?
5. Why is the audit log separate from `ListingStatusHistory`?

Answers: 1. The 2FA page must be reachable before the second factor is passed; checking it there would
redirect to itself forever. 2. Three: the listing row (status, dates), one `ListingStatusHistory` row
(same transaction), one `AuditEvent` row. 3. `Session.secondFactorAt` is empty in that session, so
`requireAdmin()` redirects to `/admin/2fa`; the proxy redirects even earlier. 4. To refuse a code that
was already used, so a code seen over a shoulder cannot be replayed inside its 30-second window.
5. They answer different questions and have different readers: permission history per listing for the
owner, and a tamper-evident account of admin actions for the business.

## 12. Glossary additions

TOTP, authenticator app, second factor, base32, recovery code, replay, audit log, append-only,
status history, moderation queue, duplicate hint, keyset pagination, defence in depth.
