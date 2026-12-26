#!/usr/bin/env bash
set -euo pipefail
test "$(id -u)" -eq 0 || { printf '%s\n' 'Run with sudo on the target Oracle VM.' >&2; exit 1; }
test "$(dpkg --print-architecture)" = arm64
grep -qx 'ID=ubuntu' /etc/os-release
grep -qx 'VERSION_ID="24.04"' /etc/os-release
source_root="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)"
login_user="${SUDO_USER:-ubuntu}"
login_home="$(getent passwd "$login_user" | cut -d: -f6)"
public_keys="${CINEZO_SSH_AUTHORIZED_KEYS:-$login_home/.ssh/authorized_keys}"
test -s "$public_keys" || { printf '%s\n' 'A working SSH public key is required before password login can be disabled.' >&2; exit 1; }
apt-get update
apt-get install -y ca-certificates curl gnupg git python3 python3-bcrypt logrotate util-linux
install -m 0755 -d /etc/apt/keyrings
curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
chmod a+r /etc/apt/keyrings/docker.asc
printf '%s\n' 'deb [arch=arm64 signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/ubuntu noble stable' > /etc/apt/sources.list.d/docker.list
apt-get update
apt-get install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
systemctl enable --now docker
if ! id deploy > /dev/null 2>&1; then
    useradd --create-home --shell /bin/bash deploy
fi
usermod -aG docker deploy
install -d -o deploy -g deploy -m 0700 /home/deploy/.ssh
if test "$public_keys" != /home/deploy/.ssh/authorized_keys; then
    install -o deploy -g deploy -m 0600 "$public_keys" /home/deploy/.ssh/authorized_keys
fi
install -d -o deploy -g deploy -m 0750 /opt/cinezo /opt/cinezo/deploy
install -d -o deploy -g deploy -m 0700 /opt/cinezo/state /opt/cinezo/backups
install -o deploy -g deploy -m 0640 "$source_root/compose.prod.yaml" "$source_root/.env.prod.example" /opt/cinezo/
install -o deploy -g deploy -m 0750 "$source_root"/deploy/*.sh /opt/cinezo/deploy/
install -o deploy -g deploy -m 0640 "$source_root"/deploy/*.py /opt/cinezo/deploy/
install -o deploy -g deploy -m 0640 "$source_root/deploy/2026-12-18-tailscale-serve.json" /opt/cinezo/deploy/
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
printf '%s\n' 'PasswordAuthentication no' 'KbdInteractiveAuthentication no' 'PermitRootLogin no' > /etc/ssh/sshd_config.d/00-cinezo-key-only.conf
/usr/sbin/sshd -t
systemctl reload ssh
systemctl daemon-reload
systemctl enable --now cinezo-pull.timer
printf '%s\n' 'Installed. Configure /opt/cinezo/.env.prod, secure the initial admin, then create .ready-for-deploy. Test deploy SSH in another session before closing this one.'
