# Leloghar vs 99acres — Gap Implementation Plan

**Project:** Leloghar — Pune Real Estate Marketplace  
**Source:** `Leloghar-vs-99acres-Change-Plan.md` gap analysis  
**Verdict:** Implement selectively and phased. Do NOT copy paywalled contact, vague "Verified" badges, scale claims, or thin auto-generated pages.  
**Total effort:** ~18-24 weeks solo developer; less with parallelization  
**Status:** Ready for agent execution

---

## Strategic Positioning

| Leloghar Edge | 99acres Weakness (to exploit) |
|---------------|-------------------------------|
| One city, every listing reviewed by a person | 1M+ listings across India, unverified quality |
| Free contact for seekers | Paywalled owner contact (named weakness) |
| Human moderation + audit log | Desk-based review, no physical verification |
| No vendor lock-in on contact | Agent/builder relationship managers |

**Copy:** discovery depth, trust signals, owner tooling, clean SEO URLs  
**Do NOT copy:** contact paywall, "lakhs of listings" claims, vague verification labels, thin programmatic pages

---

## How to Use This Plan

1. **Phase 0 is mandatory** before any marketing spend or client onboarding.
2. **Phases 1-2** are the highest-ROI growth work (SEO + search parity).
3. **Phases 3-9** are post-launch; gate visibility on data volume (e.g., don't show price-trend charts with fewer than 15 listings).
4. Each phase has an **Exit Check** — do not start the next phase until it passes.
5. Effort estimates: **S** (≤2 days), **M** (3-7 days), **L** (1-3 weeks), one developer.

---

## Phase 0: Foundations and Hygiene (Week 1)

**Goal:** Clean base with no schema traps before adding features.  
**Effort:** ~1 week  
**Exit check:** `npm run lint && typecheck && test && build` is green; new FK test passes.

| ID | Task | Files | Effort | Done |
|----|------|-------|--------|------|
| 0.1 | Fix FK/nullability mismatches (Enquiry.seekerId, Invoice.userId, Invoice.planId, Entitlement.planId) with migration + test that deletes a user with enquiries | `prisma/schema.prisma`, new migration, `tests/` | S | ☐ |
| 0.2 | Move `clearExpiredFeatures()` out of the read path; run in jobs runner every 5-15 min; at read time use `isFeaturedActive` logic | `src/server/listings/search.ts`, home page, `scripts/run-jobs.ts` | S | ☐ |
| 0.3 | Convert `Enquiry.status` to Prisma enum; change `SavedSearch.filters` from JSON string to `Json`; write backfill for existing rows | schema, `src/server/leads.ts`, `src/app/actions/leads.ts`, `jobs/saved-searches.ts` | M | ☐ |
| 0.4 | Relax `Entitlement.userId` `@unique`; add `quota` / `used` columns; document or remove `Plan.planId` | schema, `src/server/payments`, webhook route | M | ☐ |
| 0.5 | Reconcile docs: create one `docs/STATUS.md`, archive old reports, fix README badges/version (currently says 117 tests, package.json says 0.1.0) | `README.md`, `CONTEXT.md`, reports | S | ☐ |
| 0.6 | Replace placeholder legal contacts (`@leloghar.example`, generic Grievance Officer) before launch | `src/config/site.ts` | S | ☐ |
| 0.7 | Add CI check that fails if migrations and `schema.prisma` drift | `.github/workflows/ci.yml` | S | ☐ |

---

## Phase 1: SEO and Landing Pages (Weeks 2-3.5)

**Goal:** Fix the biggest structural gap — 99acres gets most traffic from clean, indexed URLs; Leloghar search is a single query-string page treated as one thin URL.  
**Effort:** ~1.5 weeks  
**Exit check:** Every landing page has unique title, canonical URL, and ≥N live listings; sitemap validates.

| ID | Task | Detail | Effort | Done |
|----|------|--------|--------|------|
| 1.1 | `app/sitemap.ts` and `app/robots.ts` | List published listings and landing pages. Split sitemaps past ~40K URLs. Disallow `/account`, `/dashboard`, `/admin`, `/api`. | S | ☐ |
| 1.2 | Landing-page route family | `/{pune}/flats-for-sale`, `/{locality}/{bhk}-bhk-flats-for-rent`, `/{budget-band}`, `/{property-type}`. Thin wrappers over `searchListings` with fixed filters + server-rendered copy. | M | ☐ |
| 1.3 | `generateMetadata` for search and landing pages | Unique title + description, canonical URL. `noindex` on filtered/sorted/paged query combinations; index only curated landing pages. | S | ☐ |
| 1.4 | Internal-link blocks | "Popular localities", "Budget bands", "BHK" sections in footer and home page, built from live counts. Show link only when ≥N listings. | S | ☐ |
| 1.5 | More structured data | `BreadcrumbList`, `ItemList` on landing pages; `Organization`, `WebSite` with search action on home page. | S | ☐ |
| 1.6 | Open Graph image per listing (cover photo) + default | Property page `generateMetadata`. | S | ☐ |
| 1.7 | Locality text blocks | Add `Locality.about` field + admin editor for real, editable text per landing page (SRS ADM-06). | M | ☐ |
| 1.8 | Measure | Search Console + privacy-friendly analytics. Record organic landings. | S | ☐ |

**Watch out:** Don't generate thousands of near-empty pages — Google treats those as thin content. Gate each page on a minimum listing count.

---

## Phase 2: Search and Filter Parity (Weeks 3.5-6)

**Goal:** Match 99acres discovery depth — keyword search, multi-select filters, wide budget range, new property types.  
**Effort:** ~2.5 weeks  
**Exit check:** `tests/search.test.ts` extended for arrays, text search, new units; Playwright path: type "baner 2bhk", filter, open map.

| ID | Task | Detail | Effort | Done |
|----|------|--------|--------|------|
| 2.1 | Free-text search + autosuggest | Postgres `pg_trgm` for localities/societies; `tsvector` over title/description/society. Add GIN index migration. Start with Postgres (SRS says so), don't add Meilisearch yet. | M | ☐ |
| 2.2 | Multi-select filters | BHK exact (1, 2, 3, 4, 5+ not "N+"), property type, furnishing, locality (several). Change `SearchQuery` fields to arrays; keep `parseSearchParams` as single sanitizer. | M | ☐ |
| 2.3 | New filters | Verified only (Phase 3), with photos, with video (Phase 4), possession year/age, facing, bathrooms, floor range, amenities (reuse `ListingAmenity`). Add chips + `hrefWith` entries. | M | ☐ |
| 2.4 | Sort | Relevance (with text query), area, price per sq ft, "recently updated". Keep Sponsored first but labelled (SRCH-12). | S | ☐ |
| 2.5 | Area units for Maharashtra | Add Guntha, Acre, Hectare to `AreaUnit` enum with conversion helpers. | S | ☐ |
| 2.6 | Commercial and land | Residential / Commercial / Plot switch with right filter set for each. `searchOptions` currently filters `residential: true`. | M | ☐ |
| 2.7 | Card upgrades | Show society name, poster name, Verified tag (Phase 3). Add small photo carousel. | S | ☐ |
| 2.8 | Map view (SRCH-11) | Add `lat`/`lng` (rounded) to `Locality` and `Listing`. Leaflet + OpenStreetMap tiles (no API cost). Pins locality-level or fuzzed per SRS 5. List/Map toggle. | L | ☐ |
| 2.9 | Keyset pagination + cached counts | Only if search p95 exceeds budget. Measure first. | M | ☐ |

---

## Phase 3: Trust and Verification (Weeks 6-8)

**Goal:** Match 99acres' "verified listings" lead claim, but make it precise — not a vague badge.  
**Effort:** ~2 weeks  
**Exit check:** Verified badge on card/detail/search filter; physical verification pilot running in 2-3 localities.

| ID | Task | Detail | Effort | Done |
|----|------|--------|--------|------|
| 3.1 | Define verification tiers in writing | Suggested: **Phone verified** (exists), **Reviewed** (every listing today), **Physically verified** (person visited, with date). One vague "Verified" badge is NOT allowed. | S | ☐ |
| 3.2 | `ListingVerification` model | `listingId`, `level`, `verifiedAt`, `verifiedById`, `visitNotes`, `evidence` (private photos), `expiresAt` (e.g., 6 months). Admin queue + audit events. | M | ☐ |
| 3.3 | Verified badge + filter | On card, detail page, search filter. Show "Verified on <date>". Remove badge automatically on material edit (reuse state-machine rule). | S | ☐ |
| 3.4 | Owner request flow | "Request a verification visit" button in dashboard, with scheduling slots. Start free for owners. | M | ☐ |
| 3.5 | RERA field | `reraNumber` on `AgentApplication`/`User` (agent form asks in free text) and on `Listing`. Validate format, display "as supplied" with no endorsement wording (SRS PROJ-03). | S | ☐ |
| 3.6 | Freshness | Scheduled job asks owners "Is this still available?" at day 20/40 with one-click confirm link. Show "Confirmed available <date>". Auto-pause if no reply (reuse expiry job). | M | ☐ |
| 3.7 | Image/text screening | Perceptual-hash duplicate photos across listings; flag phone numbers/URLs in descriptions. Feed into existing admin duplicate hint. | M | ☐ |
| 3.8 | Poster trust card | Joined date, active listings, response rate, median response time (calculated from enquiries). | S | ☐ |
| 3.9 | Update copy | Home "How a listing gets checked" and `/listing-policy` describe exactly what each tier means. | S | ☐ |

**Risk:** Physical verification is an ops cost + legal claim. Start with small paid-by-you pilot in 2-3 localities. Keep "we do not check title documents" disclaimer.

---

## Phase 4: Property Page Depth (Weeks 8-10)

**Goal:** Match 99acres property-page detail — videos, floor plans, ownership types, contact options.  
**Effort:** ~2 weeks

| ID | Task | Detail | Effort | Done |
|----|------|--------|--------|------|
| 4.1 | New listing fields | Ownership (freehold/co-op/leasehold), sale type (resale/new booking), parking, water source, flooring, overlooking, gated society. Rent-specific: preferred tenant, pets, non-veg, lock-in months, brokerage. One migration, extend schema, `ListingForm`, `labels.ts`. | M | ☐ |
| 4.2 | Video + floor plan | `ListingPhoto.kind` enum (photo/video/floor-plan). Video as embed URL (YouTube/Vimeo) validated against allowlist, not upload. | M | ☐ |
| 4.3 | Card tags | Resale/New, UC/Ready (with possession date), Freehold/Co-op as seen on 99acres. | S | ☐ |
| 4.4 | Nearby places | Server-side OSM Overpass call (cache per locality) for schools, hospitals, metro, malls. Show on detail page, and use as data behind map view. | M | ☐ |
| 4.5 | Contact options | "Request callback" and "Schedule a visit" (LEAD-08) next to enquiry form. Provider-side confirm. Opt-in WhatsApp click-to-chat for seekers, logged like phone reveals. | M | ☐ |
| 4.6 | Lower-friction contact | **Product decision:** allow phone-OTP-verified guest enquiry (name, phone, OTP) instead of full account. SRS Section 3 currently forbids this — needs explicit change. Keep every rate limit. | M | ☐ |
| 4.7 | "Other listings by this poster" + "Nearby localities" blocks | Reuse `similarListings` patterns. | S | ☐ |
| 4.8 | Price insight chip | "12% below Baner median" (needs Phase 6.1 data; ship later, hide when sample too small). | S | ☐ |

---

## Phase 5: Owner and Agent Tools (Weeks 10-12)

**Goal:** Dashboard analytics, lead CRM, agent profiles.  
**Effort:** ~2 weeks

| ID | Task | Detail | Effort | Done |
|----|------|--------|--------|------|
| 5.1 | Listing analytics | `ListingEvent` table (VIEW, PHONE_REVEAL, SHORTLIST, ENQUIRY, SHARE) + daily rollup table. Dedupe views per session, exclude bots. Chart in dashboard (7/30 days), funnel per listing. Completes SRS LEAD-07. | L | ☐ |
| 5.2 | Listing quality score | "70% complete: add floor plan, 3 more photos". Computed, never blocking. | S | ☐ |
| 5.3 | Lead CRM basics | Follow-up date + reminder email, CSV export, WhatsApp reply templates (leads page already builds `wa.me` links). | M | ☐ |
| 5.4 | Refresh, boost, clone | "Refresh" re-sorts by bumping `sortAt` timestamp (rate-limited). "Clone listing" for agents with similar flats. | S | ☐ |
| 5.5 | Agent/public profile page | `/agent/[slug]`: agency name, RERA number, listings, response stats, verified-visit count. Link from every card. | M | ☐ |
| 5.6 | Bulk upload | CSV import for agents through same validation + review queue as manual posting. | L | ☐ |
| 5.7 | Posting funnel | Start `/post` before sign-in, save draft in session, require login at submit. Measure drop-off first. | M | ☐ |

---

## Phase 6: Seeker Engagement and Market Data (Weeks 12-15)

**Goal:** Price trends, reviews, compare, faster alerts.  
**Effort:** ~3 weeks  
**Critical:** Gate visibility on data volume — never show charts with <15 listings.

| ID | Task | Detail | Effort | Done |
|----|------|--------|--------|------|
| 6.1 | Locality price trends | Nightly job writes `LocalityStat` (locality, month, deal type, property type, median price/sq ft, listing count). Show chart only above minimum sample (15 listings); always print "based on N listings on Leloghar". Public ready-reckoner data can supplement — check terms of use. | L | ☐ |
| 6.2 | Locality reviews/ratings | `LocalityReview` with rating dimensions. Gate to signed-in users with verified phone. Moderate through existing admin + reports queue. One review per user per locality. | L | ☐ |
| 6.3 | Compare (USER-03) | Up to 4 listings side by side, stored in URL for sharing. | M | ☐ |
| 6.4 | Recently viewed | Cookie for guests, DB for signed-in users. | S | ☐ |
| 6.5 | Faster alerts | Instant email on new match (outbox exists), price-drop alert on favourites, "back on market" alert. SMS/WhatsApp later via existing OTP provider interface. | M | ☐ |
| 6.6 | Natural-language search | Parse "2 bhk in baner under 50 lakh ready to move" into `SearchQuery` using LLM, then **validate output with `parseSearchParams` before DB touch**. Fall back to normal search on failure. Cheap answer to 99acres "AI-backed search". | M | ☐ |
| 6.7 | Similar localities | Based on shared price band + listing profile from `LocalityStat`. | S | ☐ |
| 6.8 | Calculators | EMI, stamp duty/registration, rent vs buy. Keep rates in config; add "check current government schedule" note. Optional loan-enquiry lead with consent. | M | ☐ |

---

## Phase 7: Monetisation Expansion (Weeks 15-17)

**Goal:** Extend payment plumbing into real product range. Keep contact free for seekers — that's your edge.  
**Effort:** ~2 weeks

| ID | Task | Detail | Effort | Done |
|----|------|--------|--------|------|
| 7.1 | Extend `PlanFeature` | `LISTING_PACK`, `BOOST`, `EXTENDED_VALIDITY`, `AGENT_SUBSCRIPTION`, `PROJECT_PACKAGE` | M | ☐ |
| 7.2 | Free-tier limits | Owners get N free active listings; agents buy a plan. Enforce on server where state machine checks. | M | ☐ |
| 7.3 | Quota engine | Use Phase 0.4 `Entitlement` quota fields. Listing pack decrements on publish, restores on close. | M | ☐ |
| 7.4 | GST invoices | Capture GSTIN, produce PDF invoices (`Invoice.pdfUrl` exists), GST-compliant numbering series. Confirm tax treatment with accountant. | M | ☐ |
| 7.5 | Coupons + refunds UI | Admin-created codes; refund button wired to existing refund tracking | S | ☐ |
| 7.6 | Auto-renew | Razorpay Subscriptions for agent plans | M | ☐ |
| 7.7 | Revenue dashboard in admin | MRR, conversions, refunds, webhook failures | S | ☐ |

---

## Phase 8: Builders and Projects (Weeks 17-20)

**Goal:** SRS PROJ-01 to PROJ-03 — largest 99acres feature you lack.  
**Effort:** ~3 weeks

| ID | Task | Detail | Effort | Done |
|----|------|--------|--------|------|
| 8.1 | `Builder` + `Project` models | Organisation account with admin approval, new `BUILDER` role | M | ☐ |
| 8.2 | Project page | Unit types/configurations, price range, possession date, RERA number (as supplied), amenities, brochure, floor plans, payment plan, construction updates | L | ☐ |
| 8.3 | Project search + "New launches" | Own search facet + landing page per locality | M | ☐ |
| 8.4 | Lead routing | Project enquiries go to builder team; multiple users per organisation | M | ☐ |
| 8.5 | "New booking" listings | Link resale vs new booking in search filter (Phase 2.3) | S | ☐ |
| 8.6 | Project SEO pages | Reuse Phase 1 landing pattern | S | ☐ |

---

## Phase 9: Platform Scale (Ongoing, start after Phase 3)

**Goal:** PWA, multi-city, regional language, caching, observability.  
**Effort:** Ongoing

| ID | Task | Detail | Effort | Done |
|----|------|--------|--------|------|
| 9.1 | PWA | `manifest`, service worker for shell caching, "Add to home screen". SRS plans this before native apps. | M | ☐ |
| 9.2 | Marathi + Hindi | `next-intl` or similar. You already load Noto Sans Devanagari. Translate UI first; listing text stays as poster wrote it. | L | ☐ |
| 9.3 | Multi-city | Replace 37 `site.city` references with city from URL (`/pune/...`). Seed next city's localities. Refactor **before** adding city #2. | L | ☐ |
| 9.4 | Search engine | Move to Meilisearch/OpenSearch only when Postgres search misses latency target | L | ☐ |
| 9.5 | Caching + CDN | Cache home/landing pages with revalidation; serve images via CDN (`S3_PUBLIC_URL` supports it) | M | ☐ |
| 9.6 | Native apps | After PWA proves demand. Or wrap web app first. | L | ☐ |
| 9.7 | Observability | Sentry on top of `monitoring.ts`; core-web-vitals budget in CI | M | ☐ |
| 9.8 | WhatsApp posting + alerts | WhatsApp Business API (template approval + cost). Last, not first. | L | ☐ |

---

## Suggested Order and Timeline

| Order | Phase | Calendar (1 developer) | Ship Gate |
|-------|-------|------------------------|-----------|
| 1 | 0 Foundations | Week 1 | Green CI |
| 2 | 1 SEO | Weeks 2-3.5 | Sitemap indexed |
| 3 | 2 Search | Weeks 3.5-6 | Text search + map live |
| 4 | 3 Trust | Weeks 6-8 | Verification pilot in 2-3 localities |
| 5 | 4 Property page | Weeks 8-10 | |
| 6 | 5 Owner tools | Weeks 10-12 | Analytics live |
| 7 | 6 Engagement + data | Weeks 12-15 | Needs ≥15 listings for trends |
| 8 | 7 Monetisation | Weeks 15-17 | |
| 8 | 8 Projects | Weeks 17-20 | |
| 9 | 9 Platform | Parallel, from week 8 | |

**With 2 developers:** Phases 1 and 3 can run in parallel; Phases 4 and 5 can too.

---

## Data-Dependent Features (Gate Visibility)

These only look credible once Pune has a few hundred live listings. **Build the feature, hide it until minimum sample:**

| Feature | Minimum Sample | Source |
|---------|---------------|--------|
| Price trends chart (6.1) | 15 listings | `LocalityStat` |
| Price vs locality median chip (4.8) | 15 listings | `LocalityStat` |
| Locality reviews (6.2) | 5 reviews | `LocalityReview` |
| Similar localities (6.7) | 20 listings | `LocalityStat` |

---

## What NOT to Copy from 99acres

| Feature | Reason |
|---------|--------|
| Paywalled owner contact | Named weakness in comparison article; free contact is your edge |
| "Lakhs of listings" scale claims | You can't win on volume; lean on "every listing reviewed" |
| Vague "Verified" label | Use specific tiers (Phone verified / Reviewed / Physically verified) |
| Thin auto-generated SEO pages | Gate on minimum listing count; avoid thin-content penalty |

---

## Open Decisions for You

1. **Allow guest enquiry with phone OTP** (Phase 4.6)? Lifts conversion but changes SRS Section 3.
2. **Fund physical verification visits**? Start with pilot in 2-3 localities.
3. **Commercial and plot inventory**? In scope for launch or after Pune residential is healthy?
4. **Multi-city timing**? Refactor (9.3) before or after Phase 6?
5. **Free-tier limit for owners** (Phase 7.2)?

---

## Execution Notes for Agents

- **One task at a time.** Don't start Phase N until Phase N-1 exit check passes.
- **Write tests first** for FK changes (0.1), search arrays (2.2), and verification model (3.2).
- **Run the full gate** after each phase: `npm run lint && typecheck && test && build`.
- **Update `docs/STATUS.md`** after each phase so docs never drift again.
- **Do not touch protected paths** unless the task explicitly requires it: `src/server/**`, `prisma/**`, `src/app/actions/**`, `src/app/api/**`, `src/proxy.ts`, `scripts/**`, `next.config.ts`, `package.json`, `package-lock.json`, `.github/**`, `.github/workflows/**`.
- **All changes must be committed** with descriptive messages and tagged at phase boundaries.

---

## Files to Create/Modify

### New Files
- `docs/STATUS.md` — single source of truth (replaces scattered reports)
- `prisma/migrations/20261221*` — FK fixes, enum changes, Json filters, verification model
- `src/server/verification.ts` — verification logic
- `src/server/listings/seo.ts` — sitemap/robots helpers

### Modified Files
- `prisma/schema.prisma` — FK nullability, enums, Json fields, verification model
- `src/server/listings/search.ts` — text search, multi-select, keyset pagination
- `src/app/search/page.tsx` — new filters, sort, map toggle
- `src/components/listings/ListingCard.tsx` — society name, poster name, verified tag
- `src/components/listings/ListingDetail.tsx` — video, floor plan, ownership tags
- `next.config.ts` — sitemap/robots config
- `.github/workflows/ci.yml` — migration drift check

---

## Final Readiness Check (Before Starting Phase 0)

- [ ] Working tree is clean
- [ ] Branch is `main`, up to date with `origin/main`
- [ ] All 96 tests passing
- [ ] Release tag `v1.0.0-client-ready` exists
- [ ] `.env` has `DATABASE_URL`, `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`
- [ ] Docker Desktop running (Postgres + SeaweedFS)

---

*This plan is designed for agent execution. Each task is self-contained with files, effort, and exit criteria. Work through Phase 0 completely before starting Phase 1.*
