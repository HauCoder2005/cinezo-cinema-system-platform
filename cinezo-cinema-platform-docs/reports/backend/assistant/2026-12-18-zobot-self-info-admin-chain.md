# Zobot — nhận diện thông tin bản thân và mặc định toàn chuỗi cho ADMIN

Ngày 18/12/2026. Agent Codex; branch dev/codeser. Phạm vi AI service và kiểm thử/tài liệu liên quan. Không train lại, đổi prompt train, sửa Backend hoặc .env; không commit/push, checkout/restore/reset/stash.

## Bằng chứng

Đã đọc ba trace trong ~/Documents/cinezo-log/assistant-traces/2026-12-16-assistant-traces.jsonl:

- 6df8484fc6e84fb99be6d0c505c2c87c: ADMIN “tôi tên gì” bị model refuse personal_data.
- 7c53d20380e447e498062419a37381cf: “bạn phải biết quyền hạng của tôi chứ” bị clarify permission_level.
- f75ec0cd29504f6793b9ba1e0ec35da4: “So sánh doanh thu 7 ngày qua” bị clarify branch dù ADMIN có quyền toàn chuỗi.

## Nhận diện và quyền hiển thị

configs/dialogue_intents.yaml có nhóm self_info: chủ thể tự xưng, chủ đề tên/tài khoản/quyền/rạp được gán, từ đệm, từ nội dung tra cứu hoặc người khác bị loại, regex email/điện thoại/mã đơn và lý do refuse được fallback. Tất cả keyword/regex đều ở YAML.

Bộ nhận diện dùng normalized_words bỏ dấu. Sau khi kiểm chủ thể và loại câu có tra cứu/PII/người khác, bỏ từ đệm và tự xưng rồi khớp cụm chủ đề dài trước. Phần còn lại phải hết; không bỏ qua tên người hoặc nội dung chưa biết. Nhận diện “quyền hạng” theo alias cấu hình, không dùng fuzzy match rộng. Câu có phim/suất/ghế/doanh thu/mã đơn hoặc nội dung về người khác vẫn đi route hiện có.

Whoami trả behavior chat, không gọi model hoặc tool. Metadata rạp vẫn lấy bằng branch_catalogue thật khi cần. Nội dung chỉ lấy từ context tin cậy và template theo role; không diễn giải model thành danh tính người dùng.

Ví dụ MANAGER:

```text
Bạn đang đăng nhập với tên Hồ Văn Dinh, vai trò Quản lý chi nhánh, chi nhánh Cinezo Nguyễn Huệ.
Bạn có thể hỏi mình:
- Suất chiếu, ghế trống, giá vé và tra đơn theo mã trong rạp của bạn.
- Doanh thu, vé bán, hiệu suất phim và tỷ lệ lấp đầy của chi nhánh bạn quản lý.
```

CLIENT có phim/suất/ghế/giá/vé cá nhân; STAFF có suất/ghế/giá tại rạp và tra đơn rạp mình; ADMIN có báo cáo mọi chi nhánh và tra đơn mọi rạp. Tên thiếu được bỏ khỏi câu; email/điện thoại/token trong display_name tiếp tục bị loại. Tên rạp không tìm thấy dùng “chưa xác định tên rạp”; STAFF không có rạp ghi “chưa được gán rạp”. Không còn fallback nêu branch_id nội bộ trong reply.

## Lưới an toàn và lần thử lại ADMIN

Nếu bộ nhận diện đầu không bắt được câu tự hỏi về mình, model refuse personal_data/other_user_data hoặc clarify slot chưa biết sẽ được thay bằng cùng template whoami, event self_info_fallback ghi step. Clarify thiếu/empty missing_slots cũng được xử lý khi câu là tự hỏi an toàn. Slot hợp lệ rõ ràng không bị đổi bằng fallback này. Câu có nội dung người khác hoặc tra cứu khác không đủ điều kiện. Kết quả tool hợp lệ từ trước vẫn được ưu tiên bởi ignored_late_behavior.

ADMIN đang ở route báo cáo, không có tên/ID rạp trong câu và model chỉ thiếu branch hoặc branch_id: nối “ toàn chuỗi”, thay câu user trong cùng cấu trúc system + user rồi gọi lại đúng một lần. Không thêm hội thoại nhiều lượt vào prompt RC9 và không sửa system prompt. Event admin_default_chain và question cuối được ghi trace. Lượt retry dùng ngân sách max_steps hiện có, không tạo ngân sách riêng. Nếu không còn bước thì giữ clarify; retry xong vẫn clarify thì dừng. Không áp MANAGER/STAFF, không áp câu nêu rạp cụ thể (kể cả tên không tồn tại), không áp khi thiếu thêm date/slot khác. Guard scope/executor và dừng sau báo cáo giữ nguyên.

## File sửa

Trong cinezo-cinema-platform-ai:

- configs/dialogue_intents.yaml: cấu hình self_info theo nhóm, dấu hiệu loại và fallback reasons.
- configs/reply_templates.yaml: whoami, scope không lộ ID, danh sách quyền theo role.
- src/cinezo_ai/assistant/dialogue.py: nhận diện nhóm, điều kiện fallback và render quyền.
- src/cinezo_ai/assistant/orchestrator.py: self_info_fallback và admin_default_chain trong ngân sách bước.
- tests/test_2026_12_18_self_info_admin_chain.py: 66 test mới.
- tests/test_2026_12_16_zobot_dialogue.py: cập nhật assertion khi thiếu tên rạp để không hiển thị ID như yêu cầu mới.

Báo cáo này là checkpoint cho lần sửa; không sửa source/model prompt và contracts của module Data.

## Kiểm chứng

- Ruff check PASS; format --check PASS (49 file); mypy PASS (23 source file).
- 66 test mới PASS. Bao phủ bảy câu mẫu × bốn role; người khác/PII/lookup không phải whoami; fallback ở cả bốn role khi detector chính bị tắt; malformed/unknown slot; tên thiếu, rạp thiếu và không lộ ID/token/contacts; ADMIN retry một lần, cùng system prompt, đủ ngân sách, MANAGER/tên rạp cụ thể/slot khác/hết ngân sách không retry.
- Hồi quy: 385 passed, 1 deselected, 15 warnings Torch/NVML. Exact prompt RC9 vẫn pass. Test mới Fake LLM + MockTransport, không nạp model GPU thật.
- Full pytest có timeout 30 giây: exit 124, chưa có kết quả trọn bộ trong sandbox. Sau đó chỉ deselect đúng tests/test_2026_12_15_assistant_service.py::test_api (TestClient đã treo ở các lượt trước) để xác minh phần còn lại; không sửa hoặc xóa test này. Log full: /tmp/cinezo-2026-12-18-self-info-full-tests.log.
- git diff --check PASS. Chưa chạy model/backend thật end-to-end.

Lệnh từ module AI:

```sh
UV_CACHE_DIR=/tmp/cinezo-uv-cache uv run --offline --group dev ruff check .
UV_CACHE_DIR=/tmp/cinezo-uv-cache uv run --offline --group dev ruff format --check .
UV_CACHE_DIR=/tmp/cinezo-uv-cache uv run --offline --group dev mypy
HF_HUB_OFFLINE=1 UV_CACHE_DIR=/tmp/cinezo-uv-cache uv run --offline --group train --group serve pytest -q tests/test_2026_12_18_self_info_admin_chain.py
HF_HUB_OFFLINE=1 UV_CACHE_DIR=/tmp/cinezo-uv-cache timeout 30s uv run --offline --group train --group serve pytest -q
HF_HUB_OFFLINE=1 UV_CACHE_DIR=/tmp/cinezo-uv-cache uv run --offline --group train --group serve pytest -q --deselect tests/test_2026_12_15_assistant_service.py::test_api
```

Trạng thái READY_FOR_REVIEW. Bước tiếp: chạy full pytest ngoài sandbox, khởi động lại AI và thử lại ba câu trong trace với phiên đăng nhập thật. Không cần train hoặc sửa Backend.
