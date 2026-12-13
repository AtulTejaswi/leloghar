#!/usr/bin/env bash
# One database backup, taken with pg_dump inside the Docker container.
#
#   npm run db:backup
#
# The file lands in backups/ and is gitignored. The newest 14 backups are kept.
# Restore with the command in docs/operations.md. Test a restore once, not when
# you need it.
set -euo pipefail

cd "$(dirname "$0")/.."
mkdir -p backups

stamp="$(date +%Y%m%d-%H%M%S)"
file="backups/leloghar-${stamp}.dump"

echo "Writing ${file} ..."
docker compose exec -T db pg_dump -U lelo -d leloghar --format=custom > "${file}"

size="$(wc -c < "${file}" | tr -d ' ')"
if [ "${size}" -lt 1000 ]; then
  echo "The backup is only ${size} bytes. Is the database up? Run: docker compose up -d" >&2
  rm -f "${file}"
  exit 1
fi

echo "Done: ${file} (${size} bytes)"
echo "Keep it somewhere else too: a backup on the same disk is not a backup."

# Keep the newest 14; silence the harmless empty-list case.
if ls -1t backups/leloghar-*.dump >/dev/null 2>&1; then
  ls -1t backups/leloghar-*.dump | tail -n +15 | xargs -r rm --
fi
