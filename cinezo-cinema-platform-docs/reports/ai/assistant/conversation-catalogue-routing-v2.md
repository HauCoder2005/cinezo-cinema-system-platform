# Định tuyến danh mục và tiếp tục lịch chiếu theo ngày — v2

Codex, Backend Engineer. Nhánh `fix/ai/conversation-context`, base `95dd44d`.
Source **READY_FOR_REVIEW**, được đưa vào nhánh tích hợp theo yêu cầu push/deploy của người dùng.
Bản v2 **APPLIED_AND_VERIFIED**
trên production sau khi người vận hành chạy script.

## Vấn đề quan sát trên website sau v1

Người vận hành triển khai v1 thành công. Agent xác minh AI đúng image
`sha256:daf919dbfb6959c4818102cffaab00a1820e87f517731bebc654d36fe9c3bd9e`,
running/healthy, restart 0; backend/frontend/PostgreSQL/Funnel đều healthy.

Trong tab kiểm thử riêng với phiên customer đã đăng nhập:

1. “Phim Trại Giam Hạnh Phúc nội dung gì?” bị model gọi tìm rạp theo tên phim,
   phản hồi “Cinezo chưa có rạp khớp…”. Có ngữ cảnh đúng vẫn không ngăn được
   model chọn sai loại tool.
2. “Lịch chiếu phim đó ở Đà Nẵng ngày mai?” báo không có kết quả. Đối chiếu API
   public thật xác nhận phim này không có suất tại Đà Nẵng ngày 28/12/2026.
   Không được xem mọi kết quả trống là lỗi memory.
3. “Ngày kia thì sao?” lại hỏi ngày. V1 đã giữ phim/rạp nhưng thiếu việc giữ ý
   định lịch chiếu; model cũng không ổn định khi đổi ngày tương đối.

Không đọc raw model trace, cookie, token hoặc log hội thoại người dùng.

## Cách sửa

`customer_catalogue.py` nhận các yêu cầu đơn giản và rõ:

- Nội dung/tóm tắt/giới thiệu/thời lượng của một phim có tên khớp duy nhất danh mục
  API: dùng ID đã xác minh để gọi `get_movie_details` qua executor.
- Lịch chiếu một phim tại một rạp vào một ngày: lấy đúng movie ID/cinema ID từ
  danh mục API; xử lý ngày mai/ngày kia, ngày ISO hoặc ngày/tháng/năm; gọi executor
  tìm rạp và lịch chiếu với các ID/ngày đó. Thiếu rạp/ngày thì hỏi bổ sung; không
  tự đoán. Nhiều ngày chưa rõ không chọn ngày đầu tùy tiện.
- Khi API trả không có suất, phản hồi nêu phim, rạp và ngày cụ thể. Khi có lỗi
  backend, giữ luồng hiển thị lỗi qua renderer, không giả báo hết suất.
- “Tìm phim Hữu” được gửi nguyên văn tên phim tới API phim và báo không tìm thấy
  đúng tên nếu trống; không biến thành tìm rạp hoặc sinh `huux`.

`conversation.py` giữ thêm ý định lịch chiếu khi câu nối tiếp chỉ đổi ngày, ví dụ
“Ngày kia thì sao?”. Không gộp ngày cũ vào ngày mới. Phim có tên trùng một cụm
ngày được loại khỏi phần phân tích thời gian trước khi chọn ngày.

Orchestrator thêm route customer này trước bước model. Các câu mở, mơ hồ, nhiều
ý định hoặc nghiệp vụ khác tiếp tục luồng hiện có. Không áp dụng route mới vào
business assistant; trusted role/branch và schema/allowlist/authorization của
executor vẫn được kiểm tra. Không thêm công cụ ghi, sửa DB hay tạo booking.

Giữ module memory và chuẩn hóa chữ từ v1, cùng bản sửa clock-only showtime đã
chạy trước đó. Không train, không đổi weights, prompt/serving contract, precision,
frontend, backend, Compose, env hoặc workflow.

## Kiểm chứng

- 27 test mới/liên quan pass: 17 ca ngữ cảnh/chữ tiếng Việt và 10 ca định tuyến.
  Ca trước sửa tái hiện model tìm rạp theo tên phim và hỏi lại ngày.
- Full pytest offline: **1.064 passed, 3 skipped, 14 warnings**, 11,52s. Skip do
  thiếu dataset RC9; warnings Torch deprecation có sẵn.
- Ruff check pass, format **142 files** pass, mypy **97 source files** pass.
- Test renderer multi-tool cũ vẫn kiểm tra nguyên hai lời gọi search → details,
  dùng câu hỏi mở để tiếp tục đi qua model. Route câu nội dung chính xác được
  kiểm tra riêng, không xóa assertion chống lặp tên phim trong renderer.
- Source ứng viên đã chạy **API production công khai thật** qua app/executor:
  hai chuỗi nội dung → lịch ngày mai → ngày kia và tìm Hữu, tổng bảy lượt.
  Không gọi model inference, không dùng tài khoản/token thật và không ghi DB.
  Điểm Mù trả 09:00 tại Đà Nẵng cho 28/12 và 29/12; Trại Giam Hạnh Phúc trả rõ
  không có suất cho từng ngày; Hữu giữ đúng Unicode trong truy vấn/phản hồi.
  Chứng cứ: `/tmp/cinezo-conversation-v2-api-check.json`.
- Image ứng viên chạy preflight offline, model/cache read-only, không GPU:
  xác minh manifest/source/adapter/base revision và đủ ba lượt với clock-only
  showtime, câu ngày kia và tên Hữu. Stub model sẽ làm test fail nếu bị gọi.

## Image và triển khai

- Image: `cinezo-assistant-gpu:conversation-context-v2-20261227`.
- ID: `sha256:05725420101519308f3e9eca5f4174c42f121b314764db617791e74560e5dba2`.
- Base/rollback: bản v1 đang healthy, ID `sha256:daf919dbfb6959c4818102cffaab00a1820e87f517731bebc654d36fe9c3bd9e`.
- Script: `/tmp/cinezo-apply-ai-conversation-fix-v2.py`.
- Preflight: `/tmp/cinezo-ai-conversation-v2-build/preflight.py`, checksum khóa
  trong script. Chế độ `--preflight-only` của script được chạy trước bàn giao.

```bash
sudo python3 /tmp/cinezo-apply-ai-conversation-fix-v2.py
```

Agent không thể chạy sudo do `no new privileges`; không tìm cách vượt giới hạn
này. Người vận hành đã chạy script và nhận thông báo bản v2 đã chạy, healthy.
Agent xác minh image production đúng ID v2, running/healthy, restart 0.
Script chỉ recreate service AI khi image hiện tại khác ứng viên,
kiểm tra authenticated Docker healthcheck và khôi phục v1 nếu v2 không healthy.
Không đọc/in env hoặc secret. Rollback record mới chỉ được tạo khi vận hành chạy
thật; chứa image/container ID, không chứa thông tin đăng nhập.

Sau khi áp dụng cần thử website bằng phiên khách hàng thật:

1. “Phim Điểm Mù nội dung gì?”
2. “Lịch chiếu phim đó ở Đà Nẵng ngày mai?”
3. “Ngày kia thì sao?”
4. “Tìm phim Hữu” — dữ liệu hiện không có phim này, cần phản hồi đúng tên.

## Kiểm thử website sau rollout

Đã dùng tab mới trên `/cinemas`, phiên customer hiện có, không đọc cookie/token.
Bốn câu trong cùng đoạn chat đều hoàn tất, không timeout hoặc báo lỗi:

1. “Phim Điểm Mù nội dung gì?” → đúng tên phim, thời lượng 174 phút và nội dung
   từ API; không chuyển thành tìm rạp.
2. “Lịch chiếu phim đó ở Đà Nẵng ngày mai?” → Cinezo Đà Nẵng, Điểm Mù,
   `09:00 28/12 (Phòng 01)`.
3. “Ngày kia thì sao?” → giữ đúng phim/rạp, đổi sang `09:00 29/12 (Phòng 01)`;
   không hỏi lại ngày.
4. “Tìm phim Hữu” → `Chưa tìm thấy phim "Hữu".`; giữ nguyên Unicode, không đổi
   thành `huux`. Kết quả trống đúng với danh mục đang có.

Thông báo `AI production already runs this fix and is healthy` là nhánh idempotent
của script; không phải lỗi và không recreate thêm AI khi v2 đã healthy. Không suy
ra tên rollback record mới từ lần chạy này vì script kết thúc sớm.

Memory vẫn giới hạn trong tối đa 10 tin frontend gửi, không phải memory dài hạn
hoặc cơ chế suy đoán tên phim chưa rõ. Các kết quả trên xác minh chuỗi cụ thể đã
thử, không phải bảo đảm mọi câu hội thoại mở đều được model xử lý đúng.
