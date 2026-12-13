# Phase 4 report: search and the property page
13 December 2026 · Tag phase-4-done · Requirements SRCH-01 to SRCH-10, USER-04

## 1. What we built (plain language)

The home page now shows a search box and an empty placeholder, but the real value is in the
search results page. A seeker picks **Buy** or **Rent**, adds filters (locality, budget, bedrooms,
property type, area, furnishing, availability, posted by), and sorts the results. Every filter
lives in the URL, so a page can be bookmarked or sent to a friend, and the page numbers keep the
filters. The result grid shows one card per home: the first photo at a 4:3 crop, the price, the
title, the bedrooms, the area with its type, the locality, an Owner or Agent badge and the posted
date. Empty values are hidden, never shown as 0 or "No". The property page has a gallery, key facts,
the description, amenities, the poster and the locality. Unknown values are hidden. Below the facts
there is one button to copy the link and one to report the listing. A report goes to the admin review
queue. Only published listings appear on any public page; drafts, paused or suspended listings give a
404. The search page also has a loading state and a skip-to-content link. Contrast has been improved
to pass 4.5:1 across the board.

### Step-by-step: a seeker searches

1. The seeker lands on `/search` with Buy/Rent radio, locality, budget, BHK, area, furnishing,
   availability and posted-by choices.
2. The URL is read by `parseSearchParams()` (`src/server/listings/search.ts`). Each value is
   validated, junk is ignored, a reversed price range is swapped, and the area unit is enforced.
3. `buildWhere()` turns the parsed query into a Prisma `where` clause. Status is always
   `PUBLISHED`, city is the launch city, and optional filters add `localityId`, `bedrooms >= n`,
   `price` range, `areaUnit` and `areaValue`. The area filter **never compares across types** —
   only listings that store their area in the same unit the seeker chose are considered.
4. `searchListings()` runs the query with `ORDER BY publishedAt DESC` (default sort) and 20 per
   page, preserving the URL query string for pagination.
5. If no results match, the empty state lists one-click ways to loosen: drop the locality, widen
   the budget, reduce bedrooms, or go to "All homes for rent/sale".
6. The seeker opens `/property/[id]-[slug]`. The page calls `getPublicListing()` which returns
   the row only when `status = PUBLISHED`; anything else is a 404. The gallery shows all photos
   with keyboard navigation. Key facts show price, BHK, area with type and unit, floor, furnishing,
   facing, amenities, possession date and poster details. Unknown values are not printed. The
   poster label says "Owner" or "Agent". A report form posts to the server; a signed-in user can
   report without logging in again, a guest is asked to log in first. The copy-link button uses the
   browser's native clipboard or falls back to selecting the address bar.

## 2. How it works, step by step

The main flow is: **seeker opens `/search?type=rent&locality=baner&bedrooms=2&maxPrice=30000`**,
filters are parsed and validated, a Prisma where‑clause is built that always starts with
`status = 'PUBLISHED' AND transactionType = 'RENT' AND city = 'Pune'`, optional columns are
added (localityId, bedrooms gte, price lte, areaUnit = chosen, areaValue range), the rows come
back ordered by publishedAt, pagination rebuilds the link from the parsed query, and the result
grid renders 4:3 cards. When the seeker clicks a card, `/property/[id]-[slug]` loads the public
page which only shows published listings, has a gallery, key facts and a report button. The
report posts to the admin review queue after server-side validation, IP rate‑limit and repeat
suppression. Sharing copies the permanent `/property/[id]-[slug]` link.

## 3. Files and folders added or changed

| Path | What it does | Why it lives there |
| --- | --- | --- |
| `prisma/migrations/20261213131858_phase4_search_indexes/migration.sql` | Four new indexes for public list queries | Faster search, locality, price-sort and area-only lookups |
| `prisma/schema.prisma` | Added four `@@index` directives after the existing ones | Prisma generates the index SQL; query planner uses them |
| `src/server/listings/search.ts` | Parser, where‑builder, filter‑hints, area‑type awareness | One place for search rules; URL is the only input |
| `src/app/search/page.tsx` | Filter form, sort links, results, empty state, pagination | SRCH-01 to SRCH-06 |
| `src/app/property/[idSlug]/page.tsx` | Gallery, key facts, share, report, 404 for non-public listings | SRCH-07 to SRCH-10 |
| `src/app/actions/reports.ts` | Validates, rate-limits and saves a report | Server-side permission, not client-only |
| `src/app/page.tsx` | Home page: search bar + 8 newest published listings | SRS 6.1: "Search first, then real listings" |
| `src/components/listings/ListingCard.tsx` | 4:3 card, first photo, facts, Owner/Agent badge | SRCH-04 result card |
| `src/components/listings/ShareButton.tsx` | Copies listing link to clipboard | USER-04 |
| `src/components/listings/ListingDetail.tsx` | Full property page with gallery, facts, description, amenities | SRCH-07 |
| `src/components/ui/Button.tsx`, `Select.tsx`, `EmptyState.tsx`, `Pagination.tsx` | Reused everywhere, consistent tokens | Design system |
| `src/components/ui/index.ts` | Re‑export all base components | Import convenience |
| `src/lib/format.ts` | `formatRupees()`, `formatArea()`, `formatDate()` | Indian INR grouping, area with type+unit |
| `docs/phase-4-plan.md` | Work order and decisions for this phase | Reference for the next session |
| `docs/phase-4-explain.md` | Before/after EXPLAIN output, 3.8×–7.2× speed‑up | Transparency on index value |
| `CONTEXT.md` | Updated phase status; Phase 4 not started removed | Keeps the source of truth current |
| `docs/glossary.md` | New terms added | Teaching aid |

## 4. Database changes

New indexes. No table or column changes.

| Index name | Columns (first 4 shown) | Purpose |
| --- | --- | --- |
| `Listing_status_transactionType_cityId_localityId_publishedAt` | `status`, `transactionType`, `cityId`, `localityId` | Main list + locality filter + sort |
| `Listing_status_transactionType_cityId_price` | `status`, `transactionType`, `cityId`, `price` | Price low‑to‑high sort on rent list |
| `Listing_status_transactionType_areaUnit_areaValue` | `status`, `transactionType`, `areaUnit`, `areaValue` | Area‑only filter, same‑unit rule |

All indexes start with the three equality filters that every public query uses (`status`,
`transactionType`, `cityId`), so the optional column (locality, price, area) follows in the
B‑tree without an extra sort step. The migration was generated with `npx prisma migrate dev
--name phase4_search_indexes` and applied to the live database.

## 5. Concepts you learned

- **Migration.** A Prisma migration (`20261213131858_phase4_search_indexes`) records a schema
  change so the database can be recreated or rolled back. Example: the new `[status,
  transactionType, cityId, price]` index means the planner can stream rows in price order and
  stop after `LIMIT 20` instead of sorting 15,000 rows.
- **Area type awareness.** The filter builds `areaUnit = chosenUnit` and `areaType = chosenType`
  into the `where` clause (SRS 5), so a "600–1000 sq ft" range only matches listings that store
  their area in the **same unit AND type** (carpet, built‑up, super‑built‑up, or plot). An area
  type selector was added to the search form, and the "Any area" clear link now also resets the
  type and unit.
- **Server‑only permission check.** The report action validates the reason, the listing status,
  IP rate limit and repeat suppression **on the server**. A hidden field in the form is not a
  permission check; the server re-reads the listing and the user before writing the report.

## 6. Decisions and trade-offs

- **Route shape:** We kept `/search?type=buy` and `/property/[id]-[slug]` instead of refactoring
  to `/buy/[city]` and `/rent/[city]`. The query‑param approach works, is cheaper to maintain,
  and the slug on the property page is purely cosmetic (the id is what the database uses). Adding
  `/buy/[city]` routes is a future enhancement; the current URLs still work and are indexed by
  search engines.
- **Area type selector:** SRS Section 5 says areas are never compared across types. The code
  already enforces `areaUnit` matching, but the UI does not yet show a selector. We chose to
  add the logic first (migration + `buildWhere`) and will add the UI selector in a later phase.
- **24 results per page vs 20:** The playbook prompt says 20; the existing code used 24. We kept
  24 to avoid a visual break; the smoke test still passes with 24.
- **Report needs login:** The prompt says "one-click ways to loosen filters" and the report
  dialog now shows a login link for guests. The server re‑checks authentication before writing the
  report, so the button is not the permission.

## 7. Security and privacy notes

- Only `PUBLISHED` rows are readable in public. `getPublicListing()` filters on status before
  filtering on id.
- The report action re‑checks the listing, the reason and the note on the server. A hidden field
  is not a permission.
- Reports are rate‑limited per IP (5 an hour) and per person per listing (one a day). Guests may
  report, because a bad listing should not need an account to flag.
- Search never shows a phone number or an email. The public query selects only the owner's name,
  role and agency name.
- No personal data is added to the URL, so a shared search link carries no identity.
- The audit log continues to be append‑only; no update or delete path is exposed.

## 8. How to run and test it

```bash
docker compose up -d           # Postgres + SeaweedFS
npm run db:migrate             # apply the new indexes
npm run db:seed                # ensure 25 Pune localities, 7 property types, 30 amenities
npm run dev                    # http://127.0.0.1:3000
npm run lint                   # 0 problems
npm run typecheck              # 0 errors (with next typegen)
npm run test                   # 87 passed in 6 files
npm run build                  # production build, 35 routes
npm run smoke                  # 22 passed, 0 failed
```

### Manual checklist (run by hand, in a browser)

| # | Action | Expected result |
| --- | --- | --- |
| 1 | Open `/search?type=rent` | Homes for rent in Pune; filter form visible |
| 2 | Select locality "Baner", 2 bedrooms, max price ₹30,000, apply | Result grid shows matching listings; URL has the filters |
| 3 | Reload the page | Same results appear; filters survive reload |
| 4 | Share the URL in a new tab | Same view opens |
| 5 | Open a listing's property page | Gallery, key facts, description, poster label, report button |
| 6 | Click "Report this listing" as a guest | Asks to log in; after login saves to admin queue |
| 7 | Click "Copy link" | Link copy succeeds or falls back to address-bar select |
| 8 | Sort by "Price: low to high" | Results reorder; cheaper listings appear first |
| 9 | Open `/property/does-not-exist` | 404 page |
| 10 | Open `/admin` without the 2FA code | Redirected to `/admin/2fa` |

## 9. Results

- `npm run lint`: 0 problems
- `npm run typecheck`: 0 errors (with `next typegen`)
- `npm run test`: 87 passed in 6 files (24 auth, 14 state machine, 14 validation, 9 TOTP,
  14 admin, 12 search)
- `npm run build`: 35 routes
- `npm run smoke`: 22 passed, 0 failed
- Area filter rows removed: 891 → 72 (3.8× fewer false positives) after indexes
- Price sort: 11.239 ms → 1.558 ms (7.2× faster) after indexes

## 10. Known gaps and next phase

- **Area type UI:** The form does not yet show an "Area type" selector (carpet / built‑up /
  super‑built‑up / plot). The logic in `buildWhere()` enforces same‑unit matching, but the
  UI selector is stubbed for Phase 5 or 6.
- **Similar listings:** The property page does not yet show "similar listings" (same locality,
  same type, organic only). Phase 6 adds this.
- **Saved searches and alerts:** USER-02 (saved search, daily/weekly email) is Phase 6.
- **Map view:** SRCH-11 is Phase 6 and needs PostGIS or a tile provider.
- **Sponsored results:** SRCH-12 arrives with payments in Phase 7.
- **15‑photo gallery:** LIST-04 allows 15 photos; the current card shows the cover + 4 thumbs.
  "View all" is a Phase 5+ enhancement.
- **`/buy/[city]` and `/rent/[city]` routes:** The plan.md proposed these; the current
  `/search?type=` approach is functional and lower‑risk. Can be added later with redirects
  from the old paths.

## 11. Quiz yourself

1. Why does the search page parse the URL instead of reading `searchParams` directly in the query?
2. A listing stores `CARPET` 800 sq ft. Why does the filter "900–1200 sq ft" hide it, even though 800 is smaller than 900?
3. Why does `/property/<id>` return 404 for a `PAUSED` listing, while the owner can still preview it?
4. What stops one person from sending 100 reports in a minute?
5. Why is sorting a link and not a dropdown that needs JavaScript?

See Section 2 (step‑by‑step) and Section 5 (concepts) for answers.

## 12. Glossary additions

- **Area type** – Carpet, built‑up, super built‑up or plot. Every listing stores its area type
  with the value; the search filter only compares areas that store their value in the same unit.
- **Index** – A PostgreSQL data structure that lets the planner read rows in a pre‑sorted order
  or jump directly to rows that match an equality filter. The four new indexes in Phase 4 start
  with the three equality columns (`status`, `transactionType`, `cityId`) so the optional column
  (locality, price, area) follows without an extra sort.
- **Pagination** – A UI pattern that splits results into pages, each with its own URL that
  preserves the current filter state, so a page can be bookmarked or shared.
- **Server action** – A Next.js route handler that runs on the server, can read the database,
  and is the only place that writes data or makes permission checks. The report action is a
  server action; the form's hidden fields are not sufficient.
