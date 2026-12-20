# Operations: health, alerts, backup and restore

## Health endpoint and request IDs

`GET /api/health` is public and read-only. It runs `SELECT 1` with a 2.5 second timeout and returns:

```json
{
  "status": "ok",
  "service": "leloghar",
  "time": "2026-12-20T10:00:00.000Z",
  "uptimeSeconds": 3600,
  "checks": { "database": { "status": "ok", "latencyMs": 4 } }
}
```

It returns `200` when the database answers and `503` with `"status": "error"` when it does not.
The response has `Cache-Control: no-store` and never includes a database error or secret.

Every request passes through `src/proxy.ts`. The proxy sets an `x-request-id` response header, keeps
a valid incoming id, and passes the id to the page or route. Request and error log lines include
`requestId`. Send the same `x-request-id` from a browser or monitor to follow one request across
logs. Keep the id when you report a problem.

## Error alerts

Server errors use `src/lib/monitoring.ts`. Each error writes one JSON line to stderr and sends one
alert to `ALERT_WEBHOOK_URL`, or to `ERROR_WEBHOOK_URL` when the first is blank. The payload has a
Slack-style `text` field plus structured fields (`kind`, `context`, `requestId`, error message and
stack). The same error message is sent at most once every 5 minutes, so a loop does not flood the
channel. A slow or broken webhook never breaks the request.

Set `ERROR_WEBHOOK_URL` (existing option) or `ALERT_WEBHOOK_URL` in the app environment. A Slack
incoming webhook works. Leave both blank in local development to log only to stdout.

## Uptime checks

Run one check from any machine or cron:

```bash
UPTIME_URL="https://<your-domain>/api/health" npm run check:uptime
```

The script retries 3 times, 5 seconds apart by default (`UPTIME_ATTEMPTS` and
`UPTIME_RETRY_DELAY_MS` change this). It checks HTTP `200`, `status: "ok"` and
`checks.database.status: "ok"`. On failure it posts one alert to `ALERT_WEBHOOK_URL` (or
`ERROR_WEBHOOK_URL`) and exits with code 1.

Scheduled option in this repo: `.github/workflows/uptime.yml` runs every 15 minutes. Set the GitHub
repository variable `UPTIME_URL` to `https://<your-domain>/api/health` and the repository secret
`ALERT_WEBHOOK_URL`. Leave the variable unset to skip the job safely. GitHub schedules can be
delayed, so use a real uptime service (for example UptimeRobot or Better Stack) pointed at
`/api/health` if you need one-minute alerts; set its alert contact to the same on-call person.

## Backups on a schedule

Local Docker database:

```bash
npm run db:backup
```

For a hosted database (Neon, Supabase, RDS), install the PostgreSQL client tools and point
`BACKUP_DATABASE_URL` at the direct database URL:

```bash
BACKUP_DATABASE_URL="postgresql://user:pass@host/db?sslmode=require" npm run db:backup
```

The file lands in `backups/leloghar-YYYYMMDD-HHMMSS.dump` (or `BACKUP_DIR`). It is gitignored. The
script checks that the file is at least 1000 bytes and keeps the newest 14 local files. Copy the
file somewhere else. A backup on the same disk, or on the same laptop, is not a backup. For a hosted
database, keep the provider's own backup feature on as well.

Scheduled option in this repo: `.github/workflows/backup.yml` runs every day at 01:30 UTC (07:00
India time). Add these GitHub repository secrets:

| Secret | Value |
| --- | --- |
| `BACKUP_DATABASE_URL` | Direct PostgreSQL URL for the production database |
| `ALERT_WEBHOOK_URL` | Alert webhook, for failures (same Slack webhook works) |

The workflow dumps the database, restores the dump into a new local PostgreSQL database, checks
that the schema and user table are readable, and uploads the dump as a workflow artifact kept for
14 days. Without `BACKUP_DATABASE_URL` it skips cleanly. Change the cron time in the workflow if
another time suits you.

Linux cron example:

```cron
0 2 * * * cd /srv/leloghar && BACKUP_DATABASE_URL="postgresql://..." npm run db:backup >> /var/log/leloghar-backup.log 2>&1
```

On Windows, create a Task Scheduler task with the same command and a daily trigger.

## Test a restore

Run this once before launch, then monthly and after any schema change:

```bash
npm run db:restore-test
npm run db:restore-test -- backups/leloghar-YYYYMMDD-HHMMSS.dump
```

The script uses the local Docker database. It creates a new temporary database, restores the dump
with `--exit-on-error`, checks `_prisma_migrations`, `User` and `Listing`, then drops the temporary
database. It never touches the live database. The scheduled backup workflow also runs this restore
test on every backup.

Manual restore into a new database, if you want to inspect data yourself:

```bash
docker compose exec -T db createdb -U lelo leloghar_restore
docker compose exec -T db pg_restore -U lelo -d leloghar_restore --no-owner < backups/leloghar-YYYYMMDD-HHMMSS.dump
DATABASE_URL="postgresql://lelo:lelo@127.0.0.1:5433/leloghar_restore?schema=public" npm run smoke
docker compose exec -T db dropdb -U lelo leloghar_restore
```

## Restore over the live database (careful)

Only when the live data is already lost:

1. Stop the app.
2. Take a backup of the current database, even if it is broken.
3. Recreate the database, then restore:

```bash
docker compose exec -T db dropdb -U lelo leloghar
docker compose exec -T db createdb -U lelo leloghar
docker compose exec -T db pg_restore -U lelo -d leloghar --no-owner --clean --if-exists < backups/leloghar-YYYYMMDD-HHMMSS.dump
```

4. Run `npx prisma migrate status` and start the app.

## Post-deploy smoke check

After a deployment, run the read-only check against the public URL:

```bash
SMOKE_BASE_URL="https://<your-domain>" npm run smoke:post
```

It waits for `/api/health` to answer (24 tries, 10 seconds apart by default), then checks the home,
search and privacy pages, a missing property page (`404`), the CSP and other security headers, and
the `x-request-id` header. It creates no database rows, so it is safe for production. On failure it
posts an alert and exits with code 1. `POST_DEPLOY_ATTEMPTS`, `POST_DEPLOY_DELAY_MS` and
`POST_DEPLOY_TIMEOUT_MS` change the wait settings.

The deploy workflow runs this check automatically after the deploy hook when the GitHub repository
variable `PRODUCTION_URL` is set to `https://<your-domain>`. The local script `npm run smoke` is
different: it creates and deletes one temporary listing in `DATABASE_URL`, so use it with local or
staging data only.

## Scheduled email and expiry jobs

The app writes notification emails to `EmailOutbox`. The worker sends due rows and retries failures
with backoff (5, 10, 20, 40 minutes, then 80 minutes; 5 tries in total, then `FAILED`). Run two jobs:

| Command | When | What it does |
| --- | --- | --- |
| `npm run jobs:daily` | Once a day, for example 02:00 | Expires 60-day-old listings, queues 7-day expiry reminders and saved-search alerts, then sends due email. |
| `npm run jobs:emails` | Every 5 to 15 minutes | Sends due email and retries failed rows. |

Both commands need the same environment as the app: `DATABASE_URL`, `AUTH_SECRET`, `APP_URL`,
`RESEND_API_KEY` and `OTP_EMAIL_FROM`. Without the Resend variables, email is printed to the log
and marked sent, which is only for development.

Linux cron example:

```cron
0 2 * * * cd /srv/leloghar && npm run jobs:daily >> /var/log/leloghar-jobs.log 2>&1
*/10 * * * * cd /srv/leloghar && npm run jobs:emails >> /var/log/leloghar-emails.log 2>&1
```

On Windows, create two Task Scheduler tasks with the same frequency. Set the start folder to the
project folder and run `npm run jobs:daily` and `npm run jobs:emails`.

Failed email rows stay in `EmailOutbox` with status `FAILED` and `lastError` so you can inspect them
in Prisma Studio. Retry one by setting its status back to `PENDING` and `nextAttemptAt` to now.
