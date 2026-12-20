# Leloghar API Reference

This document lists the HTTP routes the app exposes and the server actions that handle
account flows. All JSON routes accept `Content-Type: application/json` unless noted.

Authentication uses the `leloghar_session` httpOnly cookie issued by the login and
sign-up actions. Protected routes read that cookie on every request. A guest gets `401`
from a JSON route and a redirect to `/login` from a page.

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
| `sendEnquiryAction` | `src/app/actions/enquiries.ts` | Sends an enquiry from a signed-in seeker. |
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
    { "id": "plan-id", "name": "Featured for a month", "description": null, "pricePaise": 49900, "billingCycle": "MONTHLY" }
  ]
}
```

### POST `/api/payments`

Creates a Razorpay order for one active plan for the signed-in user. The amount comes from
the plan row, not from the request body.

Request:

```json
{ "planId": "plan-id" }
```

Response `200`:

```json
{
  "success": true,
  "paymentId": "payment-row-id",
  "orderId": "order_xxx",
  "amount": 49900,
  "currency": "INR",
  "keyId": "rzp_test_xxx"
}
```

Errors: `400` bad body or plan price under 100 paise, `401` signed out, `404` plan not
found or inactive, `500` gateway error, `503` gateway keys are not set.

### POST `/api/payments/webhook`

Razorpay sends events here. The body is checked with `x-razorpay-signature` against
`RAZORPAY_WEBHOOK_SECRET` before any row changes.

- `payment.captured` and `order.paid` mark the payment `SUCCESS`, switch on the user's
  entitlement and create one `PAID` invoice. A repeat event does not make a second invoice.
- `payment.failed` marks the payment `FAILED` and stores the error message.

Responses: `200` processed or ignored, `400` bad or missing signature, `500` processing
error.

## Admin

### POST `/api/admin/plans`

Closed JSON endpoint. Plans are created through the admin form, which checks the admin
session and the second factor. Returns `501` with `{ "success": false, "error": "Use the admin form." }`.

## Common error shape

```json
{ "success": false, "error": "A short message a person can read." }
```
