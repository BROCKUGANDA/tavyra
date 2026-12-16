#!/bin/bash
# TAVYRA production Postgres backup.
# Runs on the Hetzner host as root (cron: 25 2 * * *).
# Creates a custom-format pg_dump from the compose database container,
# checks it is non-empty, and keeps a 14-day local retention window.
#
# Off-host copy: install rclone/aws credentials and add a push step
# (e.g. `aws s3 cp ... s3://<bucket>/tavyra/` or `rclone copy ... remote:tavyra`)
# once object-storage credentials are provisioned.
set -euo pipefail

BACKUP_DIR="${TAVYRA_BACKUP_DIR:-/var/backups/tavyra}"
CONTAINER="${TAVYRA_DB_CONTAINER:-tavyra-db-1}"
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

# Keep the newest 14 days; prune older dumps.
find "$BACKUP_DIR" -maxdepth 1 -type f -name 'tavyra-*.dump' -mtime +14 -delete

SIZE="$(stat -c%s "$OUT")"
echo "$(date -Is): TAVYRA backup OK $OUT ($SIZE bytes)" >> "$BACKUP_DIR/backup.log"
