# Leloghar API Reference

This document lists the HTTP routes the app exposes and the server actions that handle
account flows. All JSON routes accept `Content-Type: application/json` unless noted.

Authentication uses the `leloghar_session` httpOnly cookie issued by the login and
sign-up actions. Protected routes read that cookie on every request. A guest gets `401`
from a JSON route and a redirect to `/login` from a page.

Every response has an `x-request-id` header. Send your own valid `x-request-id` header to keep an
id from a browser or monitor; logs and error alerts include the same id.

## Health

### GET `/api/health`

Public, read-only check for uptime monitors and deploys. It runs a database query with a 2.5 second
timeout and returns `Cache-Control: no-store`.

Response `200`:

```json
{
  "status": "ok",
  "service": "leloghar",
  "time": "2026-12-20T10:00:00.000Z",
  "uptimeSeconds": 3600,
  "checks": { "database": { "status": "ok", "latencyMs": 4 } }
}
```

Response `503` when the database check fails: `status: "error"` and
`checks.database.status: "fail"`. No database error text or secret is returned.

## Accounts (server actions)

Account forms use Next.js server actions, not JSON routes:

| Action | File | Purpose |
|--------|------|---------|
| `signupAction` | `src/app/actions/auth.ts` | Creates an account and starts an OTP verification. |
| `verifyOtpAction` | `src/app/actions/auth.ts` | Confirms the email or phone OTP. |
| `loginAction` | `src/app/actions/auth.ts` | Checks email/phone and password, sets the session cookie, redirects to `next` or `/account/profile`. |
| `logoutAction` | `src/app/actions/auth.ts` | Clears the session cookie. |
| `requestPasswordResetAction` | `src/app/actions/auth.ts` | Sends a reset OTP. |
| `resetPasswordAction` | `src/app/actions/auth.ts` | Sets a new password after OTP check. |
| `closeAccountAction` | `src/app/actions/account.ts` | Checks the password, closes the account, anonymises the profile and clears the session. Limited to 3 tries per hour. |

### GET `/api/account/export`

Signed-in only. Returns a JSON download (`Content-Disposition: attachment`) with the user's profile,
listings, favourites, saved searches, enquiries sent and received, payments, invoices, refunds,
reports and agent application. Password hashes, session tokens and authenticator secrets are never
included. `Cache-Control: no-store`. Limited to 5 exports per hour per user.

Errors: `401` signed out, `429` too many exports.

## Listings

Listings are created and edited through server actions in `src/app/actions/listings.ts`
(`createDraftAction`, `saveListingAction`, `submitListingAction`, `listingStatusAction`,
`deleteListingAction`). Photo upload uses HTTP routes because files go straight to the bucket.

### POST `/api/uploads/presign`

Returns a short-lived S3 upload link for one listing photo.

Request:

```json
{ "listingId": "cuid", "contentType": "image/jpeg", "size": 123456 }
```

Response `200`:

```json
{ "key": "listings/cuid/tmp-uuid", "uploadUrl": "https://...", "expiresInSeconds": 300 }
```

Errors: `400` missing listing or file type, `401` signed out, `404` not your listing,
`409` listing not editable or already has 12 photos, `413` file over 8 MB, `415` bad type.

### POST `/api/listings/[id]/photos`

Finishes an upload: reads the temporary object, re-encodes it into full, card and thumb
sizes, and writes a `ListingPhoto` row.

Request:

```json
{ "key": "listings/<listingId>/tmp-uuid", "contentType": "image/jpeg" }
```

Response `200`:

```json
{ "photo": { "id": "photo-id", "url": "/api/media/...", "thumbUrl": "/api/media/...", "sortOrder": 0 } }
```

Errors: `400` key does not belong to the listing, `401` signed out, `404` listing or upload
not found, `409` cannot take photos now, `422` file rejected, `500` processing failed.

### DELETE `/api/listings/[id]/photos/[photoId]`

Deletes one photo and its three stored sizes, then renumbers `sortOrder`.

Response `200`: `{ "ok": true }`. Errors: `401`, `404`.

### PATCH `/api/listings/[id]/photos/[photoId]`

Changes photo order. Body: `{ "action": "cover" | "left" | "right" }` or
`{ "action": "reorder", "order": ["photoId1", "photoId2"] }`.

Response `200`: `{ "ok": true, "order": ["photoId1", "photoId2"] }`. Errors: `400` unknown
action or order, `401`, `404`.

### GET `/api/media/[...key]`

Streams a listing photo from the private bucket. Only keys starting with `listings/` are
served. Anything else or a missing object returns `404`.

## Favorites

### POST `/api/favorites`

Toggles one listing in the signed-in user's saved homes.

Request:

```json
{ "listingId": "cuid" }
```

Response `200`:

```json
{ "success": true, "favorited": true }
```

When signed out: `{ "success": false, "error": "Log in to save a home.", "loginRequired": true }`.

## Enquiries and leads (server actions)

| Action | File | Purpose |
|--------|------|---------|
| `createEnquiryAction` | `src/app/actions/enquiries.ts` | Sends an enquiry from a signed-in seeker and queues an email to the owner. |
| `updateEnquiryStatusAction` | `src/app/actions/leads.ts` | Moves an enquiry between New, Contacted, Visit planned and Closed. |
| `addLeadNoteAction` | `src/app/actions/leads.ts` | Adds a private note to an enquiry. |

## Payments

Payments use Razorpay. Set `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET` and
`RAZORPAY_WEBHOOK_SECRET` to switch them on. Without keys, `POST /api/payments` returns
`503` and no order is made.

### GET `/api/payments`

Returns active plans.

```json
{
  "success": true,
  "enabled": true,
  "plans": [
    { "id": "plan-id", "name": "Featured listing", "description": "Top placement in search with a Sponsored label for 30 days.", "pricePaise": 49900, "billingCycle": "MONTHLY", "feature": "FEATURED_LISTING" }
  ]
}
```

### POST `/api/payments`

Creates a Razorpay order for one active plan for the signed-in user. The amount comes from
the plan row, not from the request body. A featured-listing plan also needs `listingId`
for a `PUBLISHED` listing owned by the same user. An already featured listing returns `409`.

Request:

```json
{ "planId": "plan-id", "listingId": "listing-id" }
```

Response `200`:

```json
{
  "success": true,
  "paymentId": "payment-row-id",
  "listingId": "listing-id",
  "orderId": "order_xxx",
  "amount": 49900,
  "currency": "INR",
  "keyId": "rzp_test_xxx"
}
```

Errors: `400` bad body, missing/unsuitable listing or plan price under 100 paise, `401`
signed out, `404` plan or listing not found, `409` listing already featured, `500` gateway
error, `503` gateway keys are not set.

### GET `/api/payments/[id]`

Returns one payment for its signed-in owner, used by the `/pricing` checkout screen while it
waits for the webhook. Errors: `401` signed out, `404` payment not found or owned by another user.

### POST `/api/payments/webhook`

Razorpay sends events here. The body is checked with `x-razorpay-signature` against
`RAZORPAY_WEBHOOK_SECRET` before any row changes. Every request is stored in
`PaymentWebhookEvent` with its status: `PROCESSED`, `IGNORED`, `DUPLICATE`,
`INVALID_SIGNATURE` or `FAILED`. A repeated `x-razorpay-event-id` is logged as `DUPLICATE`
and does not change data again.

- `payment.captured` and `order.paid` mark the payment `SUCCESS`, switch on the user's
  entitlement, create one `PAID` invoice and, for a featured-listing plan, set
  `Listing.featuredUntil` and the Sponsored flag.
- `payment.failed` marks the payment `FAILED` and stores the error message.
- `refund.created`, `refund.processed` and `refund.failed` record a `Refund` row. A processed
  refund marks the payment `REFUNDED` and removes Sponsored placement when that payment is
  the one that granted it.

Responses: `200` processed, ignored or duplicate, `400` bad or missing signature or JSON,
`500` processing error. Subscribe the Razorpay webhook to all four event families.

## Email and unsubscribe

Emails for enquiries, listing expiry reminders and saved-search alerts are stored in `EmailOutbox`.
The worker retries failures with backoff. Every notification email has a signed unsubscribe link.

### GET `/api/unsubscribe?token=...`

Opens the confirmation page at `/unsubscribe/[token]`. The token is signed with `AUTH_SECRET`.

### POST `/api/unsubscribe?token=...`

One-click unsubscribe endpoint used by mail clients. It returns `200` with
`{ "success": true, "scope": "saved-searches" }`, or `400` for a bad token. The token may also be
sent as a form field. Unsubscribing turns off only that email type:

| Scope | Field set to false |
| --- | --- |
| `saved-searches` | `User.notifySavedSearches` |
| `expiry-reminders` | `User.notifyExpiryReminders` |
| `listing-emails` | `User.notifyEmail` |

## Featured placement

`/pricing` shows active featured-listing plans and a Razorpay hosted checkout. The selected
listing must be live and owned by the signed-in user. Search and home results place active
featured listings first, and cards plus the property page carry a `Sponsored` badge only while
`featuredUntil` is in the future. Expired flags are cleared by the daily job and before search
queries.

## Admin

### POST `/api/admin/plans`

Closed JSON endpoint. Plans are created through the admin form, which checks the admin
session and the second factor. Returns `501` with `{ "success": false, "error": "Use the admin form." }`.

## Common error shape

```json
{ "success": false, "error": "A short message a person can read." }
```
