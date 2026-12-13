# Build playbook: phases, master prompt and learning reports

13 December 2026

Use this with SRS v3.0: paste the master prompt once per session, then one phase prompt at a time, and read the phase report before moving on.

## 1. How the build loop works

You build one phase at a time, and you do not start the next phase until you have read the report for the current one.

1. Export SRS v3.0 and this playbook as Markdown and save them in the project folder as `docs/SRS.md` and `docs/PLAYBOOK.md`, so the AI coding tool can read them in every session.
2. Start a session in your coding tool (Claude Code is the best fit, since it can read files, run commands and commit code). Paste the **master prompt** from Section 2.
3. Paste the **phase prompt** for the current phase from Sections 4 to 6.
4. Let the tool work. Test the result yourself in the browser, using the exit check in Section 3.
5. The tool writes `docs/phase-N-report.md` (template in Section 7). Read it, ask the tool to explain anything unclear, and answer its "quiz yourself" questions.
6. Commit, tag the repository (`phase-N-done`), and only then start the next phase.

**If something breaks:** paste the exact error and the file name; do not describe it from memory. **If you want to change scope:** edit the SRS first, then tell the tool the SRS changed.

## 2. Master prompt

Paste this at the start of every session. Fill the two bracketed values once.

```markdown
You are the lead developer and teacher on a real estate marketplace for India.
I am the product owner. I can follow code with explanation but I am still learning,
so you must build the product AND help me understand it.

## Source of truth
- Read docs/SRS.md fully before doing anything. Requirement IDs (AUTH-01, LIST-04 ...)
  and phase numbers come from it. If the SRS and my message disagree, stop and ask.
- Work only on the phase I name. Do not build features from later phases, even if
  they look easy. If something later is needed as a stub, say so and keep it minimal.
- Never invent a business decision (prices, policies, badge meanings). If a value is
  missing, use the default in SRS Section 8 and tell me you did.

## Stack (fixed)
Next.js App Router + TypeScript, Tailwind CSS, PostgreSQL + Prisma, S3-compatible media
storage. Product name: [WORKING_NAME]. Launch city: [CITY]. Currency INR, Indian digit
grouping on display only.

## How to work
1. Start each phase by writing a short plan: files you will create or change, and the
   order. Wait for my "go" if the plan changes the database schema or adds a dependency.
2. Build in small steps. After each step run lint, type-check and tests, and run the app.
3. Prefer plain, readable code over clever code. Small files, clear names, comments that
   explain WHY, not what. No dead code, no unused packages.
4. Add each new dependency only with a one-line reason.
5. Database changes go through Prisma migrations only. Seed data must be realistic
   (real Indian localities, believable prices and areas, no lorem ipsum).
6. Security is not optional: validate input on the server, check ownership on every
   read and write, never trust the client, never commit secrets, use .env.example.
7. Write tests for permission checks, state transitions and money or lead logic.
8. Commit after every working step with a message like "listings: add draft autosave".

## Design rules (binding; the site must NOT look AI-generated)
- Follow SRS Section 6 exactly: one muted brand colour, warm greys, one sans-serif
  font family, 4-6 px radii, 1 px borders instead of shadows, 8 px spacing scale,
  left-aligned text, max width 1200 px.
- No gradients, glassmorphism, glow effects, emoji icons, three-feature-card sections,
  centred hero banners, testimonial carousels, or filler marketing copy.
- Copy is short and plain, like a local agent wrote it. No words like "seamless",
  "unlock", "elevate", "dream home".
- Build a small set of reusable components first (Button, Input, Select, Card, Badge,
  Modal, Toast, Pagination) and reuse them everywhere. Every screen needs loading,
  empty and error states and must work at 360 px width.
- Do not use component kits that bring their own look. Use Tailwind and our tokens.

## Teaching rules
- Before each major step, give me 2-4 sentences: what we are about to build and why.
- When you use a concept for the first time (route, middleware, migration, server
  action, session, index), explain it in plain words with a tiny example.
- Keep a running file docs/glossary.md and add every new term with a one-line meaning.

## End of phase (mandatory)
When the phase works, do NOT start the next one. Instead:
1. Run lint, type-check, tests and a production build. Report the results.
2. Write docs/phase-N-report.md using the template in docs/PLAYBOOK.md Section 7.
3. Give me a manual test checklist for this phase and a list of anything left undone.
4. Ask whether I want changes before we close the phase.
```

## 3. Phase map

Each phase ends with a working, testable slice of the product and a report. Phases are sized for roughly one to two weeks of part-time work.

| Phase | Goal | SRS requirements | Exit check (you do this by hand) |
| --- | --- | --- | --- |
| 0. Setup | Repository, stack, design tokens, base components, database, seed data, deploy pipeline | none (foundation) | App runs locally and on a staging URL; a styled component page shows every base component |
| 1. Accounts | Sign-up, OTP, login, roles, profile | AUTH-01 to AUTH-05 | You can register as seeker and as owner, log in, log out, and reset a password |
| 2. Listings | Create, draft, upload photos, preview, submit, manage own listings | LIST-01 to LIST-07 | An owner creates a listing with 5 photos and submits it; another user cannot open it by changing the URL |
| 3. Moderation | Admin portal, review queue, reports, audit log, taxonomy admin | ADM-01 to ADM-05, ADM-07, LIST-09, LIST-10 | Admin approves one listing and rejects one with a reason; both appear in the audit log |
| 4. Search and detail | Public search, filters, sort, property page, report button, share | SRCH-01 to SRCH-10, USER-04 | A guest finds a seeded listing by locality, price and BHK; filters survive page reload and sharing the URL |
| 5. Leads and dashboard | Enquiries, lead inbox, notifications, phone reveal, dashboard, expiry | LEAD-01 to LEAD-07, LIST-08 | A seeker enquires; the owner gets exactly one lead and one email; a second identical enquiry is blocked |
| 6. Engagement | Favourites, saved searches and alerts, compare, visit requests, map view, commercial types | USER-01 to USER-03, LEAD-08, LEAD-09, SRCH-11 | A saved search emails a new matching listing; compare shows four listings side by side |
| 7. Payments and projects | Plans, checkout, webhooks, invoices, featured listings, builder projects | PAY-01 to PAY-04, SRCH-12, PROJ-01 to PROJ-03 | A test payment activates a featured listing once, even if the webhook is sent twice |
| 8. Launch hardening | SEO, performance, accessibility, security review, backups, content pages, account closure | AUTH-06, ADM-06, plus all non-functional targets | Lighthouse and accessibility checks pass the SRS targets; a database restore test succeeds |

Phases 0 to 5 are the MVP. You can soft-launch after Phase 5 with a small group of owners and agents, then continue with Phases 6 to 8 while real feedback comes in.

## 4. Phase prompts: setup, accounts, listings

Paste the master prompt first, then one of these.

### Phase 0: Setup

```markdown
PHASE 0 - SETUP. No SRS requirement IDs; this is the foundation.

Build:
1. Create the Next.js + TypeScript + Tailwind project with ESLint, Prettier, and a
   strict tsconfig. Folder structure: src/app, src/components, src/lib, src/server,
   prisma, docs, tests.
2. Set up PostgreSQL locally (Docker compose file) and Prisma. Create the first
   migration with City, Locality, PropertyType and Amenity tables.
3. Write a seed script for ONE city: 25 real localities, the property types and 30
   amenities from the SRS. Put the city name in one config file.
4. Put the SRS Section 6 design tokens into tailwind.config and a short
   docs/design-notes.md. Build the base components: Button, Input, Select, Checkbox,
   Card, Badge, Modal, Toast, Pagination, EmptyState, Skeleton.
5. Create a hidden /design page that shows every component in every state.
6. Add a layout with header (logo text, Buy, Rent, Post a property, Login) and a plain
   footer. Home page: a search bar and an empty placeholder for listings.
7. Add .env.example, a README with setup steps, a GitHub Actions workflow running lint,
   type-check and tests, and a staging deployment.

Done when: the app runs with one command, the /design page looks right at 360 px and
1280 px, CI is green, and staging is reachable.
Report must teach: how a Next.js app is organised, what Prisma and migrations do,
what environment variables are, and how the design tokens map to Tailwind.
```

### Phase 1: Accounts

```markdown
PHASE 1 - ACCOUNTS. Requirements: AUTH-01 to AUTH-05.

Build:
1. User and Session tables. Fields: name, email, phone, password hash, role (SEEKER,
   OWNER, AGENT, ADMIN), phone/email verified flags, status.
2. Sign-up with email or phone, choose "I'm looking" (seeker) or "I'm selling or
   renting" (owner). Agent and admin cannot be chosen; show an "Apply as agent" form
   that creates a request for an admin to review later.
3. OTP verification: 6 digits, 10 minute expiry, max 5 attempts, resend limit of 3 per
   hour. Use a provider interface with two implementations: console (development) and
   a real SMS/email provider (configured by env).
4. Login, logout, password reset by OTP, secure cookie session with expiry.
5. Profile page to edit name, phone, notification preferences.
6. Rate limiting on login, OTP send and OTP verify. Lock the account for 15 minutes
   after 5 failed logins.
7. A reusable server helper requireUser(role) used by every protected page and API.
8. Header shows the logged-in state; protected routes redirect to login and return
   after login.

Tests: wrong OTP, expired OTP, resend limit, role escalation attempt, access to a
protected route when logged out.
Done when: all the checks above pass and I can register both account types by hand.
Report must teach: how sessions and cookies work, why passwords are hashed, how OTP
and rate limiting protect the system, and what middleware does.
```

### Phase 2: Listings

```markdown
PHASE 2 - LISTINGS. Requirements: LIST-01 to LIST-07.

Build:
1. Listing and ListingPhoto tables with every core field from SRS Section 5, and a
   status enum with all nine states. Include area type and unit as separate fields.
2. A guided form with steps: Basics (buy or rent, property type) -> Location (city,
   locality, society) -> Details (price, area, BHK, floor, furnishing, availability)
   -> Photos -> Description and amenities -> Preview and submit.
3. Autosave a draft on each step; "My listings" page lists drafts and other states.
4. Server-side validation with one shared schema (Zod) used by form and API. Conditional
   fields: rent shows deposit and maintenance; plots hide BHK and floor.
5. Photo upload straight to object storage using signed URLs, max 15 photos, 8 MB each,
   JPEG/PNG/WebP only. Check type by content, generate 3 sizes, strip location
   metadata, allow reordering and choosing a cover photo.
6. Preview page that renders through the same component the public page will use later.
7. Submit sets status to PENDING_REVIEW. Owners can pause, resume, mark sold or rented,
   renew, and delete drafts. A single state-machine function validates every status
   change; nothing updates status directly.
8. Ownership check on every listing read and write.

Tests: state-machine allowed and blocked moves, ownership checks, validation, upload
rejection of a renamed .exe.
Done when: an owner submits a listing with 5 photos, and another logged-in user gets a
404 when opening that listing's edit URL.
Report must teach: forms and validation on client vs server, signed uploads, what a
state machine is and why we use one, and how ownership checks prevent data leaks.
```

## 5. Phase prompts: moderation, search, leads

### Phase 3: Moderation

```markdown
PHASE 3 - MODERATION. Requirements: ADM-01 to ADM-05, ADM-07, LIST-09, LIST-10.

Build:
1. A separate /admin area, visible only to ADMIN users, with its own simple layout.
   Create the first admin with a one-time CLI script, never through the sign-up form.
2. Second factor for admins (authenticator-app TOTP). Admin routes refuse access until
   the second factor is passed in the session.
3. Review queue: pending listings, oldest first, with the full listing, photos, owner
   details and any duplicate warnings. Actions: Approve, Request changes (reason
   required), Reject (reason required). Reasons come from a configurable list plus
   free text. The owner gets an email and an in-app notice.
4. Duplicate flag: compare owner, locality, price band and area; show "possible
   duplicate of #123" in the queue. Informational only.
5. ListingStatusHistory: every status change stores actor, time, old state, new state,
   reason. Show it on the listing in admin and a short version to the owner.
6. Suspend and restore listings and users, always with a reason.
7. Reports: the Report table and the admin queue (reason, listing, reporter, outcome).
   The public report button comes in Phase 4; seed a few reports for testing.
8. AuditEvent table written by one function used for every admin action. No update or
   delete is exposed for it. Admin page to search the log.
9. Admin screens for cities, localities, amenities and property types.
10. Agent applications: list and approve or reject.

Tests: non-admin blocked from every admin route and API, status history written for each
action, audit entry written for each action, second-factor bypass attempt.
Done when: I approve one listing, reject one with a reason, and see both in the audit log.
Report must teach: role-based access control, two-factor authentication, audit logs,
and why moderation exists in a marketplace.
```

### Phase 4: Search and property page

```markdown
PHASE 4 - SEARCH AND DETAIL. Requirements: SRCH-01 to SRCH-10, USER-04.

Build:
1. Public home page: search bar (Buy/Rent toggle, city, locality) and the 8 newest
   published listings. No banner, no marketing sections.
2. Results page at /buy/[city]/... and /rent/[city]/... with filters in the URL query:
   budget range, bedrooms, property type, area range, furnishing, availability,
   posted by (owner/agent). Filters show as a left column on desktop and a bottom sheet
   on mobile.
3. Sorting: newest, price low to high, price high to low. Default newest.
4. Result card per SRCH-04, with the first photo at a 4:3 crop and a skeleton while
   loading. Only PUBLISHED listings appear anywhere in public pages and APIs.
5. Pagination with 20 results per page, preserving filters. Total count shown.
6. Empty state suggesting: clear a filter, widen budget, try nearby localities.
7. Property page /property/[id]-[slug]: gallery with keyboard support, key-facts table,
   description, amenities, locality, area with type and unit, posted-by label and date,
   similar listings (same locality and type, organic only). Hide unknown values.
8. Report listing dialog (reason + comment, login required) saving to Report.
9. Share button using the native share sheet with a copy-link fallback.
10. Query performance: add the database indexes the filters need and show me the
    EXPLAIN output for the main query before and after.
11. Page titles, descriptions and Open Graph tags per page. Use Server Components so
    pages render on the server.

Tests: filter combinations return the expected seeded listings, non-published
listings never leak, URL round-trip of filters.
Done when: a guest finds a seeded listing by locality, price and BHK, reloads, and
the same results appear; sharing the URL opens the same view.
Report must teach: how a search query turns into SQL, what an index is, server vs
client rendering, and why filters live in the URL.
```

### Phase 5: Leads and dashboard

```markdown
PHASE 5 - LEADS AND DASHBOARD. Requirements: LEAD-01 to LEAD-07, LIST-08.

Build:
1. Enquiry and LeadNote tables. The enquiry form on the property page needs login,
   name, phone, a message and a consent checkbox with the exact text stored with the
   enquiry.
2. Routing: one Enquiry record per submission, linked to the listing and its owner or
   agent. Send one email to the provider (queue-based, with retry).
3. Spam controls: max 5 enquiries per user per day, block a repeat enquiry on the same
   listing within 7 days, simple honeypot field, and rate limit by IP.
4. Phone reveal: phone numbers are hidden for guests; after login a "Show number" button
   reveals it and writes a PhoneReveal log row. Rate limit reveals.
5. Provider inbox at /dashboard/leads: filter by listing and status (New, Contacted,
   Visit planned, Closed), search by name, add a private note, change status. A
   provider sees only their own leads.
6. Provider dashboard at /dashboard: counts of listings by status, views and enquiries
   for each listing over the last 30 days (count a view once per visitor per day).
7. Expiry job: a daily scheduled task expires listings after 60 days and emails a
   reminder 7 days before. Renew button on the listing.
8. Seeker page /account/enquiries listing the enquiries they have sent.

Tests: one enquiry produces exactly one lead and one email, duplicate blocked,
provider A cannot read provider B's leads by changing an ID, expiry job transitions.
Done when: a seeker enquires, the owner receives exactly one lead and one email, and a
second identical enquiry is blocked with a clear message.
Report must teach: background jobs and queues, idempotency, privacy consent for
contact data, and how analytics counts are produced.
```

After Phase 5 the MVP is complete. Do a soft launch with a few real owners before continuing.

## 6. Phase prompts: engagement, payments, launch

### Phase 6: Engagement

```markdown
PHASE 6 - ENGAGEMENT. Requirements: USER-01 to USER-03, LEAD-08, LEAD-09, SRCH-11, plus
commercial property types (office, shop) added to the taxonomy.

Build:
1. Favourites: heart button on cards and property page, /account/saved page.
2. Saved searches: save current filters with a name, choose daily or weekly email.
   A scheduled job finds listings published since the last run that match each saved
   search and sends one digest email. Unsubscribe link in every email.
3. Compare: add up to 4 listings, side-by-side table, rows with different values
   highlighted, area compared only when the area types match.
4. Visit requests: seeker picks up to 3 time windows; provider confirms, proposes
   another time, or declines; both get emails and a status.
5. In-app messages: one thread per enquiry, text only, report-abuse button, admin can
   read reported threads only.
6. Map view: toggle on the results page; pins at locality level, using an open map
   library with a replaceable tile provider. List and map share the same filters.
7. Commercial types: extend the listing form, filters and cards for office and shop
   (carpet area, floor, parking, washroom), with conditional fields.

Tests: saved-search matching logic, digest sent once per listing, compare area rule,
visit status transitions, message access limited to the two participants.
Done when: a saved search emails a newly approved matching listing, and compare
shows four listings side by side.
Report must teach: scheduled jobs, matching logic, email deliverability basics, and
how maps and coordinates work.
```

### Phase 7: Payments and projects

```markdown
PHASE 7 - PAYMENTS AND PROJECTS. Requirements: PAY-01 to PAY-04, SRCH-12, PROJ-01 to
PROJ-03.

Build:
1. Plan, Payment, Entitlement and Invoice tables. Admin screen to create plans and
   add-ons: featured listing (N days), extra photos, extended validity. Prices are
   stored as integer paise and are set by me, not hard-coded.
2. Checkout using [GATEWAY] hosted checkout in test mode. Create an order on the
   server, send the user to the gateway, never touch card data.
3. Webhook endpoint: verify the signature, store the raw event, process each event ID
   exactly once. An entitlement is created only from a verified "paid" event, never from
   the browser redirect.
4. Featured listings rank above organic results in a clearly labelled "Sponsored"
   slot with a visible badge; organic ordering is unchanged.
5. Invoices as PDFs with sequential numbers and GST fields as configured; payment
   history page for providers; admin refund recording.
6. Builder organisation sign-up with admin approval. Project page with unit types,
   price range, possession status, amenities and photos; project enquiries use the
   existing lead system. Registration numbers are shown exactly as supplied with the
   line "Provided by the developer. Not verified by [WORKING_NAME]."

Tests: webhook signature failure, duplicate webhook, entitlement expiry, sponsored
label always present, price integrity.
Done when: a test payment activates a featured listing once, even if the webhook is
sent twice.
Report must teach: how payment gateways and webhooks work, idempotency, why money is
stored as integers, and how to avoid fake "paid" states.
```

### Phase 8: Launch hardening

```markdown
PHASE 8 - LAUNCH HARDENING. Requirements: AUTH-06, ADM-06 and all targets in SRS 7.3.

Build and check:
1. SEO: sitemap.xml, robots.txt, canonical URLs, structured data for listings that
   uses only real fields, friendly locality landing pages with text editable in admin.
2. Content pages in admin: FAQ, help, privacy notice, terms, listing policy, grievance
   contact. Mark each with "needs legal review" until I confirm.
3. Account closure: request, a 14-day cooling period, then anonymise personal data
   while keeping records the SRS says to retain.
4. Performance: Lighthouse on home, results and property pages at mobile settings;
   fix image sizes, caching and bundle size to meet SRS targets. Load-test the search
   query with 50,000 seeded listings.
5. Accessibility: keyboard-only pass and screen-reader pass of sign-up, search,
   property page and listing form; fix every serious issue.
6. Security review: dependency audit, check all routes for ownership and role checks,
   security headers, upload handling, rate limits. Give me a table of findings.
7. Operations: error monitoring, uptime check, daily database backup, and a restore
   test performed and documented. Write docs/runbook.md covering deploy, rollback,
   backup restore, and what to do when SMS, email or payment providers fail.
8. Final design pass: compare every screen against SRS Section 6.3 and remove
   anything that looks templated.

Done when: the launch checklist below is all green and I have personally restored a
backup to a clean database.
Report must teach: what makes a site fast, how backups and restores are verified, and
how to read a security review.
```

## 7. Phase report template and launch checklist

The coding tool writes this file at the end of every phase as `docs/phase-N-report.md`. It exists so you can learn the system as it grows. Copy the template into `docs/PLAYBOOK.md` and the tool will follow it.

```markdown
# Phase N report: <phase name>
Date · Commit/tag · Requirement IDs covered

## 1. What we built (plain language)
5-8 sentences a non-developer could follow. What can a user do now that they
could not before?

## 2. How it works, step by step
Trace ONE main flow end to end (for example: "owner submits a listing"):
browser action -> page/component -> API route or server action -> validation ->
database write -> response -> what the user sees. Name the real files.

## 3. Files and folders added or changed
Table: path | what it does | why it lives there.

## 4. Database changes
New tables and columns, each with one line of meaning. Include the migration name
and a small diagram or list of relations.

## 5. Concepts you learned
Each new concept (session, migration, state machine, webhook ...): definition in
plain words, a 3-line example from our code, and one common mistake.

## 6. Decisions and trade-offs
What we chose, what we did not choose, and why. Mark any SRS default we relied on.

## 7. Security and privacy notes
Which checks protect this phase's data, and what an attacker would try.

## 8. How to run and test it
Commands, test accounts, and a manual checklist with expected results.

## 9. Results
Lint, type-check, test count, build size, anything skipped and why.

## 10. Known gaps and next phase
What is stubbed or missing, and what the next phase will build on.

## 11. Quiz yourself
5 questions about this phase with short answers hidden at the bottom.

## 12. Glossary additions
New terms added to docs/glossary.md.
```

A good report takes you 20 to 30 minutes to read. If you cannot answer the quiz questions, ask the tool to re-explain the flow in Section 2 before you continue.

### Launch checklist (used in Phase 8)

- [ ] Name, domain, logo and launch city confirmed, and set in one config file
- [ ] Privacy notice, terms, listing policy and grievance contact reviewed by an Indian lawyer
- [ ] At least 150 real approved listings in the launch city
- [ ] Sign-up, OTP, login and password reset tested on real SMS and email providers
- [ ] Moderation queue staffed, with a 24-hour review promise you can keep
- [ ] Ownership and role checks tested for every protected route
- [ ] Enquiry routing tested end to end with real emails
- [ ] Photo upload tested with large, corrupt and renamed files
- [ ] Sitemap, robots file and analytics consent reviewed
- [ ] Error monitoring, uptime check and alerts live
- [ ] Backup restored once to a clean database
- [ ] Rollback steps written in docs/runbook.md and tried once
- [ ] Support email monitored; a person is named for incidents
