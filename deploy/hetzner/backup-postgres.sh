#!/bin/bash
# TAVYRA production Postgres backup.
# Runs on the Hetzner host as root (cron: 25 2 * * *).
# 1. pg_dump -Fc from the compose database container
# 2. verify non-empty output, keep 14 days locally
# 3. if /etc/tavyra-r2.env exists, upload to Cloudflare R2 and prune >30d
set -euo pipefail

BACKUP_DIR="${TAVYRA_BACKUP_DIR:-/var/backups/tavyra}"
CONTAINER="${TAVYRA_DB_CONTAINER:-tavyra-db-1}"
R2_ENV_FILE="${TAVYRA_R2_ENV_FILE:-/etc/tavyra-r2.env}"
R2_SCRIPT="${TAVYRA_R2_SCRIPT:-/opt/tavyra/scripts/r2-backup.mjs}"
R2_PREFIX="production/postgres"
TS="$(date +%Y%m%d-%H%M%S)"
OUT="$BACKUP_DIR/tavyra-$TS.dump"

mkdir -p "$BACKUP_DIR"
chmod 700 "$BACKUP_DIR"

docker exec "$CONTAINER" pg_dump -U tavyra_admin -Fc tavyra > "$OUT.tmp"
if [ ! -s "$OUT.tmp" ]; then
  rm -f "$OUT.tmp"
  echo "$(date -Is): TAVYRA backup FAILED (empty dump)" >&2
  exit 1
fi
mv "$OUT.tmp" "$OUT"
chmod 600 "$OUT"

find "$BACKUP_DIR" -maxdepth 1 -type f -name 'tavyra-*.dump' -mtime +14 -delete

SIZE="$(stat -c%s "$OUT")"
echo "$(date -Is): TAVYRA local backup OK $OUT ($SIZE bytes)" >> "$BACKUP_DIR/backup.log"

if [ -f "$R2_ENV_FILE" ]; then
  set -a
  # shellcheck disable=SC1090
  . "$R2_ENV_FILE"
  set +a
  if node "$R2_SCRIPT" upload "$OUT" "$R2_PREFIX/$(basename "$OUT")"; then
    echo "$(date -Is): TAVYRA R2 upload OK $R2_PREFIX/$(basename "$OUT")" >> "$BACKUP_DIR/backup.log"
    node "$R2_SCRIPT" prune --prefix "$R2_PREFIX/" --days 30 >> "$BACKUP_DIR/backup.log" 2>&1 || true
  else
    echo "$(date -Is): TAVYRA R2 upload FAILED for $OUT" >&2
    exit 1
  fi
else
  echo "$(date -Is): TAVYRA R2 skipped (no $R2_ENV_FILE)" >> "$BACKUP_DIR/backup.log"
fi
