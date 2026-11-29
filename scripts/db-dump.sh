#!/usr/bin/env bash
# Dump the KaamKosh database to a plain SQL file outside the repo.
#   scripts/db-dump.sh [local|live] [label]     e.g. scripts/db-dump.sh local pre-video
# local: the Docker Postgres (container kaamkosh-db-1). live: SUPABASE_DATABASE_URL from .env (never printed).
# Output: ~/hackathon/KaamKosh-backups/<target>-<label>-<date>.sql   (restore with scripts/db-restore.sh)
set -euo pipefail
target="${1:-local}"; label="${2:-manual}"
root="$(cd "$(dirname "$0")/.." && pwd)"
out_dir="${KK_BACKUP_DIR:-$HOME/hackathon/KaamKosh-backups}"
mkdir -p "$out_dir"
file="$out_dir/$target-$label-$(date +%Y-%m-%d-%H%M).sql"
docker="${DOCKER:-/usr/local/bin/docker}"
case "$target" in
  local) "$docker" --context desktop-linux exec kaamkosh-db-1 pg_dump -U kaamkosh -d kaamkosh --clean --if-exists --no-owner > "$file" ;;
  live)
    set -a; . "$root/.env"; set +a
    : "${SUPABASE_DATABASE_URL:?missing in .env}"
    "$docker" --context desktop-linux run --rm -e URL="$SUPABASE_DATABASE_URL" postgres:17 \
      sh -c 'pg_dump "$URL" --clean --if-exists --no-owner --no-privileges --schema=public' > "$file" ;;
  *) echo "usage: $0 [local|live] [label]" >&2; exit 2 ;;
esac
echo "saved $(wc -c < "$file") bytes to $file"
