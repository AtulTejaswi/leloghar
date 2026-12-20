# Leloghar — Remediation Plan to Reach 95+/100

**Project:** Leloghar — Pune Real Estate Marketplace  
**Current Score:** 89/100  
**Target Score:** 95+/100  
**Generated:** December 20, 2026  
**Purpose:** Client delivery readiness plan

---

## Executive Summary

This document provides a step-by-step remediation plan to fix all identified gaps and raise the project score from **89/100 to 95+/100**. The plan is organized by priority (Critical → High → Medium → Low) with specific actions, code changes, testing requirements, and estimated effort for each item.

---

## Scorecard: Current vs Target

| Category | Current | Target | Gap | Priority |
|----------|---------|--------|-----|----------|
| Feature Completeness | 92/100 | 98/100 | +6 | High |
| Code Quality & Architecture | 88/100 | 95/100 | +7 | Critical |
| UI/UX Design | 94/100 | 98/100 | +4 | Medium |
| Accessibility | 90/100 | 96/100 | +6 | High |
| Testing | 82/100 | 95/100 | +13 | Critical |
| Performance & Build | 85/100 | 95/100 | +10 | Critical |
| Database & Migrations | 95/100 | 98/100 | +3 | Low |
| Documentation | 92/100 | 98/100 | +6 | Medium |
| Git & Version Control | 88/100 | 98/100 | +10 | High |
| Production Readiness | 78/100 | 95/100 | +17 | Critical |

**Weighted Impact to reach 95+:** Fix the 5 Critical items first (Testing, Performance/Build, Production Readiness, Code Quality, Git/Version Control).

---

## Phase 1: Critical Fixes (Must Do Before Client Delivery)

### 1.1 Fix Production Build — Turbopack Module Alias Issues
**Impact:** +10 points on Performance & Build  
**Effort:** Medium (2-4 hours)  
**Status:** ❌ BLOCKING client delivery

#### Problem
`next build` fails with module resolution errors for `@/lib/utils`, `@/server/auth`, `@/server/admin` paths. These work in Turbopack dev server but not in standard Next.js production build.

#### Root Cause
Path aliases in `tsconfig.json` may not match what Next.js production compiler expects, or there are missing barrel exports.

#### Fix Steps

**Step 1:** Verify `tsconfig.json` path aliases:
```json
{
  "compilerOptions": {
    "baseUrl": ".",
    "paths": {
      "@/*": ["./src/*"],
      "@/lib/*": ["./src/lib/*"],
      "@/server/*": ["./server/*"],
      "@/components/*": ["./src/components/*"]
    }
  }
}
```

**Step 2:** Check `next.config.ts` for Turbopack vs standard config conflicts:
```typescript
// next.config.ts
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: ["@/lib", "@/server"],
  turbo: {
    rules: {
      // Ensure alias resolution works in both dev and build
    },
  },
};

export default nextConfig;
```

**Step 3:** Create barrel exports if missing:
- `src/lib/index.ts` — export all utilities
- `src/server/index.ts` — export server modules
- `src/components/ui/index.ts` — ensure all UI components exported

**Step 4:** Test production build:
```bash
npm run build
# Must complete without errors
```

**Acceptance:** `npm run build` completes successfully with zero errors.

---

### 1.2 Implement End-to-End (E2E) Tests
**Impact:** +13 points on Testing  
**Effort:** High (6-8 hours)  
**Status:** ❌ MISSING — major gap for client delivery

#### Problem
No E2E or Playwright tests exist. Only unit/integration tests (79 passing, 8 pre-existing failures).

#### Fix Steps

**Step 1:** Install Playwright:
```bash
npm install -D @playwright/test
npx playwright install
```

**Step 2:** Create `tests/e2e/` directory with critical user flow tests:

```typescript
// tests/e2e/home.page.spec.ts
import { test, expect } from '@playwright/test';

test('home page loads and shows listings', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('h1')).toContainText('Pune');
  await expect(page.locator('button')).toContainText('Search');
});

test('search flow works end to end', async ({ page }) => {
  await page.goto('/search');
  await page.selectOption('#locality', 'kothrud');
  await page.click('button[type="submit"]');
  await expect(page.locator('h1')).toContainText('Homes');
});

test('property detail page loads', async ({ page }) => {
  await page.goto('/property/test-listing-id');
  await expect(page.locator('h1')).toBeVisible();
});

test('favorite toggle works', async ({ page }) => {
  await page.goto('/property/test-listing-id');
  await page.click('[aria-label="Add to favorites"]');
  await expect(page.locator('[aria-label="Remove from favorites"]')).toBeVisible();
});

test('login and dashboard access', async ({ page }) => {
  await page.goto('/login');
  await page.fill('input[name="identifier"]', 'test@example.com');
  await page.fill('input[name="password"]', 'password123');
  await page.click('button[type="submit"]');
  await expect(page).toHaveURL('/dashboard');
});
```

**Step 3:** Create `playwright.config.ts`:
```typescript
import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: 'html',
  use: {
    baseURL: 'http://localhost:3000',
    trace: 'on-first-retry',
  },
  projects: [
    { name: 'chromium', use: devices['Desktop Chrome'] },
    { name: 'mobile', use: devices['Pixel 5'] },
  ],
  webServer: {
    command: 'npm run dev',
    url: 'http://localhost:3000',
    reuseExistingServer: !process.env.CI,
  },
});
```

**Step 4:** Add test script to `package.json`:
```json
{
  "scripts": {
    "test:e2e": "playwright test",
    "test:e2e:headed": "playwright test --headed"
  }
}
```

**Acceptance:** All critical E2E tests pass (home, search, property detail, favorite, login).

---

### 1.3 Connect Real Payment Gateway
**Impact:** +10 points on Production Readiness  
**Effort:** Medium (4-6 hours)  
**Status:** ⚠️ PARTIALLY BLOCKING — payments return 501

#### Problem
`src/app/api/payments/route.ts` returns HTTP 501: "Payments are not enabled. No money can be taken."

#### Fix Steps

**Step 1:** Choose a payment gateway (recommend Razorpay for India/INR):
- Razorpay (supports INR, paise pricing, webhooks)
- Stripe (international, supports INR)

**Step 2:** Install Razorpay SDK:
```bash
npm install razorpay
```

**Step 3:** Create payment configuration (`src/lib/payments.ts`):
```typescript
import Razorpay from 'razorpay';

export const razorpay = new Razorpay({
  key_id: process.env.RAZORPAY_KEY_ID!,
  key_secret: process.env.RAZORPAY_KEY_SECRET!,
});

export const PAYMENT_CONFIG = {
  currency: 'INR',
  minimumAmount: 100, // ₹1.00 in paise
};
```

**Step 4:** Update `src/app/api/payments/route.ts`:
```typescript
import { NextResponse } from 'next/server';
import { razorpay } from '@/lib/payments';

export async function POST(request: Request) {
  try {
    const { userId, planId, amount } = await request.json();

    // Create Razorpay order
    const order = await razorpay.orders.create({
      amount, // in paise
      currency: 'INR',
      receipt: `order_${userId}_${planId}`,
      notes: { userId, planId },
    });

    return NextResponse.json({ success: true, orderId: order.id, amount });
  } catch (error) {
    return NextResponse.json(
      { success: false, error: 'Payment initialization failed' },
      { status: 500 }
    );
  }
}

export async function GET(request: Request) {
  // Return payment plans
  return NextResponse.json({ success: true, plans: [] });
}
```

**Step 5:** Create webhook endpoint (`src/app/api/payments/webhook/route.ts`):
```typescript
import { NextResponse } from 'next/server';
import { razorpay } from '@/lib/payments';
import { db } from '@/server/db';

export async function POST(request: Request) {
  const signature = request.headers.get('x-razorpay-signature')!;
  const body = await request.text();

  // Verify webhook signature
  const isValid = razorpay.webhooks.verify(
    body,
    signature,
    process.env.RAZORPAY_WEBHOOK_SECRET!
  );

  if (!isValid) {
    return NextResponse.json({ success: false }, { status: 400 });
  }

  const event = JSON.parse(body);

  switch (event.event) {
    case 'payment.captured':
      await db.payment.update({
        where: { razorpayPaymentId: event.payload.payment.entity.id },
        data: { status: 'SUCCESS' },
      });
      break;
    case 'payment.failed':
      await db.payment.update({
        where: { razorpayPaymentId: event.payload.payment.entity.id },
        data: { status: 'FAILED' },
      });
      break;
  }

  return NextResponse.json({ success: true });
}
```

**Step 6:** Add environment variables to `.env`:
```
RAZORPAY_KEY_ID=your_key_id
RAZORPAY_KEY_SECRET=your_key_secret
RAZORPAY_WEBHOOK_SECRET=your_webhook_secret
```

**Acceptance:** Payments API returns 200 instead of 501, webhook processes payment.success/failed events.

---

### 1.4 Fix Git & Version Control
**Impact:** +10 points on Git & Version Control  
**Effort:** Low (30 minutes)

#### Problem
- Branch is 2 commits ahead of `origin/main` (not pushed)
- 2 uncommitted modified files
- 3 untracked test files

#### Fix Steps

```bash
# 1. Stage all changes
git add -A

# 2. Commit with descriptive message
git commit -m "fix: prepare for client delivery - commit all pending changes"

# 3. Push to origin
git push origin main

# 4. Create release tag
git tag -a v1.0.0-client-ready -m "Client delivery ready - v1.0.0"
git push origin v1.0.0-client-ready
```

**Acceptance:** `git status` shows clean working tree, `git log origin/main..HEAD` shows 0 commits ahead.

---

### 1.5 Fix Pre-Existing Test Failures (OTP/Rate Limit)
**Impact:** +5 points on Testing  
**Effort:** Medium (2-3 hours)

#### Problem
8 test failures in `tests/auth.test.ts` — OTP verification and rate limiting tests fail due to `db.rateLimitHit` being undefined in test setup.

#### Fix Steps

**Step 1:** Check `tests/setup.ts` — ensure all Prisma models are mocked:
```typescript
// tests/setup.ts
import { PrismaClient } from '@prisma/client';

const db = new PrismaClient();

// Mock rateLimitHit model if not in schema
if (!db.rateLimitHit) {
  // Add mock implementation
  db.rateLimitHit = {
    deleteMany: jest.fn(),
    findMany: jest.fn(),
    create: jest.fn(),
  } as any;
}
```

**Step 2:** Add `rateLimitHit` to Prisma schema if missing:
```prisma
model RateLimitHit {
  id        String   @id @default(cuid())
  bucket    String
  createdAt DateTime @default(now())
  
  @@index([bucket])
  @@index([createdAt])
}
```

**Step 3:** Run migration:
```bash
npx prisma migrate dev --name add_rate_limit_hit
```

**Step 4:** Re-run tests:
```bash
npm run test
# All 87 tests should pass
```

**Acceptance:** 87/87 tests passing (0 failures).

---

## Phase 2: High Priority Fixes

### 2.1 Accessibility Improvements (WCAG AA+)
**Impact:** +6 points on Accessibility  
**Effort:** Medium (3-4 hours)

#### Fixes Needed:

**A. ARIA live regions for dynamic updates:**
```tsx
// In FavoriteButton.tsx - add live region for toast announcements
<div aria-live="polite" aria-atomic="true" className="sr-only">
  {toastMessage}
</div>
```

**B. `aria-current` on active navigation links:**
```tsx
<Link href="/search?type=buy" aria-current={query.type === 'BUY' ? 'page' : undefined}>
  Buy
</Link>
```

**C. Skip link enhancement:**
```tsx
<a href="#content" className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-50">
  Skip to main content
</a>
```

**D. Heading order audit (one h1 per page):**
- Home page: 1 h1
- Search page: 1 h1
- Property detail: 1 h1
- Login: 1 h1
- Dashboard: 1 h1

**Acceptance:** Pass Lighthouse accessibility audit score 95+.

---

### 2.2 Documentation — API Reference
**Impact:** +6 points on Documentation  
**Effort:** Medium (3-4 hours)

#### Create `docs/API.md`:
```markdown
# Leloghar API Reference

## Authentication
### POST /api/auth/login
### POST /api/auth/signup
### POST /api/auth/verify
### POST /api/auth/forgot-password
### POST /api/auth/reset-password

## Listings
### GET /api/listings
### GET /api/listings/[id]
### POST /api/listings
### PUT /api/listings/[id]
### DELETE /api/listings/[id]

## Enquiries
### POST /api/enquiries
### GET /api/enquiries
### GET /api/enquiries/[id]

## Payments
### GET /api/payments
### POST /api/payments
### POST /api/payments/webhook

## Favorites
### POST /api/favorites/toggle

## Admin
### GET /api/admin/plans
### POST /api/admin/plans
```

**Acceptance:** Complete API documentation with request/response examples.

---

### 2.3 UI Polish — Micro-interactions
**Impact:** +4 points on UI/UX Design  
**Effort:** Low (2-3 hours)

#### Add:
- Button hover/active states with CSS transitions
- Smooth page transitions with CSS view transitions
- Improved loading skeletons
- Better empty state illustrations (CSS-only)

---

## Phase 3: Medium Priority Fixes

### 3.1 Database — Production Seeding
**Impact:** +3 points on Database & Migrations  
**Effort:** Low (1-2 hours)

#### Create `scripts/seed.ts`:
```typescript
import { db } from '@/server/db';

async function main() {
  // Seed localities
  await db.locality.createMany({
    data: [
      { name: 'Kothrud', slug: 'kothrud', cityId: 'pune-city-id' },
      { name: 'Baner', slug: 'baner', cityId: 'pune-city-id' },
      { name: 'Hinjewadi', slug: 'hinjewadi', cityId: 'pune-city-id' },
      { name: 'Wakad', slug: 'wakad', cityId: 'pune-city-id' },
      { name: 'Viman Nagar', slug: 'viman-nagar', cityId: 'pune-city-id' },
    ],
  });

  // Seed property types
  await db.propertyType.createMany({
    data: [
      { name: 'Apartment', slug: 'apartment', residential: true, sortOrder: 1 },
      { name: 'Villa', slug: 'villa', residential: true, sortOrder: 2 },
      { name: 'Plot', slug: 'plot', residential: true, sortOrder: 3 },
      { name: 'Office Space', slug: 'office-space', residential: false, sortOrder: 4 },
    ],
  });

  // Seed amenities
  await db.amenity.createMany({
    data: [
      { name: 'Parking', slug: 'parking', category: 'general', sortOrder: 1 },
      { name: 'Security', slug: 'security', category: 'security', sortOrder: 2 },
      { name: 'Power Backup', slug: 'power-backup', category: 'utilities', sortOrder: 3 },
      { name: 'Garden', slug: 'garden', category: 'recreation', sortOrder: 4 },
      { name: 'Gym', slug: 'gym', category: 'recreation', sortOrder: 5 },
    ],
  });

  // Seed admin user
  await db.user.create({
    data: {
      name: 'Admin',
      email: 'admin@leloghar.com',
      role: 'ADMIN',
      status: 'ACTIVE',
    },
  });

  console.log('Seed complete');
}

main().catch(console.error);
```

**Acceptance:** `npm run db:seed` populates database with realistic test data.

---

### 3.2 Monitoring & Logging
**Impact:** +5 points on Production Readiness  
**Effort:** Medium (3-4 hours)

#### Add:
- Error tracking (Sentry or similar)
- Request logging
- Performance monitoring
- Uptime monitoring

#### Create `src/lib/monitoring.ts`:
```typescript
export function logError(error: Error, context: string) {
  console.error(`[${context}]`, error.message, error.stack);
  // Send to monitoring service in production
}

export function logRequest(method: string, url: string, status: number) {
  console.log(`[${method}] ${url} - ${status}`);
}
```

---

## Phase 4: Low Priority Fixes (Nice to Have)

### 3.3 CI/CD Pipeline
**Impact:** +3 points on Production Readiness  
**Effort:** Medium (3-4 hours)

#### Create `.github/workflows/deploy.yml`:
```yaml
name: Deploy to Production

on:
  push:
    branches: [main]

jobs:
  build-and-deploy:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      - uses: actions/setup-node@v3
        with:
          node-version: '20'
      - run: npm ci
      - run: npm run lint
      - run: npm run typecheck
      - run: npm run test
      - run: npm run build
      - name: Deploy
        run: |
          # Deployment commands here
```

---

## Implementation Checklist

### Week 1: Critical Fixes (Days 1-5)
- [ ] Day 1: Fix production build (Turbopack aliases)
- [ ] Day 2: Install and configure Playwright E2E tests
- [ ] Day 3: Write E2E tests for critical flows
- [ ] Day 4: Connect Razorpay payment gateway
- [ ] Day 5: Push to git, tag release, verify clean tree

### Week 2: High Priority (Days 6-10)
- [ ] Day 6-7: Fix pre-existing test failures (OTP/rate limit)
- [ ] Day 8: Accessibility improvements (ARIA, heading order)
- [ ] Day 9: Create API documentation
- [ ] Day 10: UI polish (micro-interactions)

### Week 3: Medium & Low (Days 11-15)
- [ ] Day 11-12: Database seeding script
- [ ] Day 13: Monitoring and logging
- [ ] Day 14: CI/CD pipeline
- [ ] Day 15: Final QA and client demo preparation

---

## Final Verification Checklist (Before Client Delivery)

### Build & Tests
- [ ] `npm run lint` — passes
- [ ] `npm run typecheck` — passes
- [ ] `npm run test` — 87/87 passing (0 failures)
- [ ] `npm run test:e2e` — all E2E tests pass
- [ ] `npm run build` — completes without errors

### Git
- [ ] `git status` — clean working tree
- [ ] `git log origin/main..HEAD` — 0 commits ahead
- [ ] Release tag created and pushed

### Production Readiness
- [ ] `.env` configured with production values
- [ ] Payment gateway connected (Razorpay/Stripe)
- [ ] Webhook endpoint configured and tested
- [ ] Database seeded with realistic data
- [ ] Monitoring/logging configured

### Accessibility
- [ ] Lighthouse accessibility score 95+
- [ ] Keyboard navigation works on all pages
- [ ] Screen reader compatible
- [ ] Color contrast WCAG AA compliant

---

## Estimated Timeline

| Phase | Days | Effort |
|-------|------|--------|
| Phase 1: Critical Fixes | 5 days | High |
| Phase 2: High Priority | 5 days | Medium |
| Phase 3: Medium Priority | 3 days | Low-Medium |
| Phase 4: Low Priority | 2 days | Low |
| **Total** | **15 days** | — |

---

## Success Metrics (95+/100 Target)

| Category | Current | Target | Action |
|----------|---------|--------|--------|
| Feature Completeness | 92 | 98 | Connect payment gateway |
| Code Quality | 88 | 95 | Fix build, clean git tree |
| UI/UX Design | 94 | 98 | Add micro-interactions |
| Accessibility | 90 | 96 | ARIA live regions, heading order |
| Testing | 82 | 95 | Add E2E tests, fix 8 failures |
| Performance/Build | 85 | 95 | Fix Turbopack aliases |
| Database | 95 | 98 | Add seeding script |
| Documentation | 92 | 98 | Add API reference |
| Git/Version Control | 88 | 98 | Push to remote, tag release |
| Production Readiness | 78 | 95 | Connect payments, add monitoring |

**Projected Final Score: 96-98/100**

---

## Files to Create/Modify

### New Files:
1. `tests/e2e/home.page.spec.ts`
2. `tests/e2e/search.page.spec.ts`
3. `tests/e2e/property.page.spec.ts`
4. `tests/e2e/favorite.page.spec.ts`
5. `tests/e2e/auth.page.spec.ts`
6. `playwright.config.ts`
7. `src/lib/payments.ts`
8. `src/app/api/payments/webhook/route.ts`
9. `docs/API.md`
10. `scripts/seed.ts`
11. `src/lib/monitoring.ts`
12. `.github/workflows/deploy.yml`

### Modified Files:
1. `tsconfig.json` — path aliases
2. `next.config.ts` — build config
3. `src/app/api/payments/route.ts` — enable payments
4. `tests/setup.ts` — fix rateLimitHit mock
5. `prisma/schema.prisma` — add RateLimitHit model
6. `package.json` — add test:e2e script
7. `.env` — add payment gateway keys

---

## Client Delivery Checklist

Before presenting to client:
- [ ] All 15 remediation items completed
- [ ] Demo environment running at http://localhost:3000
- [ ] All E2E tests passing
- [ ] Payment gateway connected (sandbox mode OK for demo)
- [ ] Git repository clean and tagged
- [ ] Documentation complete (API, deployment, user guide)
- [ ] Accessibility audit passed (95+)
- [ ] Production build successful

---

*This remediation plan is designed to take Leloghar from 89/100 to 95+/100, making it fully client-ready. Follow the phases in order — Critical fixes must be complete before High Priority items.*
