# Phase 4 plan: search and the property page

13 December 2026 · Requirements SRCH-01 to SRCH-10, USER-04

This plan follows the Phase 4 prompt in `docs/PLAYBOOK.md` Section 5. It records what
was already in the working tree at the start, what is being rebuilt to match the prompt,
and the order of work.

## What already existed

A previous session built a first version at `/search` and `/property/[id]`, with no
migration and no tag. It is kept where it agrees with the prompt (URL-held filters,
published-only reads, the report queue, the 4:3 card) and rebuilt where it does not.

## Work order

| Step | Work | Files |
| --- | --- | --- |
| 1 | Capture `EXPLAIN` on a synthetic 30,000-row table before indexes | `docs/phase-4-explain.md` |
| 2 | Add the search indexes and migration | `prisma/schema.prisma`, `prisma/migrations/*` |
| 3 | Capture `EXPLAIN` again, same data and query | `docs/phase-4-explain.md` |
| 4 | Seed believable published listings so filters and pagination are testable | `prisma/seed.ts` |
| 5 | Rewrite the search query layer: city, area type, links, nearby localities | `src/server/listings/search.ts`, `src/lib/slug.ts`, `src/config/localities.ts` |
| 6 | Build `/buy/[city]` and `/rent/[city]`; keep `/search` as a redirect | `src/app/buy/[city]`, `src/app/rent/[city]`, `src/app/search` |
| 7 | Left-column filters on desktop, bottom sheet on mobile | `src/components/listings/SearchFilters.tsx`, `SearchResults.tsx` |
| 8 | Home search bar (Buy/Rent, city, locality) and 8 newest listings | `src/app/page.tsx`, `src/components/home-search.tsx` |
| 9 | Property URL `/property/[id]-[slug]`, gallery with keyboard support, similar listings | `src/app/property/[idSlug]`, `src/components/listings/PropertyGallery.tsx` |
| 10 | Login-required report dialog and native share with copy fallback | `src/components/listings/ReportDialog.tsx`, `ShareButton.tsx`, `src/app/actions/reports.ts` |
| 11 | Page metadata and Open Graph tags | route files, `src/app/layout.tsx`, `src/config/site.ts` |
| 12 | Tests: filter combinations, published-only reads, URL round-trip | `tests/search.test.ts`, `tests/search-db.test.ts` |
| 13 | Smoke check, report, `CONTEXT.md`, glossary | `scripts/smoke.mjs`, `docs/*` |

## Decisions inside this phase

- **Routes follow the prompt**: `/buy/[city]` and `/rent/[city]`. `/search?type=buy`
  redirects to the new path, so old links still work.
- **City comes from the URL and the database**, not a hard-coded name in the query.
  The launch city is still the only seeded city; the schema does not change.
- **Area range also asks for the area type.** SRS Section 5 says areas are never
  compared across types, so the filter now requires carpet, built-up, super built-up
  or plot.
- **Area values are never converted.** A sq ft range only looks at sq ft rows.
- **`/property/[id]-[slug]` uses the id to read the row** and ignores the slug when
  looking up. A wrong or old slug still opens the same listing; the canonical link is
  regenerated from the current title.
- **20 results per page**, as the prompt says.
- **Report needs a signed-in user.** Guests see a login link. The server action checks
  again; the button is not the permission.
- **Similar listings are organic only.** Same locality and property type, published,
  excluding the current listing. Sponsored slots arrive in Phase 7.
- **No new dependency.** The bottom sheet, gallery, dialog and native share use React
  and browser APIs only.

## Schema change

One migration adds four indexes. No table or column changes:

- `[status, transactionType, cityId, publishedAt]`
- `[status, transactionType, cityId, localityId, publishedAt]`
- `[status, transactionType, cityId, price]`
- `[status, transactionType, areaUnit, areaValue]`

The first three carry the main list, locality and price-sort queries. The fourth helps
an area-only search. They are all read indexes; listing writes are rare.

## Done means

- A guest opens `/buy/pune`, filters by Baner, ₹30,000 and 2 BHK, reloads, and sees
  the same result; the URL can be shared.
- A non-published listing has no public page and never appears in a result list.
- The property page URL includes a slug, all photos are reachable by keyboard, and
  similar listings are shown.
- A signed-in seeker can report a listing; a guest is asked to log in.
- Lint, type-check, tests and production build pass; the smoke check covers the new
  routes.
