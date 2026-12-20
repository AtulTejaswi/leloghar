# Deploy a staging copy

Nothing here has been done yet. No account exists, nothing is deployed, and no environment variable
is set on a server. These are the steps to follow when you are ready.

Use three services, each with a free tier that fits a one-city launch:

| Need | Service | Sign up |
| --- | --- | --- |
| App hosting | Vercel | https://vercel.com/new |
| PostgreSQL | Neon | https://neon.tech |
| Photo bucket (S3 API) | Cloudflare R2 | https://dash.cloudflare.com |

The code needs no change for any of them. Only environment variables change.

## 1. Database (Neon)

1. Create a project in the region closest to your users (Mumbai or Singapore).
2. Copy the **direct** connection string, not the pooled one. For a small app the direct string is
   simpler; Prisma migrations need it.
3. Keep it as `PROD_DATABASE_URL` in your own notes. Never commit it.

Apply the schema from your machine, once, before the first deploy:

```bash
DATABASE_URL="<neon-direct-url>?sslmode=require" npx prisma migrate deploy
DATABASE_URL="<neon-direct-url>?sslmode=require" npm run db:seed
```

`db:seed` is safe to repeat; it does not duplicate rows. Skip it if you want to start empty, but then
the search form has no localities.

## 2. Photo bucket (Cloudflare R2)

1. Create a bucket, for example `leloghar-media`. Keep it private.
2. Create an API token with object read and write on that bucket. Note the access key id and secret.
3. Set the CORS rule, because the browser uploads straight to the bucket with a signed link:

   - Allowed origins: your site URL, for example `https://leloghar.vercel.app`
   - Allowed methods: `PUT`, `GET`, `HEAD`
   - Allowed headers: `*`
   - Expose headers: `ETag`

4. The app serves photos through `/api/media/...`, so the bucket stays private and no public bucket
   URL is needed. A CDN can replace this later by setting `S3_PUBLIC_URL`.

Set `S3_FORCE_PATH_STYLE=true` for R2, as the local setup does.

## 3. App (Vercel)

1. Import the GitHub repo `AtulTejaswi/leloghar`. Framework preset: Next.js. Root: the repo root.
2. Add the environment variables in this table. Set them for Production and Preview.

| Variable | Value |
| --- | --- |
| `DATABASE_URL` | Neon direct URL with `?sslmode=require` |
| `AUTH_SECRET` | 32+ random characters, different from local |
| `APP_URL` | `https://<your-domain>` |
| `OTP_PROVIDER` | `http` (see the next note) |
| `RESEND_API_KEY` | From Resend, for email codes and notices |
| `OTP_EMAIL_FROM` | A sender on a domain you have verified |
| `SMS_API_URL`, `SMS_API_KEY`, `SMS_SENDER_ID` | Your DLT-registered Indian SMS provider |
| `S3_ENDPOINT` | `https://<account-id>.r2.cloudflarestorage.com` |
| `S3_REGION` | `auto` |
| `S3_BUCKET` | `leloghar-media` |
| `S3_ACCESS_KEY_ID` | R2 token key id |
| `S3_SECRET_ACCESS_KEY` | R2 token secret |
| `S3_PUBLIC_URL` | `/api/media` |
| `S3_FORCE_PATH_STYLE` | `true` |
| `RAZORPAY_KEY_ID` | Razorpay key id (test or live) |
| `RAZORPAY_KEY_SECRET` | Razorpay key secret |
| `RAZORPAY_WEBHOOK_SECRET` | Razorpay webhook secret for `/api/payments/webhook` |
| `ERROR_WEBHOOK_URL` | Optional error collector webhook (Slack or bridge) |
| `ALERT_WEBHOOK_URL` | Optional webhook for uptime, backup and deploy alerts (falls back to `ERROR_WEBHOOK_URL` if blank) |

3. First deploy. `postinstall` runs `prisma generate`; the build does not touch the database.
4. Create the first admin against the production database, from your machine:

```bash
DATABASE_URL="<neon-direct-url>?sslmode=require" npm run admin:create -- you@example.com "Your Name"
```

The password is printed once. The first `/admin` visit asks for the authenticator setup.

5. Open the site, log in, post one test listing, and check the photo loads. Delete the test draft.

## 4. After the first deploy

- Set `APP_URL` to the real domain; emails and links use it.
- `OTP_PROVIDER=http` needs both an email and an SMS provider before mobile sign-up works. Without
  SMS, sign-up by email only.
- Run `SMOKE_BASE_URL=https://<your-domain> npm run smoke:post` after a deploy. It is read-only,
  checks `/api/health`, public pages, security headers and `x-request-id`, and is safe for
  production. Set the GitHub repository variable `PRODUCTION_URL` to run it automatically in the
  deploy workflow. `npm run smoke` is different: it creates and deletes one temporary listing, so
  use it only with local or staging data.
- Uptime check: point a monitor or the scheduled `Uptime` workflow at
  `https://<your-domain>/api/health`. Set the repository variable `UPTIME_URL` and secret
  `ALERT_WEBHOOK_URL` for the workflow; see `docs/operations.md`.
- Scheduled backup and restore test: add the repository secrets `BACKUP_DATABASE_URL` and
  `ALERT_WEBHOOK_URL`. The daily `Backup` workflow dumps the database, restores it into a temporary
  PostgreSQL database, checks it, and keeps the dump as an artifact for 14 days. See
  `docs/operations.md`.
- The GitHub workflows run lint, `check:kit`, `check:secrets`, typecheck, tests, build, the smoke
  check and the Playwright browser tests on every push. They use a throwaway Postgres in the runner,
  never your data. Add a `DEPLOY_HOOK_URL` secret to trigger a deployment hook after a green build.
- Security headers (Content-Security-Policy, frame deny, nosniff, referrer and permissions policy,
  HSTS in production) are set in `next.config.ts` for every route. The CSP allows Razorpay Checkout
  script, frames and API calls; update it there if you add another third-party script.
- Set up the scheduler on the host for `npm run jobs:daily` and `npm run jobs:emails`.
  `RESEND_API_KEY`, `OTP_EMAIL_FROM` and `APP_URL` must be set for real email delivery. Commands and
  cron examples are in `docs/operations.md`. Without a scheduler, enquiries still send at once, but
  expiry reminders, saved-search alerts and retries do not run.
- Check `/privacy`, `/terms`, `/listing-policy` and `/grievance` with a lawyer before real users
  arrive. The grievance address in `src/config/site.ts` is a placeholder.

## 5. Still missing before a real launch

These come from the SRS and are not part of this deploy:

- A scheduler for the email and expiry jobs. The commands exist; your host must run them. See
  `docs/operations.md`.
- Scheduled uptime, backup and deploy alert secrets/variables on GitHub (see above).
- Analytics consent, sitemap and robots file (Phase 8).
- Payment keys and a live Razorpay webhook. Checkout is at `/pricing`. Add the three
  `RAZORPAY_*` variables, then set the Razorpay webhook URL to
  `https://<your-domain>/api/payments/webhook` and subscribe to `payment.captured`, `order.paid`,
  `payment.failed`, `refund.created`, `refund.processed` and `refund.failed`. Project listings are
  not built (Phase 7).
