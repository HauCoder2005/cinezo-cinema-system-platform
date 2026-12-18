# Zobot — hội thoại cơ bản và thông tin tài khoản

Ngày 16/12/2026. Agent Codex, Backend Engineer; branch `dev/codeser`. Phạm vi AI và Backend theo giao việc trực tiếp. Không train, không sửa prompt hoặc dataset train, `.env`, frontend; không commit/push hoặc chuyển branch. Giữ các thay đổi có sẵn trong working tree.

## Hành vi

Bộ nhận diện chạy trên câu user cuối nguyên gốc (kể cả khi luồng customer đã ghép ngữ cảnh clarify). Chuẩn hóa bằng normalized_words, so khớp cụm dài trước, loại các cụm intent và xưng hô cấu hình trong YAML. Chỉ trả intent nếu phần còn lại không có nội dung. Ví dụ “xin chào” và “chào bạn” có greeting; “chào bạn, phim nào đang chiếu?” vẫn gọi model. Các cụm mới được thêm trong configs/dialogue_intents.yaml, không phải sửa prompt.

Greeting/about_bot có lời chào và ba gợi ý riêng cho CLIENT, MANAGER, ADMIN; thanks/bye trả câu ngắn. Account_change dùng câu hướng dẫn vào trang Tài khoản, không thực thi thay đổi. Whoami dùng tên nếu có và vai trò tiếng Việt; MANAGER tra tên rạp đúng ID qua danh mục thật, thiếu/lỗi danh mục thì “chi nhánh #id”; ADMIN có phạm vi “toàn chuỗi”. Không suy ra tên từ email. Renderer loại email/số điện thoại và token người dùng nếu vô tình nằm trong display_name.

Các nhánh trên trả behavior chat, steps 0, tool_calls rỗng, trace có intent; không dựng prompt, không gọi LLM hoặc executor.execute. Riêng whoami MANAGER có thể gọi API danh mục metadata (qua branch_catalogue có cache 10 phút), không phải tool call nghiệp vụ. Các intent khác không gọi API danh mục. Không lưu phiên.

## Danh tính tin cậy

AuthUserPrincipal trước đây chỉ có email/role/cinemaId. Bổ sung fullName từ User được JwtAuthFilter đọc khi xác thực; giữ constructor ba tham số cho các nơi gọi cũ. Không thay đổi logic xác thực/quyền.

AssistantService gửi display_name từ principal.fullName, blank/missing thì null, tối đa 80 Unicode code point. Không thêm email hoặc số điện thoại vào payload AI. Token vận chuyển nội bộ vẫn theo cơ chế cũ; không hiển thị trong whoami. DTO public vẫn chỉ nhận messages nên display_name giả mạo từ frontend bị bỏ qua.

Request /v1/chat nhận display_name nullable, max_length 80. Giá trị chỉ phục vụ whoami, không vào prompt model. Internal-token và ma trận agent/role giữ nguyên.

```mermaid
flowchart TD
    A[Câu user cuối] --> B[Nhận diện từ YAML]
    B --> C{Còn nội dung tra cứu?}
    C -->|Có| D[Luồng model hiện tại]
    C -->|Không và có intent| E[Template theo vai trò]
    F[Principal fullName và branch ID] --> E
    E --> G[Reply chat và trace intent]
```

## File sửa trong lượt này

AI:

- `configs/dialogue_intents.yaml` — mới, cụm từ nhận diện và xưng hô.
- `configs/reply_templates.yaml` — nhóm dialogue theo vai trò.
- `src/cinezo_ai/assistant/dialogue.py` — mới, nhận diện và render hội thoại/tài khoản.
- `src/cinezo_ai/assistant/tools.py` — Context.display_name.
- `src/cinezo_ai/assistant/app.py` — trường request và chuyển context.
- `src/cinezo_ai/assistant/orchestrator.py` — xử lý intent trước model, trace intent.
- `src/cinezo_ai/reply_renderer.py` — cấu hình dialogue trong ReplyTemplates.
- `tests/test_2026_12_16_zobot_dialogue.py` — mới, 32 test không GPU.

Backend:

- `src/main/java/com/cinezo/security/AuthUserPrincipal.java` — tên hiển thị từ dữ liệu xác thực.
- `src/main/java/com/cinezo/security/JwtAuthFilter.java` — lấy User.fullName.
- `src/main/java/com/cinezo/service/assistant/AssistantService.java` — gửi display_name tin cậy/null và giới hạn 80 ký tự.
- `src/test/java/com/cinezo/controllers/client/AssistantControllerTest.java` — tên từ User, body giả bị bỏ qua ở ba vai, tên thiếu và tên quá dài, không gửi email/phone.

## Kiểm chứng và checkpoint

- Ruff check PASS; format PASS (44 file); mypy PASS (21 source file).
- Test mới: 32 passed; bao phủ ba vai, greeting trộn tra cứu, toàn bộ keyword cấu hình, whoami, lỗi danh mục, giới hạn tên, tên không vào prompt, không model/tool và trace intent.
- Hồi quy AI: 276 passed, 1 deselected, 15 warnings Torch/NVML. Chỉ loại chính xác TestClient cũ đã treo trong sandbox; các API test mới gọi endpoint trực tiếp vẫn chạy. Không thay đổi test bị treo.
- Backend Assistant*: 26 tests, 0 failure/error. AuthRbacRegressionTest: 7 tests, 0 failure/error. Đọc surefire XML để xác nhận số lượng. Build package PASS.
- git diff --check PASS. Chưa chạy model/backend thật end-to-end.
- Trạng thái READY_FOR_REVIEW. Bước tiếp theo: chạy full pytest ngoài sandbox, khởi động lại AI/backend và kiểm thử whoami từ phiên đăng nhập thật.

Lệnh từ module AI:

```sh
UV_CACHE_DIR=/tmp/cinezo-uv-cache uv run --offline --group dev ruff check .
UV_CACHE_DIR=/tmp/cinezo-uv-cache uv run --offline --group dev ruff format --check .
UV_CACHE_DIR=/tmp/cinezo-uv-cache uv run --offline --group dev mypy
HF_HUB_OFFLINE=1 UV_CACHE_DIR=/tmp/cinezo-uv-cache uv run --offline --group train --group serve pytest -q tests/test_2026_12_16_zobot_dialogue.py
HF_HUB_OFFLINE=1 UV_CACHE_DIR=/tmp/cinezo-uv-cache uv run --offline --group train --group serve pytest -q --deselect tests/test_2026_12_15_assistant_service.py::test_api
```

Lệnh đã chạy từ module Backend:

```sh
JAVA_HOME=/home/codeser_dev/.jdks/sapmachine-25.0.5.1 ./mvnw -o -q test -Dtest='Assistant*' -DargLine=-javaagent:/home/codeser_dev/.m2/repository/net/bytebuddy/byte-buddy-agent/1.17.8/byte-buddy-agent-1.17.8.jar
JAVA_HOME=/home/codeser_dev/.jdks/sapmachine-25.0.5.1 ./mvnw -o -q test -Dtest=AuthRbacRegressionTest -DargLine=-javaagent:/home/codeser_dev/.m2/repository/net/bytebuddy/byte-buddy-agent/1.17.8/byte-buddy-agent-1.17.8.jar
JAVA_HOME=/home/codeser_dev/.jdks/sapmachine-25.0.5.1 ./mvnw -o -q -DskipTests package
```

Java agent được nạp từ đầu JVM test để Mockito không cần self-attach trong sandbox; không chỉnh pom hoặc cấu hình ứng dụng.
