#!/usr/bin/env bash
set +x
set -euo pipefail
umask 077
python3 - "$@" <<'PY'
import argparse
import json
import os
import re
import shlex
import stat
import subprocess
import sys
import tempfile
from pathlib import Path
from urllib.parse import urlsplit

parser = argparse.ArgumentParser(description='Upload only the assistant token and public backend URL to Modal.')
parser.add_argument('env_file')
args = parser.parse_args()
try:
    path = Path(args.env_file).expanduser().absolute()
    with os.fdopen(os.open(path, os.O_RDONLY | os.O_NOFOLLOW), 'r', encoding='utf-8') as stream:
        mode = os.fstat(stream.fileno()).st_mode
        if not stat.S_ISREG(mode) or stat.S_IMODE(mode) & 0o077:
            raise ValueError('Use a regular private env file with chmod 600 permissions.')
        values = {}
        for line in stream:
            match = re.fullmatch(r'\s*(?:export\s+)?(PUBLIC_BASE_URL|CINEZO_ASSISTANT_INTERNAL_TOKEN)\s*=(.*)\n?', line)
            if match:
                key = match[1]
                if key in values:
                    raise ValueError('Duplicate assistant token or PUBLIC_BASE_URL assignment.')
                try:
                    words = shlex.split(match[2], comments=True)
                except ValueError:
                    raise ValueError('Malformed quoted assistant token or PUBLIC_BASE_URL.') from None
                if len(words) != 1:
                    raise ValueError('Assistant token and PUBLIC_BASE_URL must have non-empty single-line values.')
                values[key] = words[0]
    if not values.get('CINEZO_ASSISTANT_INTERNAL_TOKEN') or not values.get('PUBLIC_BASE_URL'):
        raise ValueError('Missing CINEZO_ASSISTANT_INTERNAL_TOKEN or PUBLIC_BASE_URL.')
    public = values['PUBLIC_BASE_URL']
    url = urlsplit(public)
    if not (url.scheme == 'https' and url.hostname and url.port != 0 and not url.username and not url.password
            and public == 'https://' + url.netloc and not any(c.isspace() for c in public)):
        raise ValueError('PUBLIC_BASE_URL must be an HTTPS origin without credentials, path or trailing slash.')
    with tempfile.TemporaryDirectory(prefix='cinezo-modal-secret-', dir='/tmp') as directory:
        payload = Path(directory) / 'secret.json'
        with os.fdopen(os.open(payload, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600), 'w') as stream:
            json.dump({'CINEZO_ASSISTANT_INTERNAL_TOKEN': values['CINEZO_ASSISTANT_INTERNAL_TOKEN'],
                       'CINEZO_ASSISTANT_BACKEND_URL': public}, stream)
        result = subprocess.run(['modal', 'secret', 'create', 'cinezo-assistant', '--from-json', str(payload), '--force'],
                                stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, timeout=120, check=False)
        if result.returncode:
            raise ValueError('Modal secret create failed; check your Modal CLI login/profile and retry.')
except ValueError:
    print('Invalid private env file, missing required values, or Modal secret create failed. No secret values were logged.', file=sys.stderr)
    sys.exit(1)
except (OSError, subprocess.SubprocessError):
    print('Cannot read the private file or run Modal; check permissions and your Modal CLI login/profile.', file=sys.stderr)
    sys.exit(1)
PY
