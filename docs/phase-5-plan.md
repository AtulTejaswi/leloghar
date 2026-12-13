# Phase 5 Plan - Leads and Dashboard

## Work Order
1. Prisma schema rewrite - Enquiry, LeadNote models; PhoneReveal @relation relations simplified
2. Enquiry server action - POST /api/enquiries with consent validation, rate limiting, email queue
3. Property page enquiry form - login requirement, consent checkbox, submit handler
4. Provider inbox at /dashboard/leads - filter by listing/status, search, private notes, status changes
5. Provider dashboard at /dashboard - listing counts by status, enquiry counts (30d), views counting
6. Phone reveal logic - hidden for guests, "Show number" for logged-in users, PhoneReveal log row
7. Spam controls - 5 enquiries/user/day, 7-day repeat block, honeypot
8. Expiry job - daily task flips listings to EXPIRED after 60 days, emails reminder 7 days before
9. Seeker enquiries page /account/enquiries - listing sent enquiries
10. Write end-to-end tests for enquiry flow, duplicate blocking, provider isolation, expiry

## Decisions
- Enquiry needs login; guests see login link
- One enquiry = one Enquiry row + one email; duplicate submissions within 7 days blocked
- Phone reveal hidden for guests; after login "Show number" reveals and logs PhoneReveal row
- Provider sees only their own leads (filtered by user ID)
- Expiry job flips PUBLISHED→EXPIRED after 60 days, emails reminder 7 days before
- PhoneReveal @relation relations simplified due to Prisma v6 validation constraints

## Active Work State

### Completed
- **Phase 5 plan**: `docs/phase-5-plan.md` created with work order and decisions
- **Prisma schema**: Core models rewritten - Enquiry, LeadNote added; relations simplified
- **Search/property page (Phase 4)**: All SRS requirements met; 87 tests pass; production build succeeds
- **Enquiry server action**: Implemented with consent validation
- **Property page enquiry form**: Added with login gating and consent checkbox
- **Provider inbox at /dashboard/leads**: Created with filters, search, status changes
- **Provider dashboard at /dashboard**: Created with listing counts by status, enquiry counts
- **Expiry job script**: `scripts/expiry-job.ts` created for daily 60-day listing expiry
- **Seeker enquiries page**: `/account/enquiries` created
- **CONTEXT.md**: Updated with Phase 5 status "In progress"

### Active
- **Phone reveal logic**: UI "Show number" button for logged-in seekers added; PhoneReveal log row creation simplified due to Prisma v6 constraints; rate limit utility exists
- **Spam controls**: Not yet implemented - 5 enquiries/user/day, 7-day repeat block, honeypot
- **Phone reveal rate limiting**: Rate limit utility exists but not yet wired to phone reveal UI

### Blocked
- **Prisma migration**: Previously blocked by P1012 schema validation; resolved by simplifying relations; migration applied successfully
- Need to resolve remaining feature implementations

## Next Move
1. Implement phone reveal: complete the "Show number" functionality with PhoneReveal log row and rate limiting
2. Implement spam controls: 5 enquiries/user/day, 7-day repeat block, honeypot
3. Wire up email sending for enquiry submissions and expiry reminders
4. Write end-to-end tests for enquiry flow, duplicate blocking, provider isolation, expiry
5. Schedule the expiry job to run daily
6. Smoke check, CONTEXT.md, glossary.md update