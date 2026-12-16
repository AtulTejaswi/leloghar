# Real estate marketplace SRS v3.0

13 December 2026

A property marketplace for India that ships a narrow, solid MVP first: search, list, enquire and moderate, in one launch city, built in eight phases.

## 1. Product summary and decisions

This SRS replaces v2.0. It keeps the same product idea but cuts scope to what one small team can build, test and learn from, and it turns most "TBD" items into a recommended default you can accept or change (Section 8).

**What the product does.** Seekers search and filter listings for sale and rent, open a property page, save it, and send an enquiry. Owners and agents publish listings and manage the enquiries they get. Admins review every new listing before it goes live.

**What changed from v2.0**

- Every requirement now carries a build phase, so nothing is "P0" and unscheduled at the same time.
- Roles drop from nine to four for MVP: seeker, owner, agent, admin. Moderator and support are admin permissions, not separate roles.
- Builder projects, payments, team accounts, mobile apps, and virtual tours move after launch.
- A design section is added with concrete rules, because the site must read as hand-made.
- Each phase ends with a written learning report so you understand the code as it is built.

**Recommended stack** (technology-neutral in v2.0; fixed here so the build can start)

| Layer | Choice | Why |
| --- | --- | --- |
| Web app | Next.js (App Router) with TypeScript | One codebase for pages, SEO and API routes; large community |
| Styling | Tailwind CSS with a small custom token set | Fast, and avoids the look of a pre-built component kit |
| Database | PostgreSQL | Relational data fits listings, users and leads; PostGIS can be added for map search |
| ORM | Prisma | Readable schema file, easy migrations, good for learning |
| Auth | Email + password and mobile OTP, using Auth.js or a similar library | Matches how Indian users expect to sign in |
| Media | S3-compatible storage (Cloudflare R2 or AWS S3) with image resizing | Cheap, standard, CDN-ready |
| Search | PostgreSQL full-text and filters first; Meilisearch later if needed | Fewer moving parts at MVP |
| Hosting | Vercel or a single VPS for the app; managed Postgres | Simple deploys and rollbacks |
| Mobile | Responsive web and installable PWA first; native apps after launch | Halves the work before product-market fit |

## 2. Scope

The MVP covers residential buy and rent in one city, with owner and agent listings, human moderation and enquiry management.

| Area | MVP (Phases 1–5) | Growth (Phases 6–7) | Later |
| --- | --- | --- | --- |
| Property types | Apartment, house/villa, builder floor, plot | Commercial: office, shop | Warehouse, PG/co-living |
| Transactions | Buy, Rent | Lease | Auction, short stay |
| Accounts | Seeker, owner, agent, admin | Builder/developer organisations | Agent teams and sub-users |
| Discovery | List search, filters, sort, detail page | Saved searches, alerts, compare, map view | Recommendations |
| Contact | Enquiry form, click-to-call after login | Visit requests, in-app messages | WhatsApp integration |
| Money | None; all listings free at launch | Paid plans, featured listings, invoices | Subscriptions for teams |
| Platforms | Responsive web | Installable PWA | Android and iOS apps |
| Languages | English | Hindi | Other regional languages |

**Out of scope for good:** executing purchase or rent transactions, legal title checks, valuation, loan decisions, rent collection, society management. The platform lists properties; it does not guarantee them.

## 3. Roles and permissions

| Role | Can do | Cannot do |
| --- | --- | --- |
| Guest | Search, filter, view listings | Save, enquire, or see phone numbers |
| Seeker | Everything a guest can, plus favourites, enquiries, profile | Create listings |
| Owner | Create and manage own listings, receive and update leads | Edit anyone else's listing |
| Agent | Same as owner, with an agency name shown on listings | Self-approve as agent; admin approval required |
| Admin | Moderate listings, manage users, reports and content, view audit log | Edit a listing's facts without leaving an audit entry |

One account can be a seeker and an owner. Agent status and admin status are granted, never self-selected. Every permission is checked on the server for every request; hiding a button is not access control.

## 4. Functional requirements

Phases: 0 Setup · 1 Accounts · 2 Listings · 3 Moderation · 4 Search and detail · 5 Leads and dashboard · 6 Engagement · 7 Payments and projects · 8 Launch hardening. Priority: Must, Should, Could.

### 4.1 Accounts (AUTH)

| ID | Requirement | Priority | Phase |
| --- | --- | --- | --- |
| AUTH-01 | Register with email or mobile number; verify with a time-limited OTP | Must | 1 |
| AUTH-02 | Log in and out; sessions expire; "forgot password" through a verified channel | Must | 1 |
| AUTH-03 | Choose seeker or owner at sign-up; agent status needs admin approval | Must | 1 |
| AUTH-04 | Edit profile and communication preferences | Must | 1 |
| AUTH-05 | Rate-limit login, OTP and contact actions; lock out repeated failures | Must | 1 |
| AUTH-06 | Request account closure; explain what records are retained and why | Should | 8 |

### 4.2 Listings (LIST)

| ID | Requirement | Priority | Phase |
| --- | --- | --- | --- |
| LIST-01 | Multi-step create form: basics, location, details, photos, description, preview | Must | 2 |
| LIST-02 | Auto-save as draft; resume later | Must | 2 |
| LIST-03 | Server-side validation of required, conditional and range fields | Must | 2 |
| LIST-04 | Upload up to 15 photos per listing (JPEG, PNG, WebP; max 8 MB each); resize and strip location metadata | Must | 2 |
| LIST-05 | Preview exactly as the public page will look | Must | 2 |
| LIST-06 | Submit moves listing to Pending review; material edits to a live listing return it to review | Must | 2 |
| LIST-07 | Owner can pause, resume, mark sold/rented, renew, or delete own listing | Must | 2 |
| LIST-08 | Listing expires after 60 days unless renewed; reminder sent 7 days before | Should | 5 |
| LIST-09 | Flag likely duplicates (same owner, locality, price band, area) for the moderator | Should | 3 |
| LIST-10 | Keep a history of every status change with actor, time and reason | Must | 3 |

### 4.3 Moderation and admin (ADM)

| ID | Requirement | Priority | Phase |
| --- | --- | --- | --- |
| ADM-01 | Admin login protected by a second factor | Must | 3 |
| ADM-02 | Review queue: approve, reject with reason, or request changes | Must | 3 |
| ADM-03 | Suspend or restore listings and users, with a recorded reason | Must | 3 |
| ADM-04 | Reports queue for listings flagged by users; record the outcome | Must | 3 |
| ADM-05 | Audit log for every admin action; admins cannot edit or delete entries | Must | 3 |
| ADM-06 | Manage static content: FAQs, help, policy pages, locality text | Should | 8 |
| ADM-07 | Manage taxonomy: cities, localities, amenities, property types | Must | 3 |

### 4.4 Search and property page (SRCH)

| ID | Requirement | Priority | Phase |
| --- | --- | --- | --- |
| SRCH-01 | Search by city and locality; switch between Buy and Rent | Must | 4 |
| SRCH-02 | Filters: budget, bedrooms, property type, area, furnishing, availability, posted by | Must | 4 |
| SRCH-03 | Sort by newest, price low to high, price high to low | Must | 4 |
| SRCH-04 | Result card: first photo, price, locality, BHK, area, posted-by label, posted date | Must | 4 |
| SRCH-05 | Pagination that keeps filters in the URL, so results can be shared and bookmarked | Must | 4 |
| SRCH-06 | Useful empty state with one-click ways to loosen filters | Must | 4 |
| SRCH-07 | Property page: gallery, key facts, description, amenities, locality, poster details | Must | 4 |
| SRCH-08 | Unknown values shown as blank or hidden, never as 0 or "No" | Must | 4 |
| SRCH-09 | Every area value shows its type and unit (carpet, built-up, super built-up) | Must | 4 |
| SRCH-10 | Report a listing from its page | Must | 4 |
| SRCH-11 | Map view of results with approximate pins | Could | 6 |
| SRCH-12 | Sponsored results always labelled and never mixed in as organic | Must | 7 |

### 4.5 Enquiries and dashboard (LEAD)

| ID | Requirement | Priority | Phase |
| --- | --- | --- | --- |
| LEAD-01 | Logged-in seeker sends an enquiry with name, phone, message and consent text | Must | 5 |
| LEAD-02 | Enquiry routes to the listing's owner or agent; one lead record, one notification | Must | 5 |
| LEAD-03 | Provider inbox: filter by listing and status; statuses New, Contacted, Visit planned, Closed | Must | 5 |
| LEAD-04 | Email notification to provider on a new enquiry | Must | 5 |
| LEAD-05 | Duplicate and spam controls on enquiries: per-user limits, repeat suppression | Must | 5 |
| LEAD-06 | Phone number shown only after login and logged when revealed | Must | 5 |
| LEAD-07 | Provider dashboard: listing counts by status, views, enquiries | Must | 5 |
| LEAD-08 | Visit requests with preferred time and provider confirmation | Should | 6 |
| LEAD-09 | In-app messages between seeker and provider, with report-abuse | Could | 6 |

### 4.6 Engagement (USER)

| ID | Requirement | Priority | Phase |
| --- | --- | --- | --- |
| USER-01 | Save and unsave favourites | Should | 6 |
| USER-02 | Save a search; email alerts daily or weekly | Should | 6 |
| USER-03 | Compare up to 4 listings side by side | Could | 6 |
| USER-04 | Share a listing link | Should | 4 |

### 4.7 Payments and projects (PAY, PROJ)

| ID | Requirement | Priority | Phase |
| --- | --- | --- | --- |
| PAY-01 | Admin defines plans and add-ons (featured listing, extra photos, longer validity) | Should | 7 |
| PAY-02 | Hosted checkout through one Indian payment gateway; no card data on our servers | Should | 7 |
| PAY-03 | Paid features switch on only after a verified gateway webhook; duplicate webhooks are ignored | Should | 7 |
| PAY-04 | Invoices and refund tracking per approved tax rules | Should | 7 |
| PROJ-01 | Builder organisation account with admin approval | Could | 7 |
| PROJ-02 | Project page with unit types, price range, possession status, amenities | Could | 7 |
| PROJ-03 | Regulatory registration numbers displayed only as supplied, with no endorsement wording | Could | 7 |

## 5. Listing data and lifecycle

A listing moves through nine states. The server checks every move, and each one is saved with who made it, when, the old and new state, and a reason where one applies.

| From | To | Who can do it |
| --- | --- | --- |
| Draft | Pending review | Owner, on submit |
| Pending review | Published | Admin |
| Pending review | Needs changes | Admin, with a reason |
| Pending review | Rejected | Admin, with a reason |
| Needs changes | Pending review | Owner, after editing |
| Published | Paused | Owner |
| Paused | Published | Owner (skips review if nothing material changed) |
| Published | Pending review | System, when price, location, type or area is edited |
| Published | Expired | System, after 60 days |
| Expired | Pending review | Owner, on renew |
| Published or Paused | Closed (sold or rented) | Owner |
| Any live state | Suspended | Admin, with a reason |
| Suspended | Published or Rejected | Admin |

**Core fields.** Each listing stores: owner, transaction type (buy or rent), property type, city, locality, optional project or society name, price, price period for rent, deposit and maintenance for rent, negotiable flag, area value with area type and unit, bedrooms, bathrooms, balconies, floor and total floors, furnishing, availability or possession date, property age, facing, amenities, title, description, photos in order, status, and timestamps.

**Data rules**

- Store area type (carpet, built-up, super built-up, plot) and unit (sq ft, sq m, sq yd) with every area. Never compare across types.
- Store price as a whole number in rupees; format with Indian digit grouping (12,50,000) only on display.
- An empty field means "not provided". Zero and false are values the owner entered.
- Public maps show a locality-level pin, not the exact address, unless the owner opts in.

## 6. Design and UX rules

The site should feel like a tool made by people who use property sites, not like a template. These rules are binding for every phase and are repeated in the master prompt.

### 6.1 Principles

- **Search first.** The home page is a search box and a few real, recent listings. No slogan banner, no stock-photo hero.
- **Dense and calm.** Property portals are scanned, not read. Use tight, consistent spacing and show the facts a buyer compares: price, area, BHK, locality, date.
- **Plain words.** Write copy the way a local agent would speak. "Post a property", not "Unlock your property's potential".
- **Real content only.** Seed data uses believable Indian prices, localities and areas. No lorem ipsum, no "John Doe", no placeholder photos in final screens.

### 6.2 Visual tokens

| Token | Rule |
| --- | --- |
| Colour | One brand colour (a deep, slightly muted teal or green) and one warm accent, warm neutral tones, one red for errors, one amber for warnings. No gradients, no purple-to-blue anything |
| Type | A display serif for headings and prices paired with a humanist sans for text (Instrument Serif + Figtree), with Noto Sans and Noto Sans Devanagari in the fallback stack. Base 16 px |
| Shape | Corner radius 8 px on inputs and buttons, 14 px on cards, 22 px on large panels. Pills only for avatars and the favourite button |
| Depth | 1 px borders for most surfaces; subtle warm card shadows are allowed, and one lifted shadow for menus, dialogs and the hero search |
| Spacing | An 8 px scale; page content max width 1200 px, left-aligned text |
| Icons | One outline icon set, 20 px, used only where a word would be slower. No emoji as icons |
| Motion | Under 150 ms, for focus, menus and dialogs only. No scroll animations, no parallax |
| Images | Real listing photos with a fixed 4:3 crop; neutral grey block while loading |

### 6.3 Things to avoid

- Glassmorphism, blurred blobs, glowing buttons, gradient text, floating 3D shapes.
- Three-up "feature cards" with an icon, a bold heading and a line of fluff.
- Centre-aligned paragraphs, oversized rounded cards, and a testimonial carousel on launch day.
- Copy that says "seamless", "unlock", "elevate", "revolutionise" or "your dream home".
- Fake urgency ("3 people viewing now"), fake reviews, invented statistics.

### 6.4 Behaviour

- Keep form progress after an error; show the error next to the field in plain words.
- Every list and page has a loading, empty and error state.
- Keyboard-reachable, visible focus ring, text contrast of at least 4.5:1, labels on every field.
- Pages must work on a 360 px phone on a slow connection; photos lazy-load below the fold.
- Label each listing clearly as Owner, Agent, or (later) Builder; label anything paid as Sponsored.

## 7. Data, security and quality targets

### 7.1 Core tables

| Table | Holds | Introduced in phase |
| --- | --- | --- |
| User, Session | Identity, contact channels, role, status | 1 |
| City, Locality, Amenity, PropertyType | Controlled lists used by forms and filters | 0–2 |
| Listing, ListingPhoto | The property and its ordered photos | 2 |
| ListingStatusHistory, AuditEvent | Who changed what, and when | 3 |
| Report | User complaints about a listing | 3 |
| Enquiry, LeadNote | Seeker request and provider follow-up | 5 |
| Favourite, SavedSearch, VisitRequest | Engagement data | 6 |
| Plan, Payment, Entitlement, Invoice | Commercial data | 7 |
| Organisation, Project, UnitType | Builder data | 7 |

Keep personal data (phone, email, messages) in separate tables with tighter access than listing data. Never store card details; the gateway holds them.

### 7.2 Security and privacy baseline

- HTTPS everywhere; passwords hashed with Argon2 or bcrypt; secrets in environment variables or a secret manager, never in the repository.
- Check ownership on every read and write: changing an ID in a request must never expose another user's listing or lead.
- Validate all input on the server; escape output; accept only image files, check type by content, and re-encode every upload.
- Rate-limit login, OTP, enquiry and report endpoints.
- Ask consent before sharing a seeker's phone with a provider, and record it.
- Publish a privacy notice and terms, and a grievance contact. Have an Indian lawyer review them, along with the DPDP Act duties, RERA wording and advertising rules, before launch. This SRS is not legal advice.
- Never call a property "verified" or "legally clear". A badge may only state a check that was actually done, such as "Owner phone verified".

### 7.3 Quality targets

| Area | Target at launch |
| --- | --- |
| Search response | 95% of searches under 2.5 seconds on realistic data |
| Page speed | Largest content paint under 2.5 seconds on a mid-range phone over 4G |
| Availability | 99.5% monthly |
| Accessibility | WCAG 2.2 AA on search, property page, sign-up and listing form |
| Browsers | Last two versions of Chrome, Safari, Edge, Firefox; Android 10+ and iOS 15+ browsers |
| Backups | Daily database backup; one restore test before launch |
| Tests | Automated tests for auth, ownership checks, listing transitions, and enquiry routing |

## 8. Open decisions and definition of done

Each open item has a default so the build is never blocked. Change any of them before the phase that depends on it.

| Decision | Recommended default | Needed by phase |
| --- | --- | --- |
| Product name, domain, logo | Pick a working name now; keep the name in one config file so it can change | 0 |
| Launch city | One city where you can personally source 150 or more listings | 0 |
| Residential only at launch? | Yes; commercial arrives in Phase 6 | 2 |
| Can guests send an enquiry? | No; require login (OTP) to cut spam | 5 |
| Phone number display | Hidden until login; each reveal is logged | 5 |
| Verification badges | Only "Phone verified" at launch | 3 |
| Listing validity | 60 days, one-click renew | 2 |
| Moderation | Every new listing reviewed by a person within 24 hours | 3 |
| Pricing | Free at launch; paid products after listing supply exists | 7 |
| OTP/SMS provider | Any DLT-registered Indian provider; email OTP in development | 1 |
| Payment gateway | Razorpay or Cashfree | 7 |
| Hosting | Vercel plus managed Postgres, or one VPS | 0 |

### Definition of done (every phase)

- Requirements for the phase work as written, in a browser and on a 360 px phone.
- Server-side permission checks exist and have a test.
- Loading, empty, error and success states are built.
- No console errors; lint and automated tests pass.
- The code is committed with clear messages, and the phase report is written.
- You have read the phase report and can explain how the main flow works.
