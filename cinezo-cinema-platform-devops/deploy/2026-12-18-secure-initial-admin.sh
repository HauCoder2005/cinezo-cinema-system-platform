#!/usr/bin/env bash
set -euo pipefail
umask 077
cinezo_root="${CINEZO_ROOT:-/opt/cinezo}"
exec 9>"$cinezo_root/state/deploy.lock"
flock -n 9
compose=(docker compose --project-name cinezo-prod --project-directory "$cinezo_root" --env-file "$cinezo_root/.env.prod" -f "$cinezo_root/compose.prod.yaml")
"${compose[@]}" stop tailscale backend frontend
python3 - <<'PY' | "${compose[@]}" exec -T postgres psql -U cinezo -d cinezo --set ON_ERROR_STOP=1
import bcrypt
import getpass
import re
with open('/dev/tty', 'r+') as terminal:
    terminal.write('New admin email (identity owner, not written to a file): ')
    terminal.flush()
    email = terminal.readline().strip()
if not re.fullmatch(r'[A-Za-z0-9._+%-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}', email):
    raise SystemExit('Invalid email')
password = getpass.getpass('New admin password (16–72 UTF-8 bytes): ')
if not 16 <= len(password.encode()) <= 72 or password != getpass.getpass('Repeat password: '):
    raise SystemExit('Password length or confirmation is invalid')
encoded = bcrypt.hashpw(password.encode(), bcrypt.gensalt(rounds=12)).decode()
print('BEGIN;')
print("UPDATE \"user\" SET email = '" + email + "', password = '" + encoded + "', auth_version = auth_version + 1 WHERE email = 'admin@gmail.com' AND role_id = (SELECT id FROM role WHERE name = 'ADMIN');")
print('COMMIT;')
PY
