# Trust and verification

Leloghar never shows a single vague “Verified” badge. Every trust label says
exactly what was checked, by whom, and when. The same wording is used on the
home page, `/listing-policy`, listing cards and the property detail page.

## Tiers

| Tier | What it means | Where it shows | Expires / removed |
| --- | --- | --- | --- |
| **Phone verified** | The phone number on the user's account was confirmed by OTP. This is about the poster, not the property. | Poster trust card on the property page, account profile. | When the phone number changes or verification is reset. |
| **Reviewed** | A person checked the listing against the listing policy before it went live. This is not a visit. | Copy in the contact panel and policy. | A material edit sends a live listing back for review. |
| **Physically verified** | A Leloghar team member visited the property in person on a recorded date. | “Physically verified” badge on cards and detail; “Physically verified on `<date>`” on detail; `verifiedOnly=1` search filter. | Valid 6 months from the visit date (`VERIFICATION_VALID_MONTHS`). Removed automatically on a material edit. |

Only `PUBLISHED` listings can show the physically verified badge. Paused,
closed, expired, suspended or pending listings hide it.

## Data model

- `ListingVerification`: one row per check (`level`, `verifiedAt`,
  `verifiedById`, `expiresAt`). Physical visits also store private
  `visitNotes` and `evidence` (`{ storageKeys: string[] }`). Public queries
  select only `level`, `verifiedAt` and `expiresAt`; notes and evidence are
  visible only in the admin area and audit metadata.
- `VerificationRequest`: an owner asks for a free visit from
  `/dashboard/listings` with a preferred date and slot (`MORNING`,
  `AFTERNOON`, `EVENING`). One open request per listing. Statuses:
  `REQUESTED`, `COMPLETED`, `DECLINED`, `CANCELLED`.
- Admin actions in `src/server/admin/moderate.ts`:
  `completeVerification`, `declineVerificationRequest`, `revokeVerification`.
  Each writes an `AuditEvent` (`LISTING_PHYSICALLY_VERIFIED`,
  `VERIFICATION_REQUEST_DECLINED`, `LISTING_VERIFICATION_REVOKED`).
- Owner request audits `VERIFICATION_REQUESTED`.

## Automatic revocation

A material change (price, city/locality, property type, area value/type/unit)
moves a live listing back to `PENDING_REVIEW` through the existing state
machine. In the same transaction, active physical verifications are expired
(`expiresAt = now`) and open visit requests are cancelled. Editing a live
listing in the form with a material change triggers this path automatically.

## RERA numbers

- Optional `reraNumber` on `AgentApplication`, `User` and `Listing`.
- `src/lib/rera.ts` normalises whitespace/hyphens and casing and accepts
  `^[A-Z]{1,3}\d{6,14}$` (e.g. `A52100001234`). Empty means “not given”.
- An approved agent application copies its RERA number to the user profile.
- Every public display is labelled “as supplied” with the disclaimer
  “Leloghar does not verify RERA registration.” We do not claim to check it.

## Freshness checks

- `Listing.availabilityConfirmedAt` records the last one-click confirmation.
- `src/server/jobs/availability.ts` runs in `run-email-jobs.ts`:
  - day 20: first “Is this still available?” email with a signed one-click
    link (`/confirm-availability/[token]`, HMAC-SHA256, 30-day expiry);
  - day 40: second check;
  - 7 days after the second check with no confirmation at or after it:
    auto-pause through the state machine as `SYSTEM` with a recorded reason.
- Emails use outbox dedupe keys `availability-check:<listingId>:20` and
  `:40`, and honour `notifyExpiryReminders` + unsubscribe at
  `/unsubscribe`.
- The confirm page shows the confirmation date; the property page shows
  “Confirmed available `<date>` by the owner.”

## Duplicate hints

- Every uploaded photo stores a 64-bit difference hash (`perceptualHash`).
- Admin review shows `findDuplicatePhotoMatches` (Hamming distance ≤ 10 of
  64 bits) across other non-draft listings as “Possible duplicate photos”.
- Descriptive text is scanned for phone numbers, emails and URLs
  (`flagDescription`). Hits appear as an admin hint, never an automatic
  rejection, because numbers can be prices or areas.
- Both are hints alongside the existing same-owner/price/area duplicate hint.

## Poster record

`getPosterTrust` computes, from stored rows only:

- join date (`User.createdAt`),
- active (live) listing count,
- phone verification status,
- enquiry response rate and median reply time from enquiries the poster
  received. `Enquiry.respondedAt` is set the first time a provider moves an
  enquiry out of `NEW`; older rows fall back to `updatedAt`.

Zero enquiries shows “No enquiries yet” instead of a fake percentage.
