#!/usr/bin/env bash
# Restore a dump made by scripts/db-dump.sh.
#   scripts/db-restore.sh local <file.sql>      scripts/db-restore.sh live <file.sql> --yes
# With no file, the newest dump for that target is used. live needs --yes (it replaces the live data).
set -euo pipefail
target="${1:?usage: $0 [local|live] [file.sql] [--yes]}"; file="${2:-}"; yes="${3:-}"
root="$(cd "$(dirname "$0")/.." && pwd)"
out_dir="${KK_BACKUP_DIR:-$HOME/hackathon/KaamKosh-backups}"
docker="${DOCKER:-/usr/local/bin/docker}"
[ -n "$file" ] && [ "$file" != "--yes" ] || { file="$(ls -t "$out_dir/$target"-*.sql | head -1)"; [ "$2" = "--yes" ] && yes=--yes; }
[ -f "$file" ] || { echo "no dump file: $file" >&2; exit 1; }
case "$target" in
  local) "$docker" --context desktop-linux exec -i kaamkosh-db-1 psql -v ON_ERROR_STOP=1 -q -U kaamkosh -d kaamkosh < "$file" > /dev/null ;;
  live)
    [ "$yes" = "--yes" ] || { echo "live restore replaces the live data: add --yes" >&2; exit 2; }
    set -a; . "$root/.env"; set +a
    "$docker" --context desktop-linux run --rm -i -e URL="$SUPABASE_DATABASE_URL" postgres:17 \
      sh -c 'psql -v ON_ERROR_STOP=1 -q "$URL"' < "$file" > /dev/null ;;
  *) echo "usage: $0 [local|live] [file.sql] [--yes]" >&2; exit 2 ;;
esac
echo "restored $file into $target"
