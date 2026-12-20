#!/usr/bin/env bash
# One database backup.
#
#   npm run db:backup
#   BACKUP_DATABASE_URL="postgresql://..." npm run db:backup
#
# Without BACKUP_DATABASE_URL it runs pg_dump inside the local Docker database.
# With BACKUP_DATABASE_URL it uses the installed pg_dump and any PostgreSQL host.
# The file lands in backups/ (or BACKUP_DIR) and is gitignored. The newest 14
# local backups are kept. Restore with scripts/restore-test.sh or docs/operations.md.
set -euo pipefail

cd "$(dirname "$0")/.."
backup_dir="${BACKUP_DIR:-backups}"
mkdir -p "${backup_dir}"

stamp="$(date +%Y%m%d-%H%M%S)"
file="${backup_dir}/leloghar-${stamp}.dump"

if [ -n "${BACKUP_DATABASE_URL:-}" ]; then
  echo "Writing ${file} from BACKUP_DATABASE_URL ..."
  pg_dump "${BACKUP_DATABASE_URL}" --format=custom --no-owner --no-acl --file="${file}"
else
  echo "Writing ${file} from the local Docker database ..."
  docker compose exec -T db pg_dump -U lelo -d leloghar --format=custom > "${file}"
fi

size="$(wc -c < "${file}" | tr -d ' ')"
if [ "${size}" -lt 1000 ]; then
  echo "The backup is only ${size} bytes. Is the database up? Run: docker compose up -d" >&2
  rm -f "${file}"
  exit 1
fi

echo "Done: ${file} (${size} bytes)"
echo "Keep it somewhere else too: a backup on the same disk is not a backup."

# Keep the newest 14 local backups; silence the harmless empty-list case.
if ls -1t "${backup_dir}"/leloghar-*.dump >/dev/null 2>&1; then
  ls -1t "${backup_dir}"/leloghar-*.dump | tail -n +15 | xargs -r rm --
fi
