<p align="center">
  <h1 align="center">🏠 Leloghar</h1>
  <p align="center">
    <b>Find your ghar in Pune</b> — a premium real estate marketplace for buying and renting homes.
  </p>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Next.js-16-black?style=for-the-badge&logo=nextdotjs" alt="Next.js 16" />
  <img src="https://img.shields.io/badge/TypeScript-5-blue?style=for-the-badge&logo=typescript" alt="TypeScript 5" />
  <img src="https://img.shields.io/badge/Tailwind-CSS v4-38bdf8?style=for-the-badge&logo=tailwind-css" alt="Tailwind CSS v4" />
  <img src="https://img.shields.io/badge/Prisma-PostgreSQL-2d3748?style=for-the-badge&logo=prisma" alt="Prisma + PostgreSQL" />
  <img src="https://img.shields.io/badge/Razorpay-Payments-000000?style=for-the-badge&logo=razorpay" alt="Razorpay Payments" />
  <img src="https://img.shields.io/badge/Tests-133%2F133-brightgreen?style=for-the-badge" alt="133/133 Tests Passing" />
  <img src="https://img.shields.io/badge/Accessibility-WCAG%20AA-4ade80?style=for-the-badge" alt="WCAG AA Accessible" />
  <img src="https://img.shields.io/badge/Version-v1.0.0-purple?style=for-the-badge" alt="Version v1.0.0" />
</p>

---

<p align="center">
  <img src="https://capsule-render.vercel.app/api?type=waving&color=0:8f5c54,100:0f5c54&height=120&section=header&text=Leloghar&fontSize=40&fontColor=ffffff" width="100%"/>
</p>

---

## 📖 About Leloghar

**Leloghar** is a complete real estate marketplace platform designed for the Pune, India property market. It connects home seekers with owners and agents, providing a trusted environment where every listing is personally verified before going live.

> **"Find your ghar in Pune"** — Real homes. Real reviews. Real trust.

### ✨ What makes Leloghar special

- 🔍 **Smart Search** — Filter by locality, budget, bedrooms, furnishing, and more with instant URL-synced results
- 📝 **Verified Listings** — Every property is checked by a person before it goes live
- 💬 **Enquiry System** — Secure buyer-seller communication with spam protection
- ❤️ **Favorites & Saved Searches** — Save properties and searches, get notified of new matches
- 💳 **Payments** — Razorpay checkout for featured listings, Sponsored placement, invoices and refunds
- 📱 **Mobile-First** — Beautiful, responsive design that works everywhere
- ♿ **Accessible** — WCAG AA compliant, keyboard navigable, screen-reader friendly

---

## 🚀 Quick Start

### Prerequisites

- Node.js 22+
- Docker Desktop
- npm or yarn

### Installation

```bash
# 1. Clone the repository
git clone https://github.com/leloghar/leloghar.git
cd leloghar

# 2. Install dependencies
npm install

# 3. Set up environment
cp .env.example .env
# Edit .env with your AUTH_SECRET and other keys

# 4. Start services
docker compose up -d
# Postgres: 127.0.0.1:5433 | Photo storage: 127.0.0.1:8333

# 5. Initialize database
npm run storage:setup
npx prisma migrate dev
npm run db:seed

# 6. Create admin account
npm run admin:create -- admin@example.com "Review Team"

# 7. Start development server
npm run dev
# 🌐 http://localhost:3000
```

---

## 🛠 Tech Stack

| Layer | Technology | Purpose |
|-------|-----------|---------|
| **Frontend** | Next.js 16 (App Router) | React framework |
| **Styling** | Tailwind CSS v4 | Utility-first CSS |
| **Language** | TypeScript 5 | Type safety |
| **Database** | PostgreSQL + Prisma | Relational data + ORM |
| **Payments** | Razorpay | INR payment processing |
| **Images** | SeaweedFS (S3-compatible) | Photo storage |
| **Auth** | OTP (console provider) | Email/mobile verification |
| **Testing** | Vitest + Playwright | Unit + E2E tests |
| **CI/CD** | GitHub Actions | Automated deployment |

---

## 🏗 Project Phases

Leloghar was built in structured phases. Each phase is tagged and documented.

| Phase | Feature | Tag | Status |
|-------|---------|-----|--------|
| **Phase 1** | Accounts & Auth | `phase-1-done` | ✅ Complete |
| **Phase 2** | Listings & Moderation | `phase-2-done` | ✅ Complete |
| **Phase 3** | Search & Property Pages | `phase-3-done` | ✅ Complete |
| **Phase 4** | Listing Cards & Search UI | `phase-4-done` | ✅ Complete |
| **Phase 5** | Leads & Dashboard | `phase-5-done` | ✅ Complete |
| **Phase 6** | Engagement (Favorites, Saved Searches) | `phase-6-engagement` | ✅ Complete |
| **Phase 7** | Payments & Projects | `phase-7-payments` | ✅ Complete |
| **Release** | Client-Ready v1.0.0 | `v1.0.0-client-ready` | ✅ Released |

---

## 🧪 Testing

Leloghar maintains a comprehensive test suite:

```bash
# Run all unit and integration tests
npm run test

# Run E2E tests (requires Playwright)
npm run test:e2e

# Run full quality checks
npm run lint
npm run check:secrets
npm run typecheck
npm run test
npm run build
```

### Test Coverage

| Suite | Tests | Status |
|-------|-------|--------|
| Admin | 14 | ✅ Passing |
| Authentication | 24 | ✅ Passing |
| Listings (Status) | 14 | ✅ Passing |
| Listings (Validation) | 14 | ✅ Passing |
| Search | 20 | ✅ Passing |
| TOTP | 9 | ✅ Passing |
| Payments | 8 | ✅ Passing |
| Enquiries | 1 | ✅ Passing |
| Listing Creation | 1 | ✅ Passing |
| Photo Upload | 2 | ✅ Passing |
| Security & Privacy | 4 | ✅ Passing |
| Operations | 7 | ✅ Passing |
| **Total** | **133/133** | ✅ **All Passing** |

---

## 💳 Payments

Leloghar uses **Razorpay** for payment processing in Indian Rupees (INR).

### Setup

Add these to your `.env`:

```env
RAZORPAY_KEY_ID=your_key_id
RAZORPAY_KEY_SECRET=your_key_secret
RAZORPAY_WEBHOOK_SECRET=your_webhook_secret
```

### Webhook

Point your Razorpay webhook to:
```
POST /api/payments/webhook
```

Events handled: `payment.captured`, `order.paid`, `payment.failed`, `refund.created`,
`refund.processed`, `refund.failed`.

Checkout is at `/pricing`. Owners pick a published listing and a featured-listing plan.
After a captured payment, the listing moves to the top of search with a **Sponsored** label
until the paid period ends. The account page `/account/payments` shows payments, invoices and
refunds; admin Plans shows recent webhook events. Every webhook request is logged in
`PaymentWebhookEvent`.

Without keys, payments return `503` and no orders are created.

---

## 📊 Project Structure

```
leloghar/
├── prisma/              # Database schema & migrations
├── src/
│   ├── app/             # Next.js App Router
│   │   ├── actions/     # Server actions
│   │   ├── api/         # API routes
│   │   ├── account/     # User account pages
│   │   ├── dashboard/   # Provider dashboard
│   │   ├── admin/       # Admin panel
│   │   └── property/    # Property detail pages
│   ├── components/      # Reusable UI components
│   ├── lib/             # Utilities (payments, monitoring, format)
│   └── server/          # Database, auth, queries
├── tests/               # Test suites
├── docs/                # Documentation
└── scripts/             # Utility scripts (expiry job, seeding)
```

---

## 🤝 Contributing

1. Fork the repository
2. Create your feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

---

## 📄 License

This project is licensed under the MIT License — see the [LICENSE](LICENSE) file for details.

---

## 📞 Support

- **Issues:** [GitHub Issues](https://github.com/leloghar/leloghar/issues)
- **Email:** support@leloghar.com
- **Documentation:** [docs/SRS.md](docs/SRS.md)

---

<p align="center">
  <b>Built with ❤️ in Pune, India</b>
</p>

<p align="center">
  <a href="#top">Back to top</a>
</p>