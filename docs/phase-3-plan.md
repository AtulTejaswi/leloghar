# Phase 3 plan — moderation

Requirements: ADM-01 to ADM-05, ADM-07, LIST-09, LIST-10.
Status: **built and verified.** See `docs/phase-3-report.md`.

What changed against this plan:
- Added a second cookie, `lelo_admin_2fa`, checked in `src/proxy.ts`. Without it the redirect to
  `/admin/2fa` happened after the page shell was sent (status 200 plus a refresh); now it is a clean 307.
  The database flag `Session.secondFactorAt` is still the real check.
- The recovery codes are shown on the setup page through a 15-minute httpOnly cookie, because a server
  action cannot render them directly.
- A picked reason of "Other" now also needs free text, for both reject and suspend.
- No screen adds a city or reorders the lists yet; localities and amenities can be added and hidden,
  property types can be renamed. Recorded as a gap.

## 1. What the phase adds

An admin area where one person can review new listings, reject them with a reason,
suspend listings and users, handle user reports, edit the controlled lists, and see
every admin action in a log that nobody can edit.

## 2. Schema changes (all in one migration `phase3_moderation`)

| Model / field | What it holds | Why |
| --- | --- | --- |
| `ListingStatusHistory` | `listingId`, `fromStatus`, `toStatus`, `actorId?` (null = system), `actorRole` (copy at the time), `reason?`, `createdAt` | LIST-10. One row per status change, written inside `changeStatus()` so no move can skip it. |
| `AuditEvent` | `actorId?`, `actorEmail` (copy), `action` (e.g. `LISTING_APPROVED`), `entityType`, `entityId`, `summary`, `metadata Json?`, `ip?`, `createdAt` | ADM-05. Append-only: no update or delete path in the code. |
| `Report` | `listingId`, `reporterId?`, `reason` (enum), `comment?`, `status` (`OPEN`, `IN_REVIEW`, `RESOLVED`, `DISMISSED`), `outcome?`, `reviewedById?`, `reviewedAt?`, `createdAt` | ADM-04. The public report button comes in Phase 4; this phase seeds a few rows. |
| `AdminCredential` | `userId`, `secret` (base32 TOTP), `confirmedAt?`, `recoveryCodeHashes String[]`, `lastUsedStep Int?` | ADM-01. Separate table, not columns on `User`, so second-factor secrets sit apart from profile data. `lastUsedStep` blocks a replayed code. |
| `Session.secondFactorAt` | `DateTime?` | ADM-01. Stops a stolen cookie from reaching `/admin` without the code. |
| `Locality.isActive`, `Amenity.isActive` (default `true`) | hide an entry from the forms without deleting it | ADM-07. Listings point at these rows, so delete is wrong. |

No other change. Listing statuses, `changeStatus()` rules and the SRS Section 5 table
stay as they are.

## 3. New dependencies

None. TOTP (HMAC-SHA1 over a 30-second time step) is about 40 lines on `node:crypto`,
plus a base32 encode/decode and a QR code drawn as an `otpauth://` link that the admin
copies into the authenticator app. No package, no new attack surface.

## 4. Files to create or change, in build order

1. **Migration + schema**: `prisma/schema.prisma`, `prisma/migrations/…_phase3_moderation`.
2. **Second factor**: `src/server/auth/totp.ts` (generate secret, verify code, base32),
   `src/server/auth/admin-credential.ts` (create, confirm, verify for a session).
3. **History + audit writers**: `src/server/admin/audit.ts` (`recordAudit()`, the only
   writer), `src/server/admin/history.ts` (`recordStatusHistory()`), then wire both into
   `src/server/listings/status.ts` so every move writes a history row (same transaction).
4. **Admin gate**: `src/server/admin/require.ts` — `requireAdmin()`: role must be `ADMIN`,
   user `ACTIVE`, and `session.secondFactorAt` set. Redirects to `/admin/2fa` when only the
   second factor is missing. `src/server/auth/session-core.ts` grows a `secondFactorAt`
   field on `SessionUser`.
5. **Admin shell**: `src/app/admin/layout.tsx` (its own thin nav), `src/app/admin/page.tsx`
   (counts: waiting for review, open reports, pending agent applications).
6. **Review queue**: `src/app/admin/listings/page.tsx` (oldest first, pagination),
   `src/app/admin/listings/[id]/page.tsx` (full listing, photos, owner, history, duplicate
   warnings), `src/app/admin/_components/DecisionForm.tsx` (approve / request changes /
   reject, reason required for the last two), actions in `src/app/admin/actions.ts`.
7. **Duplicates**: `src/server/admin/duplicates.ts` — same owner, same locality, price
   within ±10 %, area within ±10 %. Informational only, returns the ids and the reason.
8. **Suspend and restore**: listing and user actions in `src/app/admin/actions.ts`, both
   with a required reason. A suspended user's sessions are deleted.
9. **Reports**: `src/app/admin/reports/page.tsx` and `/admin/reports/[id]`, seeded rows,
   outcome recorded on close.
10. **Audit log page**: `src/app/admin/audit/page.tsx` with filters (action, actor, date)
    and keyset pagination.
11. **Taxonomy**: `src/app/admin/taxonomy/page.tsx` for cities, localities, amenities and
    property types; add, rename, reorder, deactivate.
12. **Agent applications**: `src/app/admin/agents/page.tsx`; approve sets `role = AGENT`
    and `agencyName`, reject stores the reason.
13. **Admin CLI**: `scripts/create-admin.ts` (`npm run admin:create`), creates the account
    with a printed one-time password and the second factor unset, so the first login must
    enrol.
14. **Owner-facing history**: a short "What happened to this listing" block on the owner's
    preview page, and a reason line on a `NEEDS_CHANGES` or `REJECTED` listing.
15. **Email on decision**: `src/server/email.ts`, small helper that uses Resend when
    `RESEND_API_KEY` is set and prints to the console otherwise. One message per decision.

## 5. Tests (`tests/admin.test.ts`, `tests/totp.test.ts`)

- TOTP: a known RFC 6238 vector passes, a code from the previous step is rejected, a code
  used once cannot be used again.
- Non-admin gets no access: every admin page and action returns a redirect or 403, and a
  direct action call from a seeker session changes nothing.
- Second factor: admin with role but no confirmed second factor is sent to `/admin/2fa`,
  and the queue page does not render.
- Every status move writes one `ListingStatusHistory` row with the right actor and reason.
- Every admin action writes one `AuditEvent`.
- A reject without a reason is refused by the server.
- Suspending a user deletes that user's sessions; their next request is logged out.

## 6. Done when

I approve one listing and reject another with a reason, both appear in the audit log, the
owner sees the reason, and a non-admin gets nothing by changing the URL.

## 7. Not in this phase

Public report button and share (Phase 4), owner email on expiry (Phase 5), FAQ and policy
content (Phase 8).
