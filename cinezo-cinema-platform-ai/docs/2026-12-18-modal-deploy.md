# RC9 serving — Modal L4 và GPU local dự phòng

Ngày 18/12/2026. Tất cả phần bên dưới là code/lệnh chuẩn bị. **Chưa chạy modal deploy, chưa tạo Secret/Volume hoặc xác minh endpoint Modal.** Docker local chưa build/chạy GPU vì sandbox không có quyền Docker socket. Không có chi phí Modal phát sinh từ lượt chuẩn bị này.

## 1. Snapshot và bản kê trước khi triển khai

Từ module AI:

```sh
python3 deploy/export_serving_contract.py
python3 deploy/write_release_manifest.py
uv lock --check
```

Snapshot chung: configs/serving/2026-12-18-rc9-serving-contract.json, chỉ gồm tools customer/business và hai template system prompt RC9; không có messages/sample train. Runtime đọc qua CINEZO_ASSISTANT_SERVING_CONTRACT; mặc định là snapshot trên. Không cần mount module Data cho executor backend. Test so khớp RC9 khi dataset có mặt, skip khi thiếu.

Bản kê docs/2026-12-18-release-rc9.md và JSON deploy/2026-12-18-release-rc9.json ghi revision base đọc từ HF cache, SHA-256 adapter/snapshot/uv.lock/source, git HEAD và generation greedy, max_new_tokens 256. Working tree chưa commit nên source_sha256 cũng được ghi để không nhầm HEAD là toàn bộ code phát hành. Giá trị không đọc được ghi “chưa xác minh”; serving_runtime từ chối artifact sai hash/revision thiếu. Rerun bản kê sau mọi thay đổi source/config/lock. Không rerun export snapshot để tự thay schema khi chưa chủ động tạo bản phát hành mới.

Nhóm serve hiện bao gồm inference runtime (torch cu128, transformers, peft, bitsandbytes, accelerate). train dùng chung inference, bổ sung trl. Tất cả phiên bản package khóa cũ giữ nguyên; image local dùng uv sync --locked --no-default-groups --group serve --no-install-project. Modal export requirements có hash từ cùng lock/nhóm serve rồi uv pip install --system --require-hashes, để dependency nằm trong interpreter phục vụ ASGI. Không tải hoặc train model khi viết các file này.

## 2. Modal — lệnh theo thứ tự

Cài CLI trên máy vận hành (không nằm trong nhóm serve):

```sh
uv tool install modal
modal setup
```

Chuẩn bị token nội bộ bằng biến môi trường CINEZO_ASSISTANT_INTERNAL_TOKEN, giữ cùng giá trị backend đang dùng. Chuẩn bị CINEZO_ASSISTANT_BACKEND_URL là HTTPS backend mà Modal truy cập được; localhost/127.0.0.1 của máy bạn không truy cập được từ Modal. Nginx/tunnel/public endpoint và scoped Bearer API phải được cấu hình trước. Không đưa token vào source hoặc file release.

```sh
modal secret create cinezo-assistant CINEZO_ASSISTANT_INTERNAL_TOKEN="$CINEZO_ASSISTANT_INTERNAL_TOKEN" CINEZO_ASSISTANT_BACKEND_URL="$CINEZO_ASSISTANT_BACKEND_URL" CINEZO_ASSISTANT_PRECISION="${CINEZO_ASSISTANT_PRECISION:-qlora}"
modal volume create cinezo-adapters
bash deploy/upload_adapter.sh
modal deploy deploy/modal_app.py
```

upload_adapter.sh mặc định lấy hai file trong ~/cinezo-models/2026-12-15-qwen35-4b-first-turn-lora/checkpoint-145; biến CINEZO_ASSISTANT_UPLOAD_ADAPTER_DIR cho phép chỉ rõ thư mục khác. Sau put vào /checkpoint-145 của Volume cinezo-adapters, script get về thư mục tạm và kiểm sha256sum. Không bật shell xtrace, không ghi token. Không tự force ghi đè artifact cũ; nếu file đã tồn tại, xác minh và tạo phiên bản/đường dẫn phù hợp trước khi chủ động thay thế.

Code Modal: L4, mặc định qlora (4-bit NF4, double quantization), max_containers=1, min_containers=0, scaledown_window=120, timeout=180, Secret cinezo-assistant, adapter từ Volume cinezo-adapters. **RC9 chỉ được eval ở 4-bit**, nên mặc định serving giữ cùng chế độ lượng tử hóa với train/eval RC9; chưa có kết quả eval RC9 ở bf16. Có thể chọn bf16 bằng `export CINEZO_ASSISTANT_PRECISION=bf16` trước lệnh tạo Secret ở trên, để biến này được gửi vào container qua Secret; runtime giữ nguyên giá trị đã cấu hình. Chỉ export trên máy CLI mà không truyền vào Secret không thay precision trên Modal. Bản kê environments.modal.precision ghi chế độ mặc định qlora; lần phát hành thực dùng bf16 cần ghi nhận override và eval riêng.

Base Qwen/Qwen3.5-4B tải ở image build theo revision cố định trong bản kê; **chỉ Modal image có base cache baked-in**, image Docker local không có trọng số. Một endpoint ASGI phục vụ cả /v1/chat, /health, /warmup. Lifespan nạp model; warmup xác nhận model đã nạp, không sinh một câu chat giả. Trace Modal chỉ lưu metadata (trace ID, role, route, số bước, thời gian...), không lưu câu hỏi/reply/messages/tool arguments hoặc nội dung model.

Sau khi CLI trả URL thực, đặt biến ASSISTANT_URL đúng URL đó:

```sh
curl --fail --max-time 180 -H "X-Cinezo-Internal-Token: $CINEZO_ASSISTANT_INTERNAL_TOKEN" "$ASSISTANT_URL/health"
curl --fail --max-time 180 -X POST -H "X-Cinezo-Internal-Token: $CINEZO_ASSISTANT_INTERNAL_TOKEN" "$ASSISTANT_URL/warmup"
```

Hai endpoint đều yêu cầu internal token; thiếu/sai trả 401. Không poll warmup liên tục vì sẽ giữ container hoạt động. Dừng app khi không dùng:

```sh
modal app stop cinezo-assistant-rc9
```

Function timeout 180 giây **không nâng trần HTTP Web Function**: tài liệu Modal hiện nêu trần HTTP 150 giây. Backend 170s và frontend 180s chỉ là ngân sách phía client, không bảo đảm Modal trả được sau 150 giây. Cold start quá lâu có thể vẫn lỗi; cần đo trên endpoint thật. Nguồn: https://modal.com/docs/guide/webhook-timeouts và https://modal.com/docs/guide/scale.

## 3. GPU local dự phòng

Yêu cầu Linux x86_64, NVIDIA driver tương thích CUDA 12.8 của wheel torch khóa, Docker + NVIDIA Container Toolkit, Compose hỗ trợ gpus (2.30+). Không có bằng chứng GPU runtime ở sandbox này. RTX 5050 8 GB và L4 trên Modal cùng mặc định qlora; bf16 là tùy chọn qua CINEZO_ASSISTANT_PRECISION. Load helper kiểm tra CUDA architecture trước khi nạp trọng số.

Cache host phải chứa revision đúng bản kê trong ~/.cache/huggingface/hub/models--Qwen--Qwen3.5-4B/snapshots. Adapter host phải có đúng checkpoint-145/hash. Không tự tải weights trong container; thiếu cache/adapter sai thì fail, không fallback sang revision main. Các mount HF cache và toàn bộ thư mục adapter là read-only, create_host_path=false. Runtime root filesystem read-only, cache Triton/CUDA và scratch ở /tmp, trace metadata ở named volume assistant_traces. Không mount Docker socket.

Từ module DevOps:

```sh
docker compose --profile gpu build assistant-gpu
docker compose --profile gpu up -d assistant-gpu
```

Profile gpu không tự bật khi chạy Compose mặc định. Service nối core network, AI gọi backend qua http://backend:8080. Port host chỉ 127.0.0.1:8090, có thể xung đột với AI process cũ — dừng process cũ trước khi dùng profile. Image multi-stage deploy/Dockerfile.gpu chỉ copy code, configs/snapshot, lock và bản kê. Dockerignore allowlist loại weights, .env, cache, venv, dataset. Không train hoặc đóng gói trọng số vào layer local.

Health từ host:

```sh
curl --fail -H "X-Cinezo-Internal-Token: $CINEZO_ASSISTANT_INTERNAL_TOKEN" http://127.0.0.1:8090/health
```

Same CINEZO_ASSISTANT_* controls: token, backend URL, precision, max steps/calls/new tokens, timezone, executor, trace policy và serving contract. Compose đặt đường dẫn mount adapter; serving_runtime chuyển base identifier thành đường dẫn snapshot HF đúng revision. Không chỉnh alias main để đổi bản base. Executor trong image dùng backend; mock cần CSV fixtures ngoài image, không phải cấu hình deploy này.

## 4. Chuyển backend chỉ bằng BASE_URL

Giữ nguyên token, API contract và backend source. Đã có default read timeout 170s và env CINEZO_ASSISTANT_READ_TIMEOUT; frontend request timeout 180s, sau 8s có câu “Zobot đang khởi động, lần đầu có thể mất tới 1–2 phút.”. Đây là thông báo chờ, không phải xác nhận đang cold start.

| Backend chạy ở đâu | Modal | assistant-gpu local |
|---|---|---|
| Docker Compose | URL ASGI HTTPS thực của Modal | http://assistant-gpu:8090 |
| JVM trên host | URL ASGI HTTPS thực của Modal | http://127.0.0.1:8090 |

Ví dụ backend trong Compose, từ module DevOps:

```sh
CINEZO_ASSISTANT_BASE_URL="$ASSISTANT_URL" docker compose up -d --no-deps --force-recreate backend
CINEZO_ASSISTANT_BASE_URL=http://assistant-gpu:8090 docker compose up -d --no-deps --force-recreate backend
```

Chỉ chạy một lệnh phù hợp với môi trường muốn chọn. assistant-gpu phải được bật trước khi chuyển về local. Không dùng host.docker.internal:8090 cho port local chỉ bind loopback; dùng service DNS trong core network. Healthcheck container không chứa token trong command literal, nó đọc biến môi trường lúc chạy. Không tự failover hoặc tự deploy Modal từ backend.

## 5. Chi phí và credit

Theo thông tin tài khoản bạn cung cấp: tài khoản không thẻ chỉ có **5 USD credit/tháng**; điều kiện tài khoản thực chưa được xác minh trong workspace này. Không coi 5 USD là chính sách chung đã được kiểm chứng. Tại ngày tra cứu, trang pricing chính thức quảng bá Starter 30 USD compute/tháng, còn Billing nêu cần phương thức thanh toán. Nếu tài khoản bạn có điều kiện khác, chỉ dashboard/workspace của bạn mới xác nhận được khả năng deploy và số credit còn lại.

Trước khi chạy các lệnh Modal, mở Dashboard → Settings → Usage & Billing, kiểm credit/usage, đặt spend budget phù hợp; xem App metrics/logs để biết GPU-active time. max_containers=1 giới hạn số container, không phải trần tiền. scaledown_window=120 có thể giữ GPU sau request cuối; health/warmup cũng có thể kích hoạt/giữ container. Dừng app khi kết thúc demo. Không có thao tác tài chính/remote nào đã được thực hiện ở lượt này.

Nguồn chính thức kiểm tra 18/12/2026: https://modal.com/pricing, https://modal.com/docs/guide/billing, https://modal.com/docs/guide/secrets, https://modal.com/docs/guide/volumes. Docker/uv: https://docs.docker.com/compose/how-tos/gpu-support/ và https://docs.astral.sh/uv/guides/integration/docker/.

## 6. Bàn giao và kiểm tra trong sandbox

Các file thuộc lần chuẩn bị này:

| Module | File |
|---|---|
| AI snapshot/runtime | configs/serving/2026-12-18-rc9-serving-contract.json; src/cinezo_ai/assistant/{settings,prompt,app,orchestrator,guards}.py |
| AI dependencies | pyproject.toml; uv.lock |
| AI triển khai | deploy/{export_serving_contract,write_release_manifest,serving_runtime,modal_app}.py; deploy/upload_adapter.sh; deploy/Dockerfile.gpu; deploy/Dockerfile.gpu.dockerignore; deploy/2026-12-18-release-rc9.json |
| AI test/tài liệu | tests/test_2026_12_18_serving_deployment.py; tests/test_2026_12_15_assistant_{service,business}.py; README.md; docs/2026-12-18-{release-rc9,modal-deploy}.md |
| Backend | src/main/java/com/cinezo/config/AssistantConfiguration.java; src/main/java/com/cinezo/config/properties/AssistantProperties.java; src/main/resources/application.yml; src/test/java/com/cinezo/config/AssistantConfigurationTest.java |
| Frontend | src/features/assistant/{assistant.api.ts,useAssistantChat.ts,AssistantChat.tsx}; tests/2026-12-18-assistant-cold-start.test.cjs |
| DevOps | compose.yaml |

Trong module AI, các lệnh đã chạy:

```sh
UV_CACHE_DIR=/tmp/cinezo-uv-cache uv run --offline --group dev ruff check .
UV_CACHE_DIR=/tmp/cinezo-uv-cache uv run --offline --group dev ruff format --check .
UV_CACHE_DIR=/tmp/cinezo-uv-cache uv run --offline --group dev mypy
UV_CACHE_DIR=/tmp/cinezo-uv-cache uv lock --offline --check
HF_HUB_OFFLINE=1 UV_CACHE_DIR=/tmp/cinezo-uv-cache uv run --offline --group train --group serve pytest -q
HF_HUB_OFFLINE=1 UV_CACHE_DIR=/tmp/cinezo-uv-cache uv run --offline --group train --group serve pytest -q --deselect tests/test_2026_12_15_assistant_service.py::test_api
bash -n deploy/upload_adapter.sh
```

Ruff/format/mypy/lock và shell syntax đều đạt. Lệnh pytest đầy đủ bị timeout khi TestClient đi vào lifespan/threadpool của sandbox; không kết luận toàn bộ suite đạt. Bỏ đúng một ca test_api đó: **391 passed, 1 deselected, 15 warnings** (NVML và Torch deprecation). Test mới dùng mock và không cần GPU; RC9 prompt/tools so khớp tuyệt đối với dataset có sẵn. Kiểm tra configure() trên cache/adapter local thật đạt SHA256 source/lock/snapshot/adapter và revision base, không nạp model.

Trong module Backend:

```sh
export JAVA_HOME=$HOME/.jdks/sapmachine-25.0.5.1
./mvnw -q test -Dtest='Assistant*'
./mvnw -q test -Dtest='Assistant*' -DargLine="-javaagent:$HOME/.m2/repository/org/mockito/mockito-core/5.17.0/mockito-core-5.17.0.jar"
```

Lệnh nguyên bản gặp lỗi Mockito không self-attach được trong sandbox. Lệnh khai báo agent trực tiếp đạt **29 tests, 0 failures, 0 errors**. Đây là workaround cho phiên kiểm tra, không sửa pom.xml hoặc cấu hình JVM của dự án. Đường dẫn version Mockito ở máy khác phải khớp dependency thực tế.

Trong module Frontend:

```sh
node --test tests/2026-12-18-assistant-cold-start.test.cjs
node_modules/.bin/tsc --noEmit --incremental false
node_modules/.bin/eslint src/features/assistant/AssistantChat.tsx src/features/assistant/assistant.api.ts src/features/assistant/useAssistantChat.ts
```

Cả ba lệnh đạt; test kiểm request timeout 180s và timer 8s/cleanup. Chưa chạy UI browser. Compose profile gpu đã qua config --quiet với biến giả để kiểm cấu trúc, không đọc .env. Docker build bị từ chối quyền truy cập /var/run/docker.sock; không có bằng chứng build/runtime GPU. Chưa chạy bất kỳ lệnh Modal từ phần 2; không train, commit/push hay sửa .env.
