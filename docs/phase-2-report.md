# Phase 2 report: Listings

13 December 2026 · Requirements LIST-01 to LIST-07 (plus the tables and storage they need)

## 1. What we built (plain language)

An owner can now post a property. The form has six steps: basics, location, details, photos,
description, and a review page. Every change saves to the database as a draft while you type, so a
closed tab does not lose work. You can stop halfway and come back later from "My listings".

Photos upload straight from the browser to our photo store, then our server checks each file by its
content, re-encodes it into three sizes for card, gallery and thumbnail, and removes the location data
that phone cameras add. Each listing can hold 15 photos, and you choose the cover, the order, or
remove a photo.

A listing moves through nine states. One function checks every move against a table, so a listing can
never jump from draft to published. When the owner submits, the listing goes to "In review" and the
form locks. When the owner changes the price, place, type or area of a live listing, the system sends
it back to review on its own. Owners can pause, resume, mark sold or rented, renew, and delete their
own drafts. A different account that opens the edit link gets a 404, not the listing.

## 2. One flow, end to end: "owner submits a listing with photos"

1. `/post` redirects to `/dashboard/listings/new`. That page asks two questions: sell or rent out, and
   which property type. The form posts to `createDraftAction` (`src/app/actions/listings.ts`), which
   inserts a `Listing` row with status `DRAFT` and sends the owner to the edit page.
2. `/dashboard/listings/[id]/edit` (`src/app/dashboard/listings/[id]/edit/page.tsx`) calls
   `requireUser()` and then `getOwnedListing(id, user.id)`. That query has `ownerId` in its WHERE
   clause, so someone else's id returns `null` and `notFound()` answers 404.
3. The page hands the listing to `ListingForm` (`src/components/listings/ListingForm.tsx`), a client
   component. All six steps live inside one form; hidden steps still submit their values.
4. Typing fires `onInput`. A 1.5 second debounce calls `saveListingAction` with `new FormData(form)`.
   The action re-reads the user, re-checks ownership and the editable status list, validates with
   `listingDraftSchema`, refuses a locality that does not exist, reads the city from the locality row
   (never from the browser), and writes the row plus the amenity links in one transaction.
5. Photos use `PhotoUploader`. For each file: `POST /api/uploads/presign` (owner check, count check)
   returns a signed PUT link for 5 minutes; the browser PUTs the file to storage; then
   `POST /api/listings/[id]/photos` downloads the file, runs `processPhoto`, and writes the
   `ListingPhoto` row. `processPhoto` checks the declared type, decodes the bytes with sharp (a renamed
   .exe fails here), re-encodes to WebP at 1600, 800 and 320 px, and drops EXIF, so GPS is gone.
6. The review step lists `publishProblems(...)`. When the list is empty, "Submit for review" saves once
   more and then submits the hidden form to `submitListingAction`, which calls
   `changeStatus({ to: "PENDING_REVIEW" })`. Only the state machine writes `status`.
7. `changeStatus` re-reads the listing, checks the door in `TRANSITIONS`, and writes with
   `updateMany({ where: { id, status: <old> } })`. If another tab changed the row first, the update
   matches nothing and the action reports a conflict instead of overwriting.

## 3. Files and folders added or changed

| Path | What it does |
| --- | --- |
| `prisma/schema.prisma` | `Listing`, `ListingPhoto`, `ListingAmenity` and seven enums |
| `prisma/migrations/*_listing_tables`, `*_draft_friendly_listing` | The two migrations |
| `src/server/listings/status.ts` | The state machine: `TRANSITIONS`, `canTransition`, `changeStatus`, `isMaterialChange` |
| `src/server/listings/schema.ts` | Lenient draft schema, strict `publishProblems` |
| `src/server/listings/queries.ts` | Ownership-scoped reads |
| `src/server/listings/labels.ts` | Enum to display words, one place |
| `src/server/storage/s3.ts` | S3 client, signed upload links, media URL |
| `src/server/storage/images.ts` | Content check, three sizes, EXIF removal |
| `src/app/actions/listings.ts` | Create draft, save, submit, pause/resume/close/renew, delete, become owner |
| `src/app/api/uploads/presign/route.ts` | Signed upload links |
| `src/app/api/listings/[id]/photos/route.ts` | Finish an upload |
| `src/app/api/listings/[id]/photos/[photoId]/route.ts` | Delete, cover, move left or right |
| `src/app/api/media/[...key]/route.ts` | Serves stored photos; the bucket stays private |
| `src/app/dashboard/layout.tsx`, `.../listings/page.tsx`, `.../new/page.tsx`, `.../[id]/edit/page.tsx`, `.../[id]/preview/page.tsx` | The owner area |
| `src/components/listings/ListingForm.tsx` | Six-step form with autosave |
| `src/components/listings/PhotoUploader.tsx` | Upload, reorder, cover, remove |
| `src/components/listings/ListingDetail.tsx` | The view the public page will reuse in Phase 4 |
| `src/components/listings/ListingCard.tsx` | Result card for Phase 4 |
| `docker-compose.yml`, `docker/seaweedfs-s3.json` | Local S3-compatible storage |
| `scripts/setup-storage.ts` | Creates the bucket |
| `tests/listings-status.test.ts`, `tests/listings-validation.test.ts` | 28 new tests |

## 4. Database changes

Migration `20261213070051_listing_tables`, then `20261213073034_draft_friendly_listing`.

`Listing` holds every core field from SRS Section 5. Notes worth knowing:

- `transactionType`, `propertyTypeId`, `cityId`, `localityId` are nullable, because a fresh draft has
  nothing chosen yet. Submit refuses to run until they are set.
- `price` is an integer in whole rupees. `areaType` and `areaUnit` are separate columns, so no area is
  ever compared across types.
- `status` defaults to `DRAFT`. `publishedAt` and `expiresAt` are written only by the state machine.
- Indexes: `(ownerId, status)`, `(status, publishedAt)`, `(cityId, localityId)`,
  `(transactionType, propertyTypeId)`.

`ListingPhoto` stores the base key plus three derived files, width, height, size and `sortOrder`
(0 is the cover). `ListingAmenity` is the many-to-many link to `Amenity`.

Relations: `User 1—* Listing`, `City 1—* Listing`, `Locality 1—* Listing`, `PropertyType 1—* Listing`,
`Listing 1—* ListingPhoto`, `Listing *—* Amenity`.

## 5. Concepts you learned

**State machine.** A machine that allows only listed moves. Here the list is a table in
`src/server/listings/status.ts`.
```ts
{ from: "DRAFT", to: "PENDING_REVIEW", actor: "OWNER" },
{ from: "PENDING_REVIEW", to: "PUBLISHED", actor: "ADMIN" },
```
Common mistake: writing `update({ data: { status } })` somewhere else. Then the table is a comment,
not a rule.

**Guard on the write.** The update carries the old status in its WHERE clause.
```ts
await db.listing.updateMany({ where: { id, status: oldStatus }, data: { status: next } });
```
If the count is 0, another tab moved the row first. We report that instead of overwriting.

**Signed upload.** A short-lived URL that allows one PUT to one key.
```ts
const url = await presignUpload("listings/abc/tmp-123", "image/jpeg"); // 5 minutes
```
The browser sends the file to storage; our server never holds the file in a request body. Common
mistake: trusting the file name or the browser's Content-Type. We re-check the bytes.

**Re-encoding.** Loading the image and writing a new one removes metadata (GPS), and a renamed
executable cannot survive the decode step. Sharp fails on non-images, so the request returns 422.

**Autosave and debounce.** Save 1.5 seconds after the last keystroke, not on every key. The visibility
event saves again when the tab is hidden.

**Material change.** A small list of fields that decide whether a live listing must be reviewed again:
price, city, locality, property type, area value, area type, area unit.

**Idempotent submission.** Submitting twice is impossible: the second call finds `PENDING_REVIEW`,
and `DRAFT → PENDING_REVIEW` is no longer a door.

**Object key design.** Keys are immutable: `listings/<listing>/<photo>-full.webp`. A new photo means a
new key, so browsers can cache photos for a year.

## 6. Decisions and trade-offs

| Decision | Why | Alternative not taken |
| --- | --- | --- |
| SeaweedFS in Docker instead of MinIO | MinIO images are no longer published on Docker Hub; SeaweedFS speaks the same S3 API | S3 mock, or disk storage (would break the S3 requirement) |
| Private bucket, photos served by `/api/media` | Works the same on R2/S3, no public bucket rules, easy to add a CDN later | Public bucket with a read policy |
| Three WebP sizes | One upload serves card, gallery and thumbnail | Original file plus CSS scaling (slow on phones) |
| Drafts allow empty required fields | A draft must survive a half-finished session | Save only complete steps (lost work) |
| Owner saves a live listing and the system re-reviews it | The owner never gets a moderation power, and the move stays in the table | Letting the owner push a price change live |
| SEEKER gets a one-click "Start posting" | SRS says one account can be a seeker and an owner; our model has one role | Refusing all posting for seeker accounts |
| Edit, pause, close, renew on the list page | No extra screens, fewer clicks | A detail screen per listing |
| Delete for drafts only | A live listing must stay as history for leads and reports | Deleting anything |

SRS defaults used: 60 day validity, moderation of every listing within 24 hours, no paid features yet.

## 7. Security and privacy notes

- **Ownership** is in the query (`where: { id, ownerId }`), so another user's id gives 404 on the edit
  page, the preview page and the upload API. Checked by hand (see Section 9).
- **No trust in the browser for links**: the city is read from the locality row, the photo key must
  start with `listings/<this listing>/tmp-`, and the amenity ids are just ids.
- **Upload limits**: 15 photos per listing, 8 MB each, JPEG/PNG/WebP only, and the real type is checked
  by decoding. A renamed `.exe` returns 422 and is never stored.
- **GPS removal**: sharp writes new files without EXIF. Buyers see the locality, not the flat.
- **Private bucket**: the media route serves only keys under `listings/` and refuses `..`.
- **Read-only states**: `PENDING_REVIEW`, `REJECTED`, `SUSPENDED`, `EXPIRED`, `CLOSED` cannot be edited
  by the owner. The action checks this, not just the disabled fieldset.
- **Rate of change**: a material edit immediately removes a live listing from public view until
  review. That is the safer direction for a marketplace that promises checked listings.

Not done yet: moderation screens (Phase 3), duplicate flagging (Phase 3), expiry job (Phase 5), and
`ListingStatusHistory` (Phase 3, LIST-10). Every change already goes through one function, so the
history row is one addition.

## 8. How to run and test it

```bash
docker compose up -d        # Postgres on 5433, SeaweedFS on 8333
npm run storage:setup       # create the bucket (once)
npm run db:migrate
npm run db:seed
npm run dev
```

Manual checklist:

| Step | Do this | Expect |
| --- | --- | --- |
| 1 | Log in as an owner, click "Post a property" | Two questions, then the six-step form |
| 2 | Choose Sell + Apartment, fill location, price, area | "Draft saved" appears without pressing anything |
| 3 | Reload the page | Your values are still there |
| 4 | Step 4: add 5 photos | Each appears as a thumbnail; first one is the cover |
| 5 | Step 5: write a title and description, tick amenities | Saved |
| 6 | Step 6: Review | "Nothing is missing"; Submit for review turns the badge to "In review" and locks the form |
| 7 | Log in as another account and open the same edit URL | 404 |
| 8 | Preview button | The same view the public page will use |
| 9 | As the review team (Phase 3 will add the screen), publish it, then edit the price as the owner | Badge changes to "In review" by itself |
| 10 | My listings: Pause, Resume, Mark sold or rented | Each changes the badge |

Automated: `npm run test` → 52 tests, including every allowed and blocked move, ownership, stale
state, plot rules, rent period, and photo requirements.

## 9. Results

| Check | Result |
| --- | --- |
| `npm run lint` | 0 problems |
| `npm run typecheck` | Pass |
| `npm run test` | 52 passed (3 files) |
| `npm run build` | Pass, 19 routes |
| Photo pipeline | 5 photos uploaded through presign → PUT → attach; served back as WebP (2.8 KB card) |
| Fake image | A text file renamed `.jpg` returned 422 "That file is not a valid image." |
| Ownership | guest → 307 to login; other user → 404 (edit, preview, presign); owner → 200 |
| Autosave | Typed values appeared in the database without pressing Save |
| Submit | Status became `PENDING_REVIEW`, redirect to `?submitted=1` |
| Publish | Admin move set `publishedAt` and `expiresAt` 60 days later |
| Material edit | Price changed on a live listing → `PENDING_REVIEW`, badge and lock updated |
| Pause / resume / close | `PAUSED` → `PUBLISHED` → `CLOSED` |
| Not verified | The file picker itself (uploads were driven through the API); real mobile phones |

Note for this machine: in `next dev` the browser here does not finish hydration (the dev websocket
fails), so the browser walk was done against `next start` on port 3100. Production mode hydrated
normally. Your own `npm run dev` may be fine; if buttons look dead, check the browser console for the
HMR websocket error.

Demo data left in the local database: one listing "3 BHK apartment in Baner with covered parking"
with 5 photos, now `CLOSED` after the last test, and an admin account `admin@leloghar.example`.

## 10. Known gaps and next phase

- No moderation screen yet. Publishing was done with a script; Phase 3 builds `/admin` and the queue.
- No `ListingStatusHistory` and no reason storage for admin moves (Phase 3, LIST-10).
- Duplicate flagging (LIST-09) and reports (ADM-04) are Phase 3.
- The public property page `/property/[id]` does not exist yet; `ListingCard` and `ListingDetail` are
  ready for Phase 4.
- Photos cannot be edited by dragging; arrows and a "Cover" button do the job.
- No expiry job yet (Phase 5). `expiresAt` is written but nothing flips the status.
- Form autosave saves the whole form on every run. Fine at this size; a per-step save would be
  cheaper later.

## 11. Quiz yourself

1. Where does the rule "a listing may only go from DRAFT to PENDING_REVIEW" live, and what happens if
   someone writes to `status` directly?
2. Why does the update use `updateMany` with the old status in the WHERE clause?
3. Why is the photo bucket private, and what serves the images?
4. Why is `price` an integer, and why are `areaType` and `areaUnit` separate columns?
5. A live listing's owner changes the area. Trace what happens to the status and why.

Answers:

1. In the `TRANSITIONS` table in `src/server/listings/status.ts`, read by `canTransition`. A direct
   write would skip the table and could produce impossible states, such as a rejected listing that is
   live.
2. It makes a lost race visible. If another tab moved the row first, zero rows match, and we report a
   conflict instead of silently overwriting a state we did not check.
3. The repository and the environment hold the credentials; a public bucket is one more place to get
   wrong. `/api/media/[...key]` streams the file, and a CDN can replace it later.
4. Floats lose paise and compare badly. Area means nothing without its type and unit, so they are
   stored next to the number and shown together.
5. `saveListingAction` compares `MATERIAL_FIELDS`; area changed, so it calls `changeStatus` with
   `asSystem: true` and `materialChange: true`. `PUBLISHED → PENDING_REVIEW` runs, `expiresAt` is
   cleared, and the listing leaves the public results until review.

## 12. Glossary additions

State machine, transition table, guard on write, signed upload link, object key, re-encode, EXIF,
debounce, autosave, material change, draft-friendly column, bucket, presigned PUT, immutable key.
All added to `docs/glossary.md`.
