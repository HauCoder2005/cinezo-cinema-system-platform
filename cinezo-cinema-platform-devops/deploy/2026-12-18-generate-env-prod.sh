#!/usr/bin/env bash
set +x
set -euo pipefail
umask 077
script_dir="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
python3 - "$script_dir/../.env.prod.example" "$@" <<'PY'
import argparse
import os
import re
import shutil
import stat
import subprocess
import sys
import tempfile
import uuid
from pathlib import Path

parser = argparse.ArgumentParser(description='Create a private production env outside the repository.')
parser.add_argument('destination', nargs='?', default=str(Path.home() / 'cinezo-secrets/.env.prod'))
parser.add_argument('--force', action='store_true', help='Back up the existing file before replacing it.')
template = Path(sys.argv[1]).resolve()
args = parser.parse_args(sys.argv[2:])

guidance = {
    'IMAGE_TAG': 'GitHub Actions Build images: SHA 40 ky tu co index amd64/arm64 cho ca backend va frontend.',
    'TS_AUTHKEY': 'Tailscale admin console > Settings > Keys: tag:cinezo, Ephemeral OFF.',
    'CINEZO_ASSISTANT_BASE_URL': 'URL Modal ASGI HTTPS, hoac http://assistant:8000 voi COMPOSE_PROFILES=ai-local.',
    'VNPAY_TMN_CODE': 'VNPay sandbox: merchant/test account do VNPay cung cap.',
    'VNPAY_HASH_SECRET': 'VNPay sandbox: Hash Secret cua cung merchant/test account.',
    'VNPAY_PAY_URL': 'VNPay sandbox: Payment URL trong tai lieu/tai khoan tich hop sandbox.',
    'GOOGLE_CLIENT_ID': 'Tuy chon: Google Cloud > APIs & Services > Credentials > OAuth client (Web).',
    'GOOGLE_CLIENT_SECRET': 'Tuy chon: Client secret cua cung Google OAuth client.',
    'FACEBOOK_CLIENT_ID': 'Tuy chon: Meta for Developers > App > Settings > Basic > App ID.',
    'FACEBOOK_CLIENT_SECRET': 'Tuy chon: App Secret cua cung Meta/Facebook Login app.',
    'FACEBOOK_GRAPH_VERSION': 'Tuy chon: Graph API version cua Meta app; de trong dung default Compose.',
    'MOMO_PARTNER_CODE': 'Tuy chon: MoMo Business sandbox > thong tin tich hop/Partner Code.',
    'MOMO_ACCESS_KEY': 'Tuy chon: Access Key cua cung MoMo sandbox account.',
    'MOMO_SECRET_KEY': 'Tuy chon: Secret Key cua cung MoMo sandbox account.',
    'MOMO_ENDPOINT': 'Tuy chon: endpoint create-payment trong tai lieu MoMo sandbox.',
    'RESEND_API_KEY': 'Tuy chon: Resend Dashboard > API Keys.',
    'RESEND_EMAIL_FROM': 'Tuy chon: sender/domain da xac minh trong Resend Dashboard.',
}
sizes = {'POSTGRES_PASSWORD': 32, 'JWT_SECRET': 64, 'CINEZO_ASSISTANT_INTERNAL_TOKEN': 32}
temporary = None

try:
    requested = Path(args.destination).expanduser().absolute()
    destination = requested.parent.resolve() / requested.name
    repository = next((p for p in template.parents if (p / '.git').exists()), None)
    if repository and destination.is_relative_to(repository):
        raise ValueError('Destination must be outside the Cinezo repository.')
    if destination.is_symlink() or (destination.exists() and not destination.is_file()):
        raise ValueError('Destination must be a regular file, not a symlink or directory.')
    if destination.exists() and not args.force:
        raise ValueError('File already exists; use --force to back it up before replacement.')

    lines = template.read_text(encoding='utf-8').splitlines()
    entries = [re.fullmatch(r'([A-Z][A-Z0-9_]*)=(.*)', line) for line in lines]
    keys = [match[1] for match in entries if match]
    if len(keys) != len(set(keys)) or not (set(sizes) | {'PUBLIC_BASE_URL'} | set(guidance)) <= set(keys):
        raise ValueError('The production example is missing required fields or has duplicate keys.')
    generated = {}
    for key, size in sizes.items():
        result = subprocess.run(['openssl', 'rand', '-hex', str(size)], capture_output=True,
                                text=True, check=False, timeout=10)
        if result.returncode or not re.fullmatch(r'[0-9a-f]{' + str(size * 2) + r'}\n?', result.stdout):
            raise ValueError('OpenSSL failed to generate a valid secret; no env file was replaced.')
        generated[key] = result.stdout.strip()
    generated['PUBLIC_BASE_URL'] = 'https://cinezo.bluebuck-grouse.ts.net'
    output = ['# Private production configuration. Do not commit or print this file.']
    empty = []
    for line, match in zip(lines, entries):
        if not match:
            output.append(line)
            continue
        key, value = match.groups()
        if key in guidance:
            output.append('# ' + guidance[key])
            if key != 'VNPAY_PAY_URL':
                value = ''
        elif key in generated:
            value = generated[key]
        output.append(key + '=' + value)
        if not value:
            empty.append(key)

    destination.parent.mkdir(mode=0o700, parents=True, exist_ok=True)
    replace_existing = args.force and destination.exists()
    if replace_existing:
        backup = destination.with_name(destination.name + '.bak')
        if backup.exists() or backup.is_symlink():
            backup = destination.with_name(destination.name + '.' + uuid.uuid4().hex + '.bak')
        with os.fdopen(os.open(destination, os.O_RDONLY | os.O_NOFOLLOW), 'rb') as source:
            if not stat.S_ISREG(os.fstat(source.fileno()).st_mode):
                raise ValueError('The existing destination is not a regular file.')
            with os.fdopen(os.open(backup, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600), 'wb') as target:
                shutil.copyfileobj(source, target)
                target.flush()
                os.fsync(target.fileno())
    with tempfile.NamedTemporaryFile(mode='w', encoding='utf-8', dir=destination.parent,
                                     prefix='.cinezo-env-', delete=False) as stream:
        temporary = Path(stream.name)
        os.fchmod(stream.fileno(), 0o600)
        stream.write('\n'.join(output) + '\n')
        stream.flush()
        os.fsync(stream.fileno())
    if replace_existing:
        os.replace(temporary, destination)
    else:
        os.link(temporary, destination)
    print(destination)
    print('Con trong: ' + ', '.join(empty))
except ValueError as error:
    print(str(error), file=sys.stderr)
    sys.exit(1)
except (OSError, subprocess.SubprocessError):
    print('Cannot generate the env file; check permissions, Python 3 and OpenSSL.', file=sys.stderr)
    sys.exit(1)
finally:
    if temporary is not None:
        temporary.unlink(missing_ok=True)
PY
