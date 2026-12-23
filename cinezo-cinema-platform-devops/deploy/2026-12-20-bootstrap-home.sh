#!/usr/bin/env bash
set -euo pipefail
umask 077

ai_local=false
case "${1:-}" in
    '') ;;
    --ai-local) ai_local=true; shift ;;
    *) printf '%s\n' 'Usage: sudo bash deploy/2026-12-20-bootstrap-home.sh [--ai-local]' >&2; exit 1 ;;
esac
test "$#" -eq 0 || { printf '%s\n' 'Unexpected arguments.' >&2; exit 1; }
test "$(id -u)" -eq 0 || { printf '%s\n' 'Run with sudo on the home server.' >&2; exit 1; }
if ! grep -Eq '^ID="?ubuntu"?$' /etc/os-release ||
   ! grep -Eq '^VERSION_ID="?(22\.04|24\.04)"?$' /etc/os-release; then
    printf '%s\n' 'Requires Ubuntu 22.04 or 24.04.' >&2
    exit 1
fi
case "$(uname -m)" in
    x86_64|aarch64) ;;
    *) printf '%s\n' 'Requires x86_64 or aarch64.' >&2; exit 1 ;;
esac
for binary in docker python3 flock logrotate systemctl; do
    command -v "$binary" >/dev/null || {
        printf 'Missing prerequisite: %s. Install it before running this script.\n' "$binary" >&2; exit 1;
    }
done
if ! docker info >/dev/null 2>&1 || ! docker compose version >/dev/null 2>&1 || ! docker buildx version >/dev/null 2>&1; then
    printf '%s\n' 'Existing Docker Engine, Compose and Buildx must work. This script does not install or restart Docker.' >&2
    exit 1
fi
python3 -c 'import bcrypt' >/dev/null 2>&1 || {
    printf '%s\n' 'Install python3-bcrypt first (secure-initial-admin requires it).' >&2; exit 1;
}
getent group docker >/dev/null || { printf '%s\n' 'Requires a rootful Docker installation with the docker group.' >&2; exit 1; }
if "$ai_local"; then
    if ! docker run --rm --gpus all ubuntu:24.04 nvidia-smi >/dev/null 2>&1; then
        printf '%s\n' 'NVIDIA GPU container check failed. Verify driver and NVIDIA Container Toolkit:' \
            'https://docs.nvidia.com/datacenter/cloud-native/container-toolkit/latest/install-guide.html' >&2
        exit 1
    fi
fi

source_root="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)"
if ! id deploy >/dev/null 2>&1; then
    useradd --system --user-group --create-home --home-dir /home/deploy deploy
fi
usermod -aG docker deploy
install -d -o deploy -g deploy -m 0750 /opt/cinezo /opt/cinezo/deploy
install -d -o deploy -g deploy -m 0700 /opt/cinezo/state /opt/cinezo/backups
exec 9>/opt/cinezo/state/deploy.lock
flock -n 9 || { printf '%s\n' 'Another Cinezo deployment is running; retry later.' >&2; exit 1; }
chown deploy:deploy /opt/cinezo/state/deploy.lock
if test "$source_root" != /opt/cinezo; then
    install -o deploy -g deploy -m 0640 "$source_root/compose.prod.yaml" "$source_root/.env.prod.example" /opt/cinezo/
    install -o deploy -g deploy -m 0750 "$source_root"/deploy/*.sh /opt/cinezo/deploy/
    install -o deploy -g deploy -m 0640 "$source_root"/deploy/*.py /opt/cinezo/deploy/
    install -o deploy -g deploy -m 0640 "$source_root"/deploy/*.service "$source_root"/deploy/*.timer "$source_root"/deploy/*.logrotate /opt/cinezo/deploy/
    install -o deploy -g deploy -m 0640 "$source_root/deploy/2026-12-18-tailscale-serve.json" /opt/cinezo/deploy/
fi
if test "$source_root" != /opt/cinezo; then
    install -d -o deploy -g deploy -m 0750 /opt/cinezo/monitoring
    cp -R "$source_root/monitoring/." /opt/cinezo/monitoring/
    chown -R deploy:deploy /opt/cinezo/monitoring
fi
if ! test -e /var/log/cinezo-deploy.log; then
    install -o deploy -g deploy -m 0640 /dev/null /var/log/cinezo-deploy.log
fi
install -m 0644 "$source_root/deploy/2026-12-18-cinezo-deploy.logrotate" /etc/logrotate.d/cinezo-deploy
install -m 0644 "$source_root/deploy/2026-12-18-cinezo-pull.service" /etc/systemd/system/cinezo-pull.service
install -m 0644 "$source_root/deploy/2026-12-18-cinezo-pull.timer" /etc/systemd/system/cinezo-pull.timer
systemctl daemon-reload
systemctl enable --now cinezo-pull.timer
printf '%s\n' \
    'Installed /opt/cinezo and the two-minute timer, guarded by .env.prod and .ready-for-deploy.' \
    'Configure the private .env.prod and secure the initial admin before creating .ready-for-deploy.' \
    'Use production project cinezo-prod; no published ports. Keep dev project names and volumes separate.' \
    'Keep the machine powered on; review automatic suspend and restart settings yourself.' \
    'SSH, firewall, user shells and sleep settings were not changed. Docker group membership grants root-equivalent access.'
if "$ai_local"; then
    printf '%s\n' 'GPU check passed. Build cinezo-assistant-gpu:local once, then set COMPOSE_PROFILES=ai-local and the local assistant URL in .env.prod.'
fi
