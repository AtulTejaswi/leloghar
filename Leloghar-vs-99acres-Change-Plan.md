# Leloghar vs 99acres: Gap Analysis and Phased Change Plan

**Project reviewed:** `leloghar-main.zip` (Next.js 16, Prisma/PostgreSQL, Razorpay, Pune only)
**Compared against:** 99acres.com
**Date:** 21 December 2026

---

## 0. How to read this document (and what I could not verify)

**What I could actually see on 99acres.** The 99acres homepage, pricing page, verification article and FAQ all refused my tools. What I have is:

- One live 99acres search-results page (flats for sale in Pune), read in full.
- The 99acres App Store listing, which is 99acres' own description of its features.
- Two third-party comparison articles. Both are NoBroker-sponsored, so I used them only for the features they attribute to 99acres.

**What this means for the plan.** Items marked **[Seen]** come from those sources. Items marked **[Industry]** are standard in Indian property portals, but I could not confirm them on 99acres itself. I give no 99acres plan names, prices or quotas, because I couldn't see them. Spot-check any **[Industry]** row on the live site before you commit engineering time to it.

**What I did look at in your project.** The schema and all 11 migrations, `search.ts`, `ListingCard`, `ListingDetail`, `SearchFilters`, the home page, payments, proxy, jobs, the SRS, CONTEXT, README and both existing reports.

**The strategic point first.** 99acres has over 1M listings across India, and you can't beat that. Leloghar's real position is different: one city, every listing reviewed by a person, and free contact. The 99acres comparison article itself lists paywalled owner contact as a weakness. So the plan below copies 99acres' discovery depth, trust signals and owner tooling. It does **not** copy its contact paywall or its scale.

---

## 1. Where Leloghar already matches or beats 99acres

| Area | Leloghar today | Verdict |
|---|---|---|
| Moderation | 9-state lifecycle, review queue, audit log, admin 2FA, status history | Stronger than anything 99acres shows publicly |
| Area data integrity | Area type and unit stored per listing, never compared across types (SRS 5) | Good, keep it |
| Enquiry anti-spam | 5/day limit, 7-day repeat block, rate-limited phone reveal, audit-logged | Good |
| Saved searches and favourites | Present, with daily/weekly email digests via an outbox | At parity on the basics |
| Paid placement | Razorpay, webhook log, refunds, Sponsored label, expiry | Solid for one product |
| Structured data | `RealEstateListing` JSON-LD on property pages | Good start |
| Account control | Data export, account closure, unsubscribe tokens | Ahead (DPDP-friendly) |
| Ops | CI, backup and restore scripts, uptime workflow, request IDs | Ahead of most MVPs |

---

## 2. Feature gap matrix

Legend: ✅ have · 🟡 partial · ❌ missing. **Pri** is my suggested priority: P0 do now, P1 next, P2 later, P3 optional.

### 2.1 Search and discovery

| Feature | 99acres | Leloghar | Pri | Phase |
|---|---|---|---|---|
| Keyword search box | **[Seen]** keyword filter | ❌ locality dropdown only | P0 | 2 |
| Multi-select BHK (1 to 9+) | **[Seen]** 1 to 9, 9+ | 🟡 single "N+" select, max 5+ | P0 | 2 |
| Budget slider, wide range | **[Seen]** below 5 Lac to 100+ Cr, "On Request" | 🟡 two number boxes plus presets | P1 | 2 |
| Posted by: Owner / Dealer / Builder | **[Seen]** | 🟡 Owner / Agent only | P1 | 5, 8 |
| Verified-listing filter | **[Seen]** | ❌ | P0 | 3 |
| Resale vs New Booking | **[Seen]** | ❌ | P1 | 8 |
| Possession year / age of property | **[Seen]** | 🟡 only Ready / Available-now toggle | P1 | 2 |
| With photos / with videos | **[Seen]** | ❌ | P1 | 2, 4 |
| Furnishing | **[Seen]** | ✅ single-select | P2 | 2 |
| Many area units (Acre, Guntha, Hectare, Bigha ...) | **[Seen]** about 18 units | 🟡 sq ft, sq m, sq yd only | P1 | 2 |
| Commercial property | **[Seen]** shops and commercial in app listing | 🟡 types seeded, but search hides non-residential | P1 | 2 |
| Plots / land | **[Seen]** | 🟡 Plot type exists | P1 | 2 |
| Map search with nearby civic amenities | **[Seen]** | ❌ (SRCH-11 unbuilt, no lat/lng in schema) | P1 | 2, 4 |
| Similar localities | **[Seen]** | 🟡 similar listings only, no similar localities | P2 | 6 |
| "AI-backed" personalised search | **[Seen]** | ❌ | P2 | 6 |
| Sort options | not visible on the page I read | 🟡 newest, price low/high | P1 | 2 |
| Shortlist from the card | **[Seen]** | ✅ favourite heart | none | none |
| Property alerts | **[Seen]** | ✅ daily/weekly only | P1 | 6 |
| Pretty SEO URLs per locality, BHK and budget | **[Seen]** `/flats-in-pune-40-lakhs-to-60-lakhs-ffid`, many such pages | ❌ everything is `/search?...` | **P0** | 1 |

### 2.2 Listing cards and property page

| Feature | 99acres | Leloghar | Pri | Phase |
|---|---|---|---|---|
| Price per sq ft on card | **[Seen]** | ✅ | none | none |
| Society / project name on card | **[Seen]** | ❌ stored but not shown on card | P0 | 2 |
| Floor "3rd of 8" on card | **[Seen]** | ✅ | none | none |
| Tags: Resale/New, UC/Ready, Freehold/Co-op | **[Seen]** | ❌ | P1 | 4 |
| "Posted by" name on card | **[Seen]** | 🟡 role badge only (agency name for agents) | P1 | 2 |
| Contact from the card ("Contact ... FREE") | **[Seen]** | ❌ must open detail page | P1 | 4 |
| "99acres has verified details" note | **[Seen]** | ❌ | P0 | 3 |
| Videos, floor plans, virtual tour | **[Seen]** "genuine photos and videos" | ❌ photos only | P1 | 4 |
| Price trends for the locality | **[Seen]** | ❌ | P1 | 6 |
| Resident reviews for the locality | **[Seen]** | ❌ | P2 | 6 |
| Price vs locality median on each listing | **[Industry]** | ❌ | P1 | 6 |
| EMI calculator / loan lead | **[Industry]** | ❌ | P2 | 6 |
| Rental-specific fields (preferred tenant, pets, lock-in) | **[Industry]** | ❌ | P1 | 4 |

### 2.3 Trust

| Feature | 99acres | Leloghar | Pri | Phase |
|---|---|---|---|---|
| Physical property verification, free for owners | **[Seen]** | ❌ (review is document-free, desk-based) | P0 | 3 |
| Verified badge on cards and detail | **[Seen]** | 🟡 "Phone verified" badge exists but isn't a listing-level signal | P0 | 3 |
| RERA registration shown | **[Industry]** | ❌ (SRS PROJ-03 says display "as supplied") | P1 | 3, 8 |
| Stale-listing control | **[Industry]**, and the comparison article names it as a portal-quality test | 🟡 60-day expiry, no "still available?" check | P1 | 3 |
| Abuse reporting | **[Seen]** "report abuse" link | ✅ | none | none |

### 2.4 Owner, agent and builder tools

| Feature | 99acres | Leloghar | Pri | Phase |
|---|---|---|---|---|
| Free listing | **[Seen]** | ✅ | none | none |
| Dashboard to manage listings and leads | **[Seen]** | ✅ | none | none |
| Per-listing analytics (views, reveals, shortlists) | **[Industry]** | ❌ I found no view counter; SRS LEAD-07 asks for views | P0 | 5 |
| Post via WhatsApp | **[Seen]** | ❌ | P3 | 9 |
| Dedicated relationship manager | **[Seen]** | ❌ (an ops function, not code) | P3 | n/a |
| Paid listing packages for owners/agents/builders | **[Seen]** (details not visible to me) | 🟡 featured listing only | P1 | 7 |
| Builder / project pages | **[Seen]** "New Projects" in footer | ❌ (SRS PROJ-01..03 unbuilt) | P1 | 8 |
| Agent public profile page | **[Industry]** | ❌ | P1 | 5 |

### 2.5 Platform

| Feature | 99acres | Leloghar | Pri | Phase |
|---|---|---|---|---|
| Native iOS / Android apps | **[Seen]** 4.5★, about 1.2K ratings | ❌ responsive web only | P2 | 9 |
| Multi-city | **[Seen]** | ❌ `site.city` is hard-wired in 37 places | P2 | 9 |
| Regional language | **[Industry]** | 🟡 Devanagari font fallback only | P2 | 9 |

---

## 3. Problems in your own project to fix regardless of 99acres

I found these while reading the code. They're cheap to fix now and expensive later.

| # | Finding | Why it matters | Fix |
|---|---|---|---|
| T1 | **Foreign-key rules contradict nullability.** `Enquiry.seekerId` is `NOT NULL` but the FK is `ON DELETE SET NULL`. Same for `Invoice.userId`, `Invoice.planId` and `Entitlement.planId`. | Hard-deleting a user or plan fails with a constraint error at runtime. Account closure appears to use status `CLOSED`, which hides it today. | Choose per table: make the column optional, or use `RESTRICT`. Add a migration and a test. |
| T2 | **`clearExpiredFeatures()` is a write (`updateMany`) on every search and home page render.** | A write on the hottest public path. It is cheap now and a lock risk under load. | Run it in the existing jobs runner every 5 to 15 min. At read time, use `isFeaturedActive` logic or order by `featuredUntil > now`. |
| T3 | `Enquiry.status` is a free `String` ("New", "Contacted" ...). | Typos are possible, and no DB-level guarantee. | Convert to a Prisma enum. |
| T4 | `SavedSearch.filters` is a JSON **string**. | Needs manual parsing and has no DB-side queries. | Use `Json`, keep `parseSearchParams` as the validator. |
| T5 | `Entitlement.userId` is `@unique`: one entitlement per user. | Blocks stacked or multiple plans and quotas (Phase 7). | Drop uniqueness and add quota fields before building new plans. |
| T6 | `Plan.feature` enum has one value (`FEATURED_LISTING`), and `Plan.planId` is an unexplained unique field. | Fine today, but it's the extension point for Phase 7. | Document or remove `planId`, extend the enum. |
| T7 | **Docs contradict each other.** README says 117 tests passing and v1.0.0 (package.json says 0.1.0). The assessment report says 79 pass, 8 fail. CONTEXT.md stops at "end of Phase 5". `REMEDIATION_PLAN_TO_95_PLUS.md` says payments return 501, but payments are now implemented. | A new developer can't tell what is true. | One status doc, regenerated from CI. Mark the old reports as historical or delete them. |
| T8 | README links a `LICENSE` file that isn't in the zip, and the clone URL looks like a placeholder. | Looks unfinished to a client. | Add a license or remove the claim. |
| T9 | `site.ts` still has `@leloghar.example` support and grievance emails and a generic "Grievance Officer". Its own comment says a named person must replace this before launch. | Legal exposure for an Indian portal. | Replace before launch. |
| T10 | No `sitemap.xml`, `robots.txt` or `manifest`. Only the property page has metadata and JSON-LD. | See Phase 1. | Phase 1. |
| T11 | Search uses offset pagination plus a `count(*)` on every request, with no text index. | Fine below about 50K listings. | See Phase 2 and Phase 9. |

---

## 4. The phased plan

Effort uses **S** (up to 2 days), **M** (3 to 7 days) and **L** (1 to 3 weeks) for one developer familiar with the codebase. Phases are ordered so each one unlocks the next. Phases 0 to 3 should ship before any marketing spend.

---

### Phase 0: Foundations and hygiene (about 1 week)

**Goal:** a clean base, with no schema traps before you add features.

| ID | Task | Files | Effort |
|---|---|---|---|
| 0.1 | Fix FK/nullability mismatches (T1) with a migration and a test that deletes a user with enquiries | `prisma/schema.prisma`, new migration, `tests/` | S |
| 0.2 | Move `clearExpiredFeatures` out of the read path (T2) | `src/server/listings/search.ts`, home page, `scripts/run-jobs.ts` | S |
| 0.3 | `Enquiry.status` to enum; `SavedSearch.filters` to `Json` (T3, T4). Write a backfill for existing rows | schema, `src/server/leads.ts`, `src/app/actions/leads.ts`, `jobs/saved-searches.ts` | M |
| 0.4 | Relax `Entitlement` uniqueness and add `quota` / `used` columns (T5, T6) | schema, `src/server/payments`, webhook route | M |
| 0.5 | Reconcile docs (T7, T8): one `docs/STATUS.md`, archive old reports, fix README badges and version | `README.md`, `CONTEXT.md`, reports | S |
| 0.6 | Replace placeholder legal contacts (T9) | `src/config/site.ts` | S |
| 0.7 | Add a CI check that fails if migrations and `schema.prisma` drift | `.github/workflows/ci.yml` | S |

**Exit check:** `npm run lint && typecheck && test && build` is green, and the new FK test passes.

---

### Phase 1: SEO and landing pages (about 1.5 weeks)

**Why first:** this is the biggest structural difference. The 99acres page I read lives at a clean URL (`/flats-in-pune-40-lakhs-to-60-lakhs-ffid`), and its footer carries clusters of "People in Pune are searching for", "top resale and new bookings" and "best residential areas" links. Leloghar's search is a query-string page, which search engines treat as one thin URL. Portals get most of their free traffic from these pages.

| ID | Task | Detail | Effort |
|---|---|---|---|
| 1.1 | `app/sitemap.ts` and `app/robots.ts` | List published listings and landing pages. Split sitemaps once you pass about 40K URLs. Disallow `/account`, `/dashboard`, `/admin`, `/api`. | S |
| 1.2 | Landing-page route family | `/{pune}/flats-for-sale`, `/{locality}/{bhk}-bhk-flats-for-rent`, `/{budget-band}`, `/{property-type}`. These are thin wrappers over `searchListings` with fixed filters and server-rendered copy. | M |
| 1.3 | `generateMetadata` for search and landing pages | Unique title and description, canonical URL. `noindex` on filtered/sorted/paged query combinations, and index only the curated landing pages. | S |
| 1.4 | Internal-link blocks | "Popular localities", "Budget bands", "BHK" link sections in the footer and on the home page, built from live counts. Show a link only when it has at least N listings. | S |
| 1.5 | More structured data | `BreadcrumbList` and `ItemList` on landing pages, `Organization` and `WebSite` with a search action on the home page | S |
| 1.6 | Open Graph image per listing (cover photo) and a default one | Property page `generateMetadata` | S |
| 1.7 | Locality text blocks | Each landing page needs real, editable text (SRS ADM-06). Add a `Locality.about` field and an admin editor. | M |
| 1.8 | Measure | Search Console and a privacy-friendly analytics tool. Record organic landings. | S |

**Watch out:** don't generate thousands of near-empty pages. Google treats those as thin content, so gate each page on a minimum listing count.

**Exit check:** every landing page has a unique title, canonical URL and at least N live listings, and the sitemap validates.

---

### Phase 2: Search and filter parity (about 2.5 weeks)

| ID | Task | Detail | Effort |
|---|---|---|---|
| 2.1 | Free-text search with autosuggest | Postgres `pg_trgm` for localities and societies, and `tsvector` over title, description and society. The SRS already says to start with Postgres, so don't add Meilisearch yet. Add a GIN index migration. | M |
| 2.2 | Multi-select filters | BHK (exact: 1, 2, 3, 4, 5+, not "N+"), property type, furnishing, locality (several). Change `SearchQuery` fields to arrays and keep `parseSearchParams` as the single sanitiser. | M |
| 2.3 | New filters | Verified only (Phase 3), with photos, with video (Phase 4), possession year or age of property, facing, bathrooms, floor range, amenities (reuse `ListingAmenity`). Add the matching chips and `hrefWith` entries. | M |
| 2.4 | Sort | Add relevance (when a text query is present), area, price per sq ft, "recently updated". Keep Sponsored first but labelled (SRCH-12). | S |
| 2.5 | Area units for Maharashtra | Add **Guntha**, Acre and Hectare to the `AreaUnit` enum with conversion helpers. Plot sellers in Pune use them. | S |
| 2.6 | Commercial and land | `searchOptions` filters `residential: true`. Add a Residential / Commercial / Plot switch with the right filter set for each. | M |
| 2.7 | Card upgrades | Show society name, poster name, and a Verified tag (Phase 3). Add a small photo carousel. | S |
| 2.8 | Map view (SRCH-11) | Add `lat` and `lng` (rounded) to `Locality` and `Listing`. Use **Leaflet with OpenStreetMap** tiles (no API cost). Pins are locality-level or fuzzed, per SRS 5. Add a List / Map toggle. | L |
| 2.9 | Keyset pagination and cached counts | Only if search p95 exceeds your budget. Measure first. | M |

**Exit check:** `tests/search.test.ts` extended for arrays, text search and new units. Add a Playwright path: type "baner 2bhk", filter, then open the map.

---

### Phase 3: Trust and verification (about 2 weeks)

**Why it matters:** the 99acres app listing leads with "verified listings" and free physical verification. A platform that already has human moderation can use the same claim, but only if it's made precise.

| ID | Task | Detail | Effort |
|---|---|---|---|
| 3.1 | Define verification tiers in writing | Suggested: **Phone verified** (exists), **Reviewed** (every listing today), **Physically verified** (a person visited, with date). Don't use one vague "Verified" badge. | S |
| 3.2 | `ListingVerification` model | `listingId`, `level`, `verifiedAt`, `verifiedById`, `visitNotes`, `evidence` (private photos), `expiresAt` (for example 6 months). Admin queue and audit events. | M |
| 3.3 | Verified badge and filter | On card, detail page and search filter. Show "Verified on <date>". Remove the badge automatically on a material edit (reuse the state-machine rule). | S |
| 3.4 | Owner request flow | "Request a verification visit" button in the dashboard, with scheduling slots. Start free for owners. | M |
| 3.5 | RERA field | `reraNumber` on `AgentApplication`/`User` (the agent form already asks for it in free text) and on Listing. Validate the format, display it **as supplied** with no endorsement wording (SRS PROJ-03). | S |
| 3.6 | Freshness | Scheduled job asks owners "Is this still available?" at day 20/40 with a one-click confirm link. Show "Confirmed available <date>" on the page. Auto-pause if there's no reply, using the existing expiry job. | M |
| 3.7 | Image and text screening | Perceptual-hash duplicate photos across listings, and flag phone numbers or URLs in descriptions. Feed results into the existing duplicate hint in admin. | M |
| 3.8 | Poster trust card | Joined date, active listings, response rate and median response time, calculated from enquiries. | S |
| 3.9 | Update copy | Home "How a listing gets checked" and `/listing-policy` must describe exactly what each tier means. | S |

**Risk:** physical verification is an operations cost and a legal claim. Start with a small paid-for-by-you pilot in two or three localities, and keep the "we do not check title documents" disclaimer.

---

### Phase 4: Property page depth (about 2 weeks)

| ID | Task | Detail | Effort |
|---|---|---|---|
| 4.1 | New listing fields | Ownership (freehold / co-op society / leasehold), sale type (resale / new booking), parking, water source, flooring, overlooking, gated society. **Rent-specific:** preferred tenant (family / bachelors / company), pets, non-veg, lock-in months, brokerage. One migration, extend `schema.ts`, `ListingForm`, `labels.ts`. | M |
| 4.2 | Video and floor plan | Floor-plan image type on `ListingPhoto` (`kind` enum). Video as an embed URL (YouTube/Vimeo) validated against an allowlist, not an upload. | M |
| 4.3 | Card tags | Resale/New, UC/Ready (with possession date), Freehold/Co-op as seen on 99acres. | S |
| 4.4 | Nearby places | Server-side call to OSM Overpass (cache per locality) for schools, hospitals, metro, malls. Show on the detail page, and use as the data behind the map view. | M |
| 4.5 | Contact options | Add "Request callback" and "Schedule a visit" (LEAD-08) next to the enquiry form. Add a provider-side confirm. Opt-in WhatsApp click-to-chat for seekers, logged like phone reveals. | M |
| 4.6 | Lower-friction contact | Today a guest must sign up before enquiring. 99acres' card shows a "Contact ... FREE" button. **Product decision for you:** allow a phone-OTP-verified guest enquiry (name, phone, OTP) instead of a full account. Keep every existing rate limit. SRS Section 3 currently forbids this, so it needs an explicit change. | M |
| 4.7 | "Other listings by this poster" and "Nearby localities" blocks | Reuse `similarListings` patterns | S |
| 4.8 | Price insight chip | "12% below the Baner median" (needs Phase 6.1 data, so ship later and hide it when the sample is too small). | S |

---

### Phase 5: Owner and agent tools (about 2 weeks)

| ID | Task | Detail | Effort |
|---|---|---|---|
| 5.1 | Listing analytics | New `ListingEvent` table (`VIEW`, `PHONE_REVEAL`, `SHORTLIST`, `ENQUIRY`, `SHARE`) with a daily rollup table. Dedupe views per session and exclude bots. Chart in the dashboard (7/30 days) and a funnel per listing. This also completes SRS LEAD-07. | L |
| 5.2 | Listing quality score | "Your listing is 70% complete: add a floor plan, 3 more photos". Computed, never blocking. | S |
| 5.3 | Lead CRM basics | Follow-up date and reminder email, CSV export, templates for WhatsApp replies (the leads page already builds `wa.me` links). | M |
| 5.4 | Refresh, boost and clone | "Refresh" re-sorts a listing by bumping a `sortAt` timestamp (rate-limited), "Clone listing" for agents with several similar flats. | S |
| 5.5 | Agent / agency profile | `/agent/[slug]` page: agency name, RERA number, listings, response stats, verified-visit count. Add the link from every card. | M |
| 5.6 | Bulk upload | CSV import for agents, going through the same validation and the same review queue as manual posting. | L |
| 5.7 | Posting funnel | Let people start `/post` before signing in and save the draft in the session, then require login at submit. Measure drop-off first. | M |

---

### Phase 6: Seeker engagement and market data (about 3 weeks)

| ID | Task | Detail | Effort |
|---|---|---|---|
| 6.1 | Locality price trends | Nightly job writes `LocalityStat` (locality, month, deal type, property type, median price per sq ft, listing count). **Show a chart only above a minimum sample (for example 15 listings) and always print "based on N listings on Leloghar".** Below that, hide the chart. Don't imply market-wide data you don't have. Public ready-reckoner / registration data can supplement it, but check its terms of use before using it. | L |
| 6.2 | Locality reviews and ratings | `LocalityReview` with several rating dimensions. Gate it to signed-in users with a verified phone, moderate it through the existing admin and reports queue, and allow one review per user per locality. | L |
| 6.3 | Compare (USER-03) | Up to 4 listings, side by side, stored in the URL so it can be shared. | M |
| 6.4 | Recently viewed | Cookie for guests, DB for signed-in users | S |
| 6.5 | Faster alerts | Instant email on a new match (the outbox exists), price-drop alert on favourites, and a "back on market" alert. SMS or WhatsApp later via the existing OTP provider interface. | M |
| 6.6 | Natural-language search | Parse "2 bhk in baner under 50 lakh ready to move" into a `SearchQuery` using an LLM, then **validate the output with the same `parseSearchParams` before it touches the database**. Fall back to normal search on any failure. This is a cheap answer to 99acres' "AI-backed search". | M |
| 6.7 | Similar localities | Based on shared price band and listing profile from `LocalityStat` | S |
| 6.8 | Calculators | EMI, stamp duty and registration, rent vs buy. Keep rates in config so you can update them, and add a "check the current government schedule" note. Optional loan-enquiry lead form with consent. | M |

---

### Phase 7: Monetisation expansion (about 2 weeks)

You have the payment plumbing. What's missing is the product range. Keep **contact free for seekers**, because that is your edge over 99acres' paid owner contact.

| ID | Task | Detail | Effort |
|---|---|---|---|
| 7.1 | Extend `PlanFeature` | `LISTING_PACK` (extra active listings), `BOOST` (refresh credits), `EXTENDED_VALIDITY`, `AGENT_SUBSCRIPTION`, `PROJECT_PACKAGE` | M |
| 7.2 | Free-tier limits | For example, owners get N free active listings, and agents buy a plan. Enforce on the server in the same place the state machine checks. | M |
| 7.3 | Quota engine | Use the Phase 0.4 `Entitlement` quota fields. A listing pack decrements on publish and restores on close. | M |
| 7.4 | GST invoices | Capture GSTIN, produce PDF invoices (the `Invoice.pdfUrl` field exists), and add a GST-compliant numbering series. Confirm tax treatment with your accountant. | M |
| 7.5 | Coupons and refunds UI | Admin-created codes, and a refund button wired to your existing refund tracking | S |
| 7.6 | Auto-renew | Razorpay Subscriptions for agent plans | M |
| 7.7 | Revenue dashboard in admin | MRR, conversions, refunds, and webhook failures | S |

---

### Phase 8: Builders and projects (about 3 weeks)

This is SRS PROJ-01 to PROJ-03, and the largest feature 99acres has that you lack.

| ID | Task | Detail | Effort |
|---|---|---|---|
| 8.1 | `Builder` and `Project` models | Organisation account with admin approval, new `BUILDER` role | M |
| 8.2 | Project page | Unit types and configurations, price range, possession date, RERA number (as supplied), amenities, brochure, floor plans, payment plan, construction updates | L |
| 8.3 | Project search and "New launches" | Own search facet plus a landing page per locality | M |
| 8.4 | Lead routing | Project enquiries go to the builder team, with multiple users per organisation | M |
| 8.5 | "New booking" listings | Link resale vs new booking in the search filter (Phase 2.3) | S |
| 8.6 | Project SEO pages | Reuse the Phase 1 landing pattern | S |

---

### Phase 9: Platform scale (ongoing, start after Phase 3)

| ID | Task | Detail | Effort |
|---|---|---|---|
| 9.1 | PWA | `manifest`, service worker for shell caching, "Add to home screen". The SRS already plans this before native apps. | M |
| 9.2 | Marathi and Hindi | `next-intl` or similar. You already load Noto Sans Devanagari. Translate UI first, listing text stays as the poster wrote it. | L |
| 9.3 | Multi-city | Replace the 37 `site.city` references with a city taken from the URL (`/pune/...`). Seed the next city's localities. Do this **before** you add a second city, and not as part of it. | L |
| 9.4 | Search engine | Move to Meilisearch or OpenSearch only when Postgres search misses your latency target | L |
| 9.5 | Caching and CDN | Cache home and landing pages with revalidation, serve images through the CDN (`S3_PUBLIC_URL` already supports it) | M |
| 9.6 | Native apps | After the PWA proves demand. Or wrap the web app first. | L |
| 9.7 | Observability | Sentry or similar on top of `monitoring.ts`, plus a core-web-vitals budget in CI | M |
| 9.8 | WhatsApp posting and alerts | WhatsApp Business API, which means template approval and cost. Last, not first. | L |

---

## 5. Suggested order and timeline

| Order | Phase | Calendar (1 developer) | Ship gate |
|---|---|---|---|
| 1 | 0 Foundations | Week 1 | Green CI |
| 2 | 1 SEO | Weeks 2 to 3 | Sitemap indexed |
| 3 | 2 Search | Weeks 3 to 6 | Text search and map live |
| 4 | 3 Trust | Weeks 6 to 8 | Pilot verification in 2 to 3 localities |
| 5 | 4 Property page | Weeks 8 to 10 | |
| 6 | 5 Owner tools | Weeks 10 to 12 | Analytics live |
| 7 | 6 Engagement and data | Weeks 12 to 15 | Needs enough listings for trends |
| 8 | 7 Monetisation | Weeks 15 to 17 | |
| 9 | 8 Projects | Weeks 17 to 20 | |
| 10 | 9 Platform | Parallel, from week 8 | |

With two developers, Phases 1 and 3 can run in parallel, and Phases 4 and 5 can too.

**Things that depend on data volume, not code.** Price trends (6.1), reviews (6.2), the price-insight chip (4.8) and similar localities (6.7) only look credible once Pune has a few hundred live listings. Build the feature, but gate its visibility on a minimum sample so you never show a chart that is really three data points.

---

## 6. What I would not copy from 99acres

- **Paywalled contact.** The comparison article calls it out as a weakness. Free contact is a reason for seekers to prefer you.
- **Scale claims.** Don't advertise "lakhs of listings". Lean on "every listing reviewed".
- **A vague "Verified" label.** Use the tiers in Phase 3 and say exactly what was checked.
- **Thin programmatic pages.** Only generate landing pages that have real listings and real text.

---

## 7. Open decisions for you

1. Allow a **guest enquiry with phone OTP** (Phase 4.6)? It lifts conversion, but it changes SRS Section 3.
2. Will you fund **physical verification visits**, and in which localities first?
3. Is **commercial and plot** inventory in scope for launch, or after Pune residential is healthy?
4. **Multi-city timing:** do the refactor (9.3) before or after Phase 6?
5. Which free-tier limit for owners (Phase 7.2)?

---

## Sources

- [99acres: Flats for sale in Pune (search results page)](https://www.99acres.com/flats-in-pune-ffid): filters, card contents, footer link clusters
- [99acres on the App Store](https://apps.apple.com/app/id781765588): feature list, rating
- [NoBroker vs 99acres vs Magicbricks (MediaNews4U, partner content)](https://www.medianews4u.com/nobroker-vs-99acres-vs-magicbricks-comparing-search-experience-owner-access-and-property-services/): price trends, paywalled owner contact, and the stale-listing test
- [Property portals compared (UNI India press release, sponsored)](https://www.uniindia.com/press-releases/property-portals-compared-which-features-matter-more-than-listing-volume-when-buying-or-renting/236833): general portal features. It does not mention 99acres, so it is used only for **[Industry]** items.
- Your project: `prisma/schema.prisma`, `src/server/listings/search.ts`, `src/components/listings/*`, `docs/SRS.md`, `CONTEXT.md`, `README.md`, and the two existing reports
