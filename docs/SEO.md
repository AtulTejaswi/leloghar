# SEO, landing pages and measurement

## Indexable pages

- `/` — home, Organization + WebSite structured data.
- `/[city]/flats-for-sale`, `/[city]/flats-for-rent` — city landing pages.
- `/[city]/[locality]/flats-for-sale|rent` — locality landing pages, with an
  optional admin-written introduction (`Locality.about`).
- `/[city]/[locality]/[n]-bhk-flats-for-sale|rent` — BHK landing pages.
- `/[city]/[budget-slug]` — budget band landing pages (e.g. `under-50-lakh-flats-for-sale`).
- `/[city]/[property-type]-for-sale|rent` — property type landing pages.
- `/property/[id]` — live listing pages only.

`/search` and its filtered combinations are `noindex, follow`. Private areas
(`/account`, `/dashboard`, `/admin`, `/api`, auth pages) are disallowed in `robots.txt`.

## Thin-content gate

A landing page is published and linked only when it has at least
`LANDING_MIN_LISTINGS` (currently 1) live listing. Pages below the gate return
404 and are excluded from the sitemap. Internal-link blocks in the home page and
footer are built from live counts, so no empty doorway pages are linked.

## Sitemap and robots

- `src/app/sitemap.ts` lists static pages, gated landing pages and live listings.
- `src/app/robots.ts` blocks private areas and points to the sitemap.
- Sitemaps are dynamic (`force-dynamic`) and should be re-fetched on each crawl.
  Past ~40,000 URLs, split the listing portion into multiple sitemaps (for example
  `/sitemap/[id].xml`) behind a sitemap index.

## Measurement

- Set `GOOGLE_SITE_VERIFICATION` to the Search Console meta-tag token.
- Privacy-friendly analytics: set `NEXT_PUBLIC_ANALYTICS_DOMAIN` and
  `NEXT_PUBLIC_ANALYTICS_SRC` (for example `https://plausible.io/js/script.js`).
  The script is only rendered when both are set, and its origin is added to the
  Content-Security-Policy automatically at build time.
- Organic landings are visible in the analytics dashboard; session/page logs also
  carry `x-request-id` via `logRequest`.
