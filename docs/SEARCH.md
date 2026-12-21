# Search and filters

Leloghar search is URL-first: the query string is the only input, sanitized by
`parseSearchParams` in `src/server/listings/search.ts`. Only `PUBLISHED` listings in the
launch city are ever returned.

## Free text

- `q` matches tokens across title, description, society, locality and property type
  (`ILIKE` per token, AND across tokens, OR across fields). Partial words work.
- BHK tokens such as `2 BHK`, `2bhk` or `2+bhk` are lifted out of `q` and applied as
  the exact BHK filter.
- With `q` and no `sort`, results sort by relevance score (title > society/locality >
  description). `sort=relevance` can also be requested explicitly.
- Postgres migration `20261221080000_phase2_search_parity` adds `pg_trgm` GIN indexes
  for localities and listing text plus a `tsvector` GIN index over
  title/description/society for future ranking work.
- `/api/search/suggest?q=...&type=buy|rent` returns locality and published-society
  suggestions (trigram similarity, capped at 5 each, cached 30 seconds). It is used by
  the search page keyword bar.

## Filters

- Multi-select arrays: `locality`, `propertyType`, `bedrooms` (1–4 exact, `5` means
  5+), `furnishing`, `facing`, `amenity`.
- Values are repeated (`locality=baner&locality=aundh`) or comma-separated; both parse
  identically. Saved searches store the normalized comma form.
- Category: `category=residential` (default), `commercial`, `plot`. Residential is the
  default market view and hides commercial/plot listings; legacy listings without a
  type stay visible until reviewed. Changing category in the form clears property type,
  BHK and furnishing selections.
- New filters: `withPhotos`, `withVideo` (Phase 4), `verifiedOnly` (Phase 3),
  `bathroomsMin`, `floorMin`, `floorMax`, `maxAge`, `possessionBy`, `amenity`.
  `possessionBy` keeps listings that are already `READY` or have a possession year up
  to the chosen year.
- Area filters compare only listings stored in the chosen unit and area type
  (`areaUnit`, `areaType`). `GUNTHA`, `ACRE` and `HECTARE` are supported alongside
  `SQ_FT`, `SQ_M`, `SQ_YD`; conversions for display/sorting live in `src/lib/area.ts`.

## Sorting

Keys: `newest` (default), `relevance`, `price_asc`, `price_desc`, `area_asc`,
`area_desc`, `psf_asc`, `psf_desc`, `updated`. Active paid featured placements always
come first (labelled Sponsored), then the chosen sort. Area and price-per-sq-ft sorts
convert all area units to sq ft for comparison; `pricePerSqft` display does the same.

## Map view

`view=map` renders Leaflet with OpenStreetMap tiles (no API key). Pins come from
`listingMapPoint` in `src/lib/geo.ts`: a listing with coordinates gets deterministic
small jitter, and a listing without coordinates gets a deterministic point near its
locality centre. Pins are rounded to 4 decimal places and never expose an exact home
address. Listings whose locality has no coordinates are omitted from the map but stay
in list/grid views.

## Performance and pagination

`searchListings` fetches minimal candidate columns for the filtered set, sorts in JS
(needed for computed price-per-sq-ft and relevance), paginates, then fetches full rows
for the current page only. Queries slower than 500 ms log a structured
`type: "search.slow"` warning with duration and candidate count. Keyset pagination and
cached counts were intentionally deferred: measure the `search.slow` logs first and add
them only if p95 exceeds the budget (Phase 2 task 2.9).
