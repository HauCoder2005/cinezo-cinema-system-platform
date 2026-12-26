# AI CI và chuẩn bị GPU local — 26/12/2026

Agent: Codex — Backend Engineer, xử lý AI/DevOps theo nhiệm vụ người dùng giao.

Branch: `fix/ai/ruff-serving-deployment`.
Base: `e3294f8` (commit CI được người dùng cung cấp).
Worktree: `/tmp/cinezo-ai-local-fix`.

Trạng thái: sửa CI đã VERIFIED tại local; AI production local đã VERIFIED ở mức runtime và kết nối nội bộ.
Chưa kiểm thử hội thoại qua trình duyệt với tài khoản đăng nhập.
Không commit, push, merge hoặc thay đổi workflow.

## Thay đổi

- Chia chuỗi lệnh export trong `deploy/modal_app.py` để đáp ứng giới hạn 110 ký tự;
  giữ nguyên lệnh sau khi Python nối chuỗi.
- Chuẩn hóa dòng trắng và bỏ trailing whitespace trong `enums/access.py`, `enums/base.py`.
- Format biểu thức chọn ROOT theo Ruff, giữ nguyên xử lý local/remote đã được sửa trước đó.
- Cập nhật mock Modal với `is_local`, kiểm thử cả hai ngữ cảnh và ba cấu hình precision.
  Kiểm tra chính xác cả hai lệnh export/install đang được dùng; không gọi Modal thật.
- Sinh lại JSON/Markdown release manifest. Chỉ ba source hash và git_commit thay đổi.
  Base revision, adapter hashes, serving contract, uv.lock và generation giữ nguyên.

## Kiểm chứng

- Tái hiện đúng bốn lỗi Ruff của CI trước khi sửa.
- `ruff check .`: PASS.
- `ruff format --check .`: 138 file đã format đúng.
- `mypy`: PASS, 95 source file.
- `pytest -q` với chế độ HF/Transformers offline: 1037 passed, 3 skipped, 14 warning.
  Ba skip có sẵn do dataset RC9 không được cài tại worktree; không thêm skip hoặc bỏ test.
- Lượt pytest trong sandbox bị timeout ở TestClient; chạy lại ngoài sandbox đạt toàn bộ kết quả trên.
- Môi trường kiểm tra dùng virtualenv hiện có trong checkout chính, không cài thêm dependency.
- Không thay `.github/workflows/*.yml`, skill accessibility hoặc CSV manual review bị cấm.
- Chưa chạy lại GitHub Actions; workflow deploy Modal vẫn cần phương thức thanh toán nếu tiếp tục sử dụng.

## GPU máy nhà

- Xác nhận NVIDIA GeForce RTX 5050, VRAM 8151 MiB, driver 595.112.07.
- Docker có runtime `nvidia`; Compose v5.8.1.
- Có image `cinezo-assistant-gpu:local`, ID
  `sha256:32fc87d15ac8e9dba5b790a44bea23381bd7f8a89ef73c1cdeb25c3b84aa63bf`.
- Cache có snapshot base `851bf6e806efd8d0a36b00ddf55e13ccb7b8cd0a` cùng hai shard trọng số.
- Hai file adapter checkpoint-145 khớp release RC9.
- Trước khi chuyển, container AI dev `cinezo-assistant-gpu-1` dùng đúng image, source/lock/contract khớp manifest;
  `/health` trả HTTP 200, loaded=true, executor=backend.
- Người dùng đã đồng ý tạm dừng riêng container AI dev và đã chạy script chuyển production bằng sudo.
  Kiểm tra sau chuyển: container dev ở trạng thái exited.
- Checkout chính hiện ở một commit main khác và có ba notebook đang sửa; giữ nguyên checkout đó.

## Kích hoạt production

Artifact `/tmp/cinezo-enable-ai-local.py` đã chuẩn bị cho người vận hành review và chạy bằng sudo.
Script tái sử dụng image RC9 đã kiểm tra, chỉ sửa bốn cấu hình công khai trong env,
giữ profile hiện có, giữ nguyên credential và image backend đang chạy.
Script giữ deploy lock, sao lưu env trong thư mục riêng dưới state, dừng AI dev đã được duyệt,
chờ AI production healthy trước khi recreate backend, rồi kiểm tra health có xác thực từ backend.
Nếu lỗi thì phục hồi env, backend (nếu đã đổi) và AI dev.
Không recreate DB, frontend hoặc Tailscale; không thêm cổng AI vào Funnel.

Kiểm tra artifact: Ruff/syntax PASS; giả lập thành công, rollback khi assistant lỗi,
rollback khi backend lỗi và từ chối cấu hình trùng đều PASS.
Phiên công cụ có `no new privileges` nên không thể sudo;
người vận hành đã chạy script ngoài phiên công cụ và báo hoàn tất.
Không đọc `/opt/cinezo/.env.prod` trong phiên agent và không xuất giá trị secret.

Agent đã kiểm tra độc lập sau khi người vận hành chạy script:

- `cinezo-prod-assistant-1`, backend, frontend, PostgreSQL và Tailscale đều healthy.
- AI health có xác thực trả HTTP 200, loaded=true, executor=backend; trace_content=false.
- Backend vẫn dùng image SHA `d0e25bd4b5fcd6d9b7f2099fec000ded73030b6c`.
- Backend trỏ tới `http://assistant:8000` và gọi health có xác thực thành công.
- AI gọi API công khai backend qua mạng Docker nhận HTTP 200.
- AI chỉ nối `cinezo-prod_application`, không publish port, root filesystem read-only, giới hạn RAM 8 GiB.
- Một lần đo GPU: 4606/8151 MiB VRAM; đây không phải benchmark tải hoặc cam kết dung lượng.
- Trang đăng nhập qua Funnel trả HTTP 200.
- Backup rollback được script báo tại `/opt/cinezo/state/ai-local-ugle0z3b/env-before-ai-local`;
  agent không mở file này.

Tiếp theo: người vận hành đăng nhập và thử hội thoại trên website để xác minh đầy đủ luồng người dùng.
