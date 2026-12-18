#!/usr/bin/env bash
set -euo pipefail
umask 077
cinezo_root="${CINEZO_ROOT:-/opt/cinezo}"
mkdir -p "$cinezo_root/backups" "$cinezo_root/state"
exec 9>"$cinezo_root/state/backup.lock"
flock -n 9
temporary="$(mktemp "$cinezo_root/backups/.backup.XXXXXX")"
trap 'rm -f -- "$temporary"' EXIT
compose=(docker compose --project-name cinezo-prod --project-directory "$cinezo_root" --env-file "$cinezo_root/.env.prod" -f "$cinezo_root/compose.prod.yaml")
"${compose[@]}" exec -T postgres pg_dump -U cinezo -d cinezo -Fc -Z6 > "$temporary"
test -s "$temporary"
"${compose[@]}" exec -T postgres pg_restore --list < "$temporary" > /dev/null
destination="$cinezo_root/backups/cinezo-$(date -u +%Y%m%dT%H%M%S%N).dump"
mv -- "$temporary" "$destination"
python3 - "$cinezo_root/backups" <<'PY'
import sys
from pathlib import Path
backups = sorted(Path(sys.argv[1]).glob('cinezo-*.dump'), key=lambda p: p.name, reverse=True)
for backup in backups[7:]:
    backup.unlink()
PY
printf '%s\n' "$destination"
