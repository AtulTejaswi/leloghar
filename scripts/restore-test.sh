#!/usr/bin/env bash
# Restore a backup into a new local database, check it, then drop the copy.
#
#   npm run db:restore-test
#   npm run db:restore-test -- backups/leloghar-YYYYMMDD-HHMMSS.dump
#
# This never touches the live database. It needs the local Docker database
# (docker compose up -d). Run it once before launch and monthly after that.
set -euo pipefail

cd "$(dirname "$0")/.."

dump="${1:-${RESTORE_TEST_DUMP:-}}"
if [ -z "${dump}" ]; then
  dump="$(ls -1t backups/leloghar-*.dump 2>/dev/null | head -n 1 || true)"
fi
if [ -z "${dump}" ] || [ ! -s "${dump}" ]; then
  echo "No backup dump found. Run: npm run db:backup" >&2
  exit 1
fi

stamp="$(date +%Y%m%d%H%M%S)"
dbname="leloghar_restore_${stamp}"

cleanup() {
  docker compose exec -T db dropdb -U lelo --if-exists "${dbname}" >/dev/null 2>&1 || true
}
trap cleanup EXIT

echo "Restoring ${dump} into ${dbname} ..."
docker compose exec -T db createdb -U lelo "${dbname}"
docker compose exec -T db pg_restore -U lelo -d "${dbname}" --no-owner --exit-on-error < "${dump}"

migrations="$(docker compose exec -T db psql -U lelo -d "${dbname}" -tAc 'SELECT count(*) FROM "_prisma_migrations"')"
users="$(docker compose exec -T db psql -U lelo -d "${dbname}" -tAc 'SELECT count(*) FROM "User"')"
listings="$(docker compose exec -T db psql -U lelo -d "${dbname}" -tAc 'SELECT count(*) FROM "Listing"')"

if ! [[ "${migrations}" =~ ^[0-9]+$ ]] || [ "${migrations}" -lt 1 ]; then
  echo "Restore test failed: no Prisma migration rows found." >&2
  exit 1
fi
if ! [[ "${users}" =~ ^[0-9]+$ ]] || ! [[ "${listings}" =~ ^[0-9]+$ ]]; then
  echo "Restore test failed: could not read User or Listing counts." >&2
  exit 1
fi

echo "Restore test passed: ${dump}"
echo "  migrations=${migrations} users=${users} listings=${listings}"
echo "The temporary database ${dbname} is removed now."
