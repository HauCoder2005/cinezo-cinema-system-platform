# Cinezo trên máy Ubuntu tại nhà — 20/12/2026

Runbook cho Ubuntu 22.04/24.04, Docker Engine rootful + Compose plugin + Buildx đã cài. Web hỗ trợ x86_64 và arm64 cùng một Compose/index GHCR; Oracle vẫn dùng [runbook riêng](2026-12-18-oracle-deploy.md). RTX 5050 8 GB chỉ cần khi chọn AI local. Các bước dưới đây do người vận hành chạy; chưa triển khai hoặc kiểm GPU/Funnel thật từ sandbox.

## Khác với Oracle

| Mục | Máy nhà | Oracle |
|---|---|---|
| Image web | Index GHCR tự chọn linux/amd64 trên x86_64 | Cùng index, linux/arm64 |
| Bootstrap | Docker có sẵn; tạo system user deploy, cài file/timer | Script Oracle có cài Docker và cấu hình SSH |
| AI | Modal hoặc profile ai-local | Modal, không bật ai-local |
| Uptime | Phụ thuộc điện, Internet, suspend, máy được bật | Phụ thuộc VM/provider |
| Public | Tailscale Funnel, không domain/port forwarding | Như máy nhà |

Funnel DNS trỏ về relay công khai của Tailscale, relay chuyển kết nối qua đường hầm tới node. Khách truy cập web không kết nối trực tiếp tới IP WAN nhà bạn; không cần mở cổng router, kể cả sau CGNAT. Đây không phải bảo đảm ẩn danh với Tailscale/ISP hoặc che IP đã lộ qua dịch vụ khác. Chỉ HTTPS, port Funnel 443/8443/10000; cấu hình này dùng 443. Có giới hạn băng thông, DNS có thể mất tới 10 phút. Dùng cho demo cá nhân phi thương mại, theo điều kiện gói hiện hành. Nguồn: [Tailscale Funnel](https://tailscale.com/docs/features/tailscale-funnel).

Docker project luôn là `cinezo-prod`, không publish cổng host. Giữ project dev khác tên; không dùng lại volumes dev. Không chạy `down -v` hoặc prune để triển khai. Giữ khoảng 4 GB RAM cho hệ điều hành sau hạn mức web ~3.1 GB + AI 8 GB; VRAM là ngân sách riêng. Đóng workload nặng/GPU dev khi cần bằng quyết định của bạn. Hạn mức không thay thế đo RAM/VRAM và latency thật.

## 1. Chuẩn bị và bootstrap

Kiểm Docker, Compose, Buildx hiện có. Cần thêm Python 3, python3-bcrypt, logrotate, util-linux; nếu thiếu, cài các gói này trước. Bootstrap chỉ kiểm điều kiện, không cài/restart Docker hay sửa SSH, firewall, shell, sleep, stack/volume dev. GPU local cần driver NVIDIA và [NVIDIA Container Toolkit](https://docs.nvidia.com/datacenter/cloud-native/container-toolkit/latest/install-guide.html); tự review việc cấu hình runtime vì restart Docker có thể ảnh hưởng stack dev.

Từ repo đã clone trên máy nhà:

```sh
cd /data/projects/cinezo-cinema-platform/cinezo-cinema-platform-devops
docker info >/dev/null
docker compose version
docker buildx version
sudo bash deploy/2026-12-20-bootstrap-home.sh
```

Nếu dùng GPU local, thay lệnh cuối bằng `sudo bash deploy/2026-12-20-bootstrap-home.sh --ai-local`. Nó chạy container tạm `ubuntu:24.04 nvidia-smi` với `--gpus all` để kiểm toolkit (cần tải image nếu chưa có), không chạy inference. Không chạy bootstrap Oracle trên máy nhà.

User `deploy` mới là system user; không đổi shell hoặc SSH key của user hiện có, không cần đăng nhập SSH bằng deploy. Chạy tác vụ bằng `sudo -u deploy`. Group docker có quyền tương đương root. Timer 2 phút được bật nhưng có hai guard `.env.prod` và `.ready-for-deploy`. Không tạo marker trước khi bảo vệ admin. Nếu cập nhật máy đang vận hành, dừng timer trong cửa sổ bảo trì trước khi cài script/config; bootstrap lấy deploy lock, không ghi đè env/state/backups.

## 2. File env riêng và chọn nơi chạy AI

Sinh file trên máy của bạn, ngoài repo; generator không in secret:

```sh
bash deploy/2026-12-18-generate-env-prod.sh
editor ~/cinezo-secrets/.env.prod
sudo install -o deploy -g deploy -m 0600 ~/cinezo-secrets/.env.prod /opt/cinezo/.env.prod
```

Điền TS_AUTHKEY tagged `tag:cinezo`, không ephemeral; PUBLIC_BASE_URL phải khớp DNSName thực, IMAGE_TAG là SHA đã có index đủ hai kiến trúc. Điền VNPay sandbox, giữ PAYMENT_ALLOW_LIVE=false; OAuth/MoMo test/Resend tùy chọn. Không in `compose config` đã resolve, chỉ dùng `config --quiet`. Không source file env vào shell hoặc đưa token vào command line/chat/Git. Nếu sửa env local sau bước đăng ký node, cài lại file 600 trước chạy app; không sinh lại ba secret cho DB đang chạy.

| Biến | Modal | GPU local |
|---|---|---|
| COMPOSE_PROFILES | Để trống | ai-local |
| CINEZO_ASSISTANT_BASE_URL | URL ASGI HTTPS Modal | http://assistant:8000 |
| CINEZO_ASSISTANT_INTERNAL_TOKEN | Khớp Secret cinezo-assistant | Cùng token của backend; Compose truyền cho AI |
| CINEZO_ASSISTANT_HF_CACHE_DIR | Không dùng | Đường dẫn tuyệt đối HF cache chứa thư mục hub |
| CINEZO_ASSISTANT_ADAPTER_HOST_DIR | Không dùng | Đường dẫn tuyệt đối chứa checkpoint-145 |

Hai biến đường dẫn cũng dùng cho `assistant-gpu` trong Compose dev; default dev vẫn là cache/model trong HOME. Production default dưới `/opt/cinezo/models`; hãy thay bằng cache/adapter thật đã tải trên máy. Không dùng `~` trong giá trị env. Backend nhận timeout 170s như trước.

Với Modal, đồng bộ Secret từ env bằng helper hiện có trên máy có Modal CLI: `bash deploy/2026-12-18-modal-secret-from-env.sh ~/cinezo-secrets/.env.prod`, sau đó deploy theo [CI/CD](2026-12-18-cicd.md). AI trên Modal gọi backend qua `{PUBLIC_BASE_URL}`; local dùng nội bộ `http://backend:8080`, không phụ thuộc Funnel để gọi tool. Đổi URL backend trong Secret Modal và callbacks khi đổi hostname; không cần gửi secret thanh toán/DB sang Modal.

## 3. Đăng ký node trước khi công khai web

Theo phần Tailscale trong [runbook Oracle](2026-12-18-oracle-deploy.md): tài khoản Personal, MagicDNS + HTTPS, policy cho tag:cinezo có nodeAttrs funnel, auth key tagged không ephemeral. Bootstrap không cài Tailscale lên host. Node/state nằm trong container/volume `cinezo-prod_tailscale_state`.

Chưa tạo marker hoặc bật Funnel. Đăng ký tạm mà không nạp Serve config:

```sh
sudo -u deploy bash -euo pipefail <<'SH'
cd /opt/cinezo
docker compose --env-file .env.prod -f compose.prod.yaml config --quiet
docker compose --env-file .env.prod -f compose.prod.yaml run -d --no-deps --name cinezo-tailnet-register -e TS_SERVE_CONFIG= tailscale
docker exec cinezo-tailnet-register tailscale status
docker exec cinezo-tailnet-register tailscale status --json | python3 -c 'import json,sys; print("https://"+json.load(sys.stdin)["Self"]["DNSName"].rstrip("."))'
docker stop cinezo-tailnet-register
docker rm cinezo-tailnet-register
SH
```

Nếu chưa Running, chờ duyệt thiết bị/kiểm key rồi mới tiếp tục. Ghi URL thật vào env và GitHub repository variable PUBLIC_BASE_URL; build lại frontend vì public origin được nhúng lúc build. Tên dự kiến `https://cinezo.<tailnet>.ts.net` có thể được gắn hậu tố nếu node cũ còn tồn tại. Không clone state hoặc chạy hai máy cùng identity. Khi chuyển từ Oracle, dừng connector/timer cũ và quản lý node cũ có chủ đích; không xóa volume DB/upload. Dùng URL thật để cập nhật callback Google/Facebook/VNPay/MoMo theo bảng trong runbook Oracle. Không bật node đăng ký nếu state đã có cấu hình Funnel cũ mà chưa review.

## 4. Build AI local một lần (bỏ qua nếu dùng Modal)

Chạy từ root repo trên máy RTX 5050 x86_64, không chạy từ `/opt/cinezo` chỉ chứa deployment files:

```sh
docker build -f cinezo-cinema-platform-ai/deploy/Dockerfile.gpu -t cinezo-assistant-gpu:local cinezo-cinema-platform-ai
```

Image không chứa weights. Cache HF phải có snapshot base đúng revision trong `deploy/2026-12-18-release-rc9.json` cùng hai file adapter đúng SHA256. Dùng manifest/snapshot serving hiện có, không train lại. Đảm bảo UID 1000 trong container đọc được hai bind mounts; không chmod rộng cả HOME. Weights mount read-only, root filesystem read-only, trace metadata ở volume riêng; HF_HUB_OFFLINE=1 và chỉ mạng internal application. Health yêu cầu internal token. Image mặc định dev vẫn nghe 8090; profile prod đặt CINEZO_ASSISTANT_PORT=8000. Precision qlora (4-bit NF4) vì RC9 chỉ eval 4-bit. GPU image này chưa xác minh trên arm64/GPU khác; Oracle arm64 tiếp tục dùng Modal.

Sau khi env có profile/đường dẫn/URL local, khởi động AI trước, cho phép cold load lâu hơn lần deploy web thông thường:

```sh
sudo -u deploy bash -euo pipefail <<'SH'
cd /opt/cinezo
docker compose --env-file .env.prod -f compose.prod.yaml up -d --no-deps --no-build --pull never --wait --wait-timeout 600 assistant
SH
```

Nếu thiếu snapshot/hash sai/driver lỗi/OOM thì sửa trước khi bật web; không cho tải weights qua mạng để che lỗi offline. AI có hạn mức RAM 8 GB, GPU count 1. Cần đo trên RTX 5050 thật; `nvidia-smi` thành công chưa chứng minh QLoRA/model hoạt động.

## 5. Deploy đầu tiên và bảo vệ admin

Không mở Funnel trước khi đổi tài khoản seed. Chạy dưới deploy; `IMAGE_TAG` trong env phải chỉ SHA index đã build thành công:

```sh
sudo -u deploy bash -euo pipefail <<'SH'
cd /opt/cinezo
docker compose --env-file .env.prod -f compose.prod.yaml up -d --wait --wait-timeout 180 postgres
bash deploy/backup_postgres.sh
docker compose --env-file .env.prod -f compose.prod.yaml pull backend frontend tailscale
docker compose --env-file .env.prod -f compose.prod.yaml up -d --no-deps --pull never --no-build --wait --wait-timeout 180 backend frontend
bash deploy/2026-12-18-secure-initial-admin.sh
docker compose --env-file .env.prod -f compose.prod.yaml up -d --no-deps --pull never --no-build --wait --wait-timeout 180 backend frontend
docker compose --env-file .env.prod -f compose.prod.yaml exec -T postgres psql -U cinezo -d cinezo -c 'SELECT version, success FROM flyway_schema_history ORDER BY installed_rank;'
docker compose --env-file .env.prod -f compose.prod.yaml exec -T postgres psql -U cinezo -d cinezo -c 'SELECT COUNT(*) FROM "user" WHERE email = '\''admin@gmail.com'\'';'
SH
```

Script admin đọc email/mật khẩu qua TTY, đổi seed bằng BCrypt, không ghi password/hash ra file. Chỉ dùng cho DB mới; DB restore dùng tài khoản quản trị đã quản lý. Chỉ tiếp tục khi không còn seed email (count=0), migration đều success và health đạt. Backup đã chạy trước migration đầu tiên. Sau đó cho phép timer/pull engine bật Funnel:

```sh
sudo -u deploy bash -euo pipefail <<'SH'
cd /opt/cinezo
touch .ready-for-deploy
deploy/pull-deploy.sh
deploy/pull-deploy.sh status
docker compose --env-file .env.prod -f compose.prod.yaml exec -T tailscale tailscale funnel status
SH
```

Kiểm từ mạng ngoài tailnet: login/refresh/logout/CSRF, phim/ảnh media, đặt vé với thẻ test, callback trả đúng HTTPS và banner sandbox. Test Zobot CLIENT/STAFF/MANAGER/ADMIN, phạm vi rạp và tra đơn. Không dùng thẻ ngân hàng thật. Kiểm `docker stats`, VRAM và inference sau cold start. Dừng timer/ingress để điều tra nếu migration hoặc scope có lỗi.

## 6. Pull CD, rollback và backup ngoài máy

Timer chỉ so digest backend/frontend của main, cùng revision và đúng host (x86_64→linux/amd64; aarch64→linux/arm64). Có thể override bước kiểm registry bằng biến môi trường `CINEZO_PLATFORM=linux/amd64` hoặc linux/arm64 cho lệnh pull; không bật giả lập CPU. Không cần override trên hai host hỗ trợ. Có file lock, journal và rollback như Oracle. Backup luôn hoàn tất trước pull/chạy app mới. Dừng tailscale/backend/frontend trong lúc cập nhật; không dừng assistant.

Khi ai-local active (kể cả đọc từ .env.prod), `up --pull never --no-build` đưa assistant vào desired state và chờ health cùng dịch vụ khác, tối đa 180s. Compose giữ nguyên container AI nếu image/config không đổi; không force-recreate. Ngay cả web digest không đổi, engine có thể khởi động lại assistant đang dừng. Chỉ pull backend/frontend, không pull/build AI. Thay image/model local là thao tác bảo trì riêng, có thể cần `up -d --force-recreate --no-deps --pull never assistant` sau khi review, không xảy ra mỗi lần web update.

```sh
sudo -u deploy /opt/cinezo/deploy/pull-deploy.sh status
sudo -u deploy /opt/cinezo/deploy/pull-deploy.sh deploy <40-character-sha>
sudo -u deploy /opt/cinezo/deploy/pull-deploy.sh rollback
```

Deploy SHA/rollback pause auto bằng state/auto.disabled. Bỏ pause có chủ đích khi muốn theo main lại. Đổi config/env không tự áp vào backend khi digest web không đổi; recreate có kiểm soát (không force-recreate AI khi không cần). Rollback image không rollback schema, adapter hoặc dữ liệu; kiểm migration tương thích. Tham khảo quy trình restore PostgreSQL/upload và logrotate trong runbook Oracle; không trộn dump/volume production vào dev.

pg_dump custom nén giữ 7 bản trong `/opt/cinezo/backups`; timer chỉ backup khi deploy, không thay lịch backup định kỳ riêng. Trước bảo trì chủ động chạy `sudo -u deploy /opt/cinezo/deploy/backup_postgres.sh`. Sao chép cả backup DB, backend uploads, env được bảo vệ và state cần phục hồi **ra thiết bị/máy khác**, mã hóa và giới hạn quyền, không Git. Ví dụ từ máy backup riêng:

```sh
rsync -av --chmod=D700,F600 operator@HOME_SERVER:/path/to/private-backup-export/ ~/cinezo-offsite/
```

Tự tạo private-backup-export có ACL/quyền chỉ cho user backup hiện có, dùng SSH key đang quản lý; system user deploy không được bootstrap cấp SSH. Không in/copy env vào logs. Định kỳ thử `pg_restore --list`, restore vào PostgreSQL tạm riêng và xác minh ảnh/đơn/phân quyền. Có backup trên cùng NVMe không giúp khi ổ hỏng hoặc mất máy. Giữ trạng thái tailnet an toàn; không bật cùng identity trên hai máy khi thử phục hồi.

## 7. Uptime và bảo trì

Máy phải bật, không suspend, Internet ổn định; mất điện/WAN hoặc reboot làm demo gián đoạn. Tự chọn chỉnh suspend và tự khởi động sau mất điện trong hệ điều hành/BIOS; bootstrap chỉ nhắc, không thay chúng. Cân nhắc UPS và lịch sao lưu trước tắt máy. Docker/systemd phải tự lên sau reboot; kiểm timer, health và Funnel sau reboot. NVIDIA có lưu ý cgroup/systemd daemon-reload có thể làm mất quyền GPU của container: kiểm lại GPU sau bootstrap/bảo trì, tự lên lịch restart workload nếu gặp lỗi, script không restart stack dev.

Muốn dùng domain riêng sau này: đổi PUBLIC_BASE_URL, build frontend, cập nhật callbacks/Modal Secret và chuyển connector sang Cloudflare Tunnel theo kế hoạch riêng. Không cần thay business logic hoặc mở DB/AI ra Internet. Các kiểm thử cấu hình/mocks trong repo không chứng minh multi-arch registry, Funnel hoặc inference đã chạy thật.

## 8. Kiểm tra trong sandbox

Chạy unit DevOps từ module này: `python3 -m unittest discover -s tests -p 'test_2026_12_*.py' -v`: **36 tests đạt**. Compose kiểm `docker compose -f compose.prod.yaml --env-file .env.prod.example config --quiet` hai lần: COMPOSE_PROFILES để trống và ai-local, với toàn bộ biến bắt buộc là giá trị giả được truyền qua environment; không đọc env thật. `bash -n` cho mọi deploy/*.sh và `git diff --check` đạt. Ba workflow parse YAML và 27 khối shell trong workflow qua bash -n; đây chỉ là kiểm tra syntax.

AI `.venv/bin/ruff check .`, `.venv/bin/ruff format --check .` và `.venv/bin/mypy` đạt. `HF_HUB_OFFLINE=1 TRANSFORMERS_OFFLINE=1 .venv/bin/pytest -q --deselect tests/test_2026_12_15_assistant_service.py::test_api`: **396 passed, 1 deselected**, gồm ba ca mới kiểm entrypoint/manifest. Chạy toàn bộ suite bị timeout; chạy riêng test_api cũng timeout tại Starlette TestClient.__enter__, chưa xác minh test này trong sandbox. Không sửa hoặc thêm skip vào test cũ.

`actionlint .github/workflows/*.yml` chưa chạy được: binary không có, tải từ GitHub bị lỗi DNS. YAML các workflow parse được nhưng không thay thế actionlint. `docker run --rm -v "$PWD:/mnt:ro" koalaman/shellcheck:v0.10.0 cinezo-cinema-platform-devops/deploy/*.sh` (từ root repo) bị từ chối quyền Docker socket; cần chạy lại hai kiểm tra này trên máy có công cụ/quyền Docker. Không chạy bootstrap, đăng ký tailnet, build/push/deploy image hoặc inference GPU thật trong sandbox; các bước đó cần kiểm trên máy đích.

## 9. Observability Zobot — 22/12/2026

Profile `monitoring` bật Prometheus (localhost:9090) và Grafana (localhost:3002), giới hạn RAM thêm 384 + 256 MB, dữ liệu Prometheus giữ tối đa 7 ngày/1 GB. Profile `ai-local` thêm GPU exporter 2.2.0 trên mạng nội bộ, không publish port. Không thêm bất kỳ handler Funnel nào cho AI/metrics/Grafana/Prometheus. Máy Oracle dùng Modal có thể chỉ bật monitoring để xem backend; scrape AI/GPU sẽ DOWN vì không có assistant local, không tự scrape URL Modal công khai.

Trong file env riêng, đặt `COMPOSE_PROFILES=ai-local,monitoring` nếu dùng AI local; hoặc `monitoring` nếu dùng Modal. Điền `GRAFANA_ADMIN_PASSWORD` mạnh, không để trống; anonymous và sign-up đều tắt. Grafana nhận password qua Compose secret từ biến env này, không ghi password vào YAML. File credential cho Prometheus chỉ chứa đúng CINEZO_ASSISTANT_INTERNAL_TOKEN, khớp backend/AI, đường dẫn qua CINEZO_ASSISTANT_METRICS_TOKEN_FILE. Không đặt file credential trong repo hoặc thư mục monitoring được mount.

Tạo credential bằng lệnh sau **trên máy đích**, không in token. Ví dụ này dành cho token hex do generator hiện có sinh, và Prometheus UID/GID 65534:

```sh
sudo python3 - <<'PY'
import grp
import os
import re
from pathlib import Path
lines = Path('/opt/cinezo/.env.prod').read_text().splitlines()
value = next(line.split('=', 1)[1].strip().strip('\"\x27') for line in lines if line.startswith('CINEZO_ASSISTANT_INTERNAL_TOKEN='))
if not re.fullmatch(r'[0-9a-fA-F]{64}', value):
    raise SystemExit('Expected the generated hex internal token; provision a credential file privately for other token formats.')
folder = Path('/opt/cinezo/secrets')
folder.mkdir(mode=0o710, exist_ok=True)
os.chown(folder, 0, grp.getgrnam('deploy').gr_gid)
os.chmod(folder, 0o710)
path = folder / 'assistant-metrics-token'
fd = os.open(path, os.O_WRONLY | os.O_CREAT | os.O_TRUNC | os.O_NOFOLLOW, 0o600)
with os.fdopen(fd, 'w') as stream:
    stream.write(value + '\n')
os.chown(path, 0, 65534)
os.chmod(path, 0o640)
PY
sudo -u deploy bash -euo pipefail <<'SH'
cd /opt/cinezo
docker compose --env-file .env.prod -f compose.prod.yaml config --quiet
docker compose --env-file .env.prod -f compose.prod.yaml pull prometheus grafana
docker compose --env-file .env.prod -f compose.prod.yaml up -d prometheus grafana
SH
```

Với ai-local, chạy thêm `docker compose --env-file .env.prod -f compose.prod.yaml up -d gpu-exporter` tại /opt/cinezo dưới deploy (image được pull khi chưa có). Rebuild image AI một lần để có prometheus-client mới rồi recreate assistant có chủ đích; timer web vẫn không rebuild/pull AI. Khi token đổi, cập nhật file credential và restart Prometheus để bind mount nhận file mới; không log file hoặc dùng token trực tiếp trong curl argv. Cài lại thư mục monitoring từ repo nếu máy đã bootstrap trước lần cập nhật này. Pull CD chỉ cập nhật image web, không cập nhật dashboard/config monitoring tự động.

Mở http://127.0.0.1:3002 trên máy chủ, đăng nhập admin bằng password riêng, dashboard **Cinezo / Cinezo Zobot**. Từ máy khác dùng SSH với tài khoản quản trị hiện có:

```sh
ssh -N -L 3002:127.0.0.1:3002 operator@HOME_SERVER
```

Sau đó mở localhost:3002 trên máy đó; không port-forward Grafana trên router hoặc đưa vào Funnel. Prometheus Targets tại localhost:9090 phải UP cho backend, assistant và GPU khi bật AI local. Histogram backend HTTP được bật qua env Compose, cần recreate backend lần đầu để panel p50/p95 có bucket. Dữ liệu GPU phụ thuộc driver/exporter thật, cần đối chiếu nvidia-smi trên máy đích.

Nhãn AI chỉ gồm role/agent/outcome/tool/guard/status hữu hạn (histogram có thêm le). Không có user id, câu hỏi, booking code, branch id, email hoặc token. Tên tool/guard bất kỳ được gom unknown/other. GPU scrape chỉ giữ VRAM/utilization/temperature, bỏ process/PID metrics. Trace và metrics là hai luồng riêng; trace_content vẫn false ở production. Một Uvicorn worker cho một model; counters reset khi process/container khởi động lại. generation latency gồm thời gian chờ khóa model; tokens/s tính từ token ID thực, không ước lượng theo ký tự. inflight/request duration bao trùm xử lý assistant và ghi trace; HTTP auth/validation 401/422 trước khi gọi assistant không tính là chat request.

Compose dev dùng cùng scrape config: bật `ai-local,monitoring` (hoặc gpu cho assistant riêng), đặt CINEZO_ASSISTANT_BASE_URL=http://assistant:8000 khi backend gọi GPU container. Alias assistant có trên mạng monitoring, port AI không còn publish ở dev. Nếu chạy AI bằng CLI trên host thì giữ cấu hình URL host riêng; scrape này dành cho container local.

Kiểm chứng cập nhật 22/12: AI Ruff/format/mypy đạt; pytest offline **404 passed, 1 deselected** (test_api cũ vẫn treo ở Starlette TestClient, chạy full timeout, không thêm skip vào source). DevOps unittest **40 passed**, gồm ma trận bốn profile production và Compose dev AI local; config --quiet production đạt none / ai-local / monitoring / ai-local,monitoring. Chưa chạy exporter/scrape/Grafana thật vì sandbox không có quyền Docker socket. Cần rebuild AI, cài credential file và kiểm Targets/GPU trên máy đích; các test mocks không thay thế kiểm tra runtime đó.

## Public exposure hardening

Bổ sung 23/12/2026. Frontend phát `nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `X-Frame-Options: DENY`, `Permissions-Policy` tắt camera/microphone/geolocation và HSTS một năm gồm subdomain; chưa bật CSP. Backend prod tắt Springdoc api-docs và Swagger UI; các đường dẫn trả 404.

Prometheus/Grafana nối cả `application` (internal, để scrape) và network `monitoring` riêng **không internal** để Docker publish loopback hoạt động. Chỉ publish `127.0.0.1:9090` và `127.0.0.1:3002`; không thêm vào Tailscale Funnel. Assistant và GPU exporter chỉ ở `application`, không publish port. Truy cập dashboard qua SSH tunnel nếu cần; giữ Grafana authentication bật.

Backend rate-limit giữ bộ nhớ tại từng JVM, tối đa 20.000 khóa sống, hết hạn theo cửa sổ; khi hết chỗ sẽ từ chối 429, không xóa quota còn sống để nhận khóa mới. Cấu hình bằng `app.rate-limit.*` / `APP_RATE_LIMIT_*`: login 10/phút; register/forgot 5/10 phút; refresh 30/phút; API khác 120/phút/IP; assistant 20/phút/IP và 6/phút + 60/ngày/người dùng; bản nháp marketing 10/giờ/người dùng. Quota không cộng dồn giữa replica; cần shared storage trước khi mở rộng nhiều replica và muốn quota toàn cụm. Payment IPN/return không đi qua quota này.

Chỉ profile `prod` tin **địa chỉ ngoài cùng bên phải** của `X-Forwarded-For`. Ingress phải append IP nó quan sát, không chuyển nguyên một header do client tự đặt; backend không được mở trực tiếp ra Internet. Header nhiều dòng lấy giá trị cuối cùng của dòng cuối, địa chỉ không hợp lệ dùng remote address. Ngoài prod bỏ qua giá trị header và dùng remote address. Request không có XFF được coi là nội bộ Docker/SSR, không dùng chung quota IP; quota người dùng vẫn luôn áp dụng. Không log body, mật khẩu hoặc token. Cửa sổ bắt đầu từ request đầu tiên, `Retry-After` là số giây còn lại, phản hồi 429 là JSON.

Kiểm tra sau deploy (chỉ chạy với host do mình quản lý; không gửi thông tin đăng nhập thật):

```bash
# PUBLIC_BASE_URL là origin HTTPS của hệ thống đã triển khai.
curl -sSI "$PUBLIC_BASE_URL/login"
# Phải có năm header nêu trên, không có CSP.
for path in /api/v2/cinezo/openapi /api/v2/cinezo/swagger /swagger-ui/index.html /v3/api-docs; do
  curl -s -o /dev/null -w '%{http_code}\n' "$PUBLIC_BASE_URL$path"
done
# Mỗi đường dẫn phải trả 404.
curl -s -o /dev/null -w '%{http_code}\n' http://127.0.0.1:9090/-/ready
curl -s -o /dev/null -w '%{http_code}\n' http://127.0.0.1:3002/api/health
# Chỉ có thể truy cập các cổng monitoring từ host/SSH tunnel.
docker compose -f compose.prod.yaml --profile ai-local --profile monitoring ps
# Assistant, GPU exporter, backend, frontend và PostgreSQL không có published ports.
for index in $(seq 1 11); do
  curl -s -o /dev/null -w '%{http_code}\n' -H "X-Forwarded-For: 198.51.100.$index" \
    -H 'Content-Type: application/json' -d '{}' "$PUBLIC_BASE_URL/api/auth/login"
done
# Validation có thể trả 400; request thứ 11 phải 429 dù client đổi giá trị XFF bên trái.
curl -si -H 'Content-Type: application/json' -d '{}' "$PUBLIC_BASE_URL/api/auth/login"
# 429 có Retry-After và body JSON. Không in password/token thật khi kiểm tra quota assistant.
```

Đã kiểm Compose config ở bốn tổ hợp không profile / ai-local / monitoring / cả hai bằng fixture cấu hình giả. Chưa khởi chạy Docker/GPU hoặc thực hiện những curl kiểm tra deployment trên máy production trong change set này.
