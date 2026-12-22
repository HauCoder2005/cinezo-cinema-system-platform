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
