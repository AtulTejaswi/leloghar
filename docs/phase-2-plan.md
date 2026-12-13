# Phase 2 plan: Listings

Requirements: LIST-01 to LIST-07. Waiting for the owner's "go" before any schema change.

## 1. Database (new, after your go)

Two tables and seven enums. Every area value keeps its type and unit (SRS 5).

### Listing

| Field | Type | Notes |
| --- | --- | --- |
| `id` | cuid | Primary key |
| `ownerId` | FK → User | Cascade delete with the account |
| `transactionType` | BUY / RENT | Rent shows deposit and maintenance |
| `propertyTypeId` | FK → PropertyType | Apartment, house, villa, builder floor, plot |
| `cityId`, `localityId` | FK | Locality must belong to the city (checked on the server) |
| `society` | text, optional | Project or society name |
| `title` | text | 10 to 120 characters |
| `description` | text | 40 to 4000 characters |
| `price` | integer rupees | Whole rupees. Formatting only on display |
| `pricePeriod` | MONTH / YEAR, optional | Required for rent, null for buy |
| `deposit` | integer, optional | Rent only |
| `maintenance` | integer, optional | Rent only, plus `maintenanceIncluded` flag |
| `negotiable` | boolean | Default false |
| `areaValue` | integer | Stored as a number, never a string |
| `areaType` | CARPET / BUILT_UP / SUPER_BUILT_UP / PLOT | Shown with every area |
| `areaUnit` | SQ_FT / SQ_M / SQ_YD | Default SQ_FT |
| `bedrooms`, `bathrooms`, `balconies` | integer, optional | Plots hide bedrooms and floor |
| `floor`, `totalFloors` | integer, optional | `floor` may be 0 (ground) |
| `furnishing` | UNFURNISHED / SEMI / FURNISHED, optional | |
| `availableFrom` | date, optional | Null means "immediately" |
| `possessionStatus` | READY / UNDER_CONSTRUCTION, optional | |
| `ageYears` | integer, optional | 0 means new |
| `facing` | enum, optional | East, west, north, south, north-east, north-west, south-east, south-west |
| `status` | ListingStatus | Default DRAFT |
| `publishedAt`, `expiresAt` | timestamp, optional | Expiry stays 60 days after publish |
| `createdAt`, `updatedAt` | timestamp | |

Amenities are a many-to-many link table `ListingAmenity` (a listing has many amenities).

### ListingPhoto

| Field | Type | Notes |
| --- | --- | --- |
| `id` | cuid | |
| `listingId` | FK → Listing | Cascade |
| `storageKey` | text | Key in the bucket for the largest size |
| `width`, `height` | integer | After processing |
| `sizeBytes` | integer | After processing |
| `sortOrder` | integer | 0 is the cover photo |
| `createdAt` | timestamp | |

Indexes: `Listing(ownerId, status)`, `Listing(status, publishedAt)` for later search,
`Listing(cityId, localityId)`, `ListingPhoto(listingId, sortOrder)`.

## 2. The nine states and the allowed moves

One function, `changeStatus()`, is the only way a status can change. It takes the actor and a
reason, checks the move against this table, and refuses anything else.

| From | To | Who | Extra rule |
| --- | --- | --- | --- |
| DRAFT | PENDING_REVIEW | Owner | All required fields pass validation |
| PENDING_REVIEW | PUBLISHED | Admin | Phase 3 UI |
| PENDING_REVIEW | NEEDS_CHANGES | Admin | Reason required. Phase 3 UI |
| PENDING_REVIEW | REJECTED | Admin | Reason required. Phase 3 UI |
| NEEDS_CHANGES | PENDING_REVIEW | Owner | After an edit |
| PUBLISHED | PAUSED | Owner | |
| PAUSED | PUBLISHED | Owner | Skips review only if no material field changed |
| PUBLISHED | PENDING_REVIEW | System | Price, location, type or area edited |
| PUBLISHED | EXPIRED | System | 60 days after publish. Phase 5 job |
| EXPIRED | PENDING_REVIEW | Owner | Renew |
| PUBLISHED, PAUSED | CLOSED | Owner | Sold or rented |
| live states | SUSPENDED | Admin | Reason required. Phase 3 UI |
| SUSPENDED | PUBLISHED, REJECTED | Admin | Phase 3 UI |

"Material fields" = price, city, locality, property type, area value, area type, area unit.

Phase 2 builds the owner moves and the system move. Admin moves work in the function but have no
screen until Phase 3. Every change will later write a `ListingStatusHistory` row (LIST-10, Phase 3).
We keep the single function now, so that row is one line to add later.

## 3. Files

New, grouped by job:

| Group | Files |
| --- | --- |
| Storage | `src/server/storage/s3.ts`, `src/server/storage/images.ts`, `docker-compose.yml` (add MinIO) |
| Validation | `src/server/listings/schema.ts` (Zod, one copy for form and API) |
| State machine | `src/server/listings/status.ts` |
| Reads | `src/server/listings/queries.ts` (every read filtered by owner) |
| Actions | `src/app/actions/listings.ts` (create, save step, submit, pause, resume, close, renew, delete) |
| Upload API | `src/app/api/uploads/presign/route.ts`, `src/app/api/listings/[id]/photos/route.ts` |
| Owner screens | `src/app/dashboard/layout.tsx`, `src/app/dashboard/listings/page.tsx`, `.../new/page.tsx`, `.../[id]/edit/page.tsx`, `.../[id]/preview/page.tsx` |
| Form steps | `src/components/listings/ListingForm.tsx` plus `Basics`, `Location`, `Details`, `Photos`, `Description`, `Review` step files |
| Shared views | `src/components/listings/ListingCard.tsx`, `src/components/listings/ListingDetail.tsx` (Phase 4 reuses them) |
| Tests | `tests/listings-status.test.ts`, `tests/listings-validation.test.ts` |
| Docs | `docs/phase-2-report.md`, update `docs/CONTEXT.md` and `docs/glossary.md` |

Changed: `prisma/schema.prisma`, `.env.example`, `src/components/site-header.tsx` (link to
"My listings" for owners), `README.md` (MinIO steps).

## 4. New dependencies (each with one reason)

- `@aws-sdk/client-s3` and `@aws-sdk/s3-request-presigner` — talk to any S3-compatible bucket and
  make short-lived upload links.
- `sharp` — re-encode photos, make three sizes, and drop GPS data.
- `minio` (Docker image only, no npm package) — local storage that speaks the S3 API.

## 5. Choices I will make unless you say otherwise

| Choice | Default |
| --- | --- |
| Storage | MinIO in Docker for development; the same code works with Cloudflare R2 or S3 by changing `.env` |
| Photo sizes | full (1600 px wide), card (800 px), thumb (320 px), WebP |
| Area unit | sq ft by default, with sq m and sq yd selectable |
| Rent period | month by default |
| Autosave | on each step change and every 20 seconds while typing |
| Listing expiry | stored as `expiresAt` now; the daily job that flips it comes in Phase 5 |
| Status history | Phase 3 (LIST-10), one function to extend |

## 6. Order of work

1. Schema, migration, MinIO, storage helpers. Seed three demo listings in Pune.
2. Validation schema and the state machine, with tests first.
3. Create flow: steps 1 to 3, autosave, draft list.
4. Photo upload: presigned links, re-encode, three sizes, reorder, cover.
5. Description and amenities, preview page, submit.
6. Owner actions: pause, resume, close, renew, delete draft. Ownership checks on every route.
7. Checks: lint, type check, tests, build, then the browser walk with 5 photos.

## 7. Exit check (your test, by hand)

An owner creates a listing with 5 photos and submits it. A second logged-in user opens the same
edit URL and gets a 404, not the listing.
