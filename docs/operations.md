# Operations: backup and restore

## Take a backup

```bash
npm run db:backup
```

It runs `pg_dump` inside the Docker database container and writes
`backups/leloghar-YYYYMMDD-HHMMSS.dump`. The folder is gitignored. The newest 14 files are kept.

Copy the file somewhere else. A backup on the same disk, or on the same laptop, is not a backup.
For the hosted database, use the provider's own backup feature as well as this file.

## Test a restore (do this once, then monthly)

Restore into a **new** database, never over the live one:

```bash
docker compose exec -T db createdb -U lelo leloghar_restore
docker compose exec -T db pg_restore -U lelo -d leloghar_restore --no-owner < backups/leloghar-YYYYMMDD-HHMMSS.dump
```

Then point the app at it for one check:

```bash
DATABASE_URL="postgresql://lelo:lelo@127.0.0.1:5433/leloghar_restore?schema=public" npm run smoke
```

If the smoke check passes, the dump is good. Remove the copy when you are done:

```bash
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

## When to back up

- Before every migration.
- Before any bulk change or a long demo.
- Daily once the site has real users. Use Windows Task Scheduler or cron to run
  `npm run db:backup`; that step is yours to set up, because it changes your machine.
