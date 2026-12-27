# Ngữ cảnh hội thoại khách hàng và cách viết truy vấn phim

Codex — Backend Engineer, nhiệm vụ sửa AI theo phản ánh trực tiếp của người dùng.
Nhánh `fix/ai/conversation-context`, base `origin/main` tại `95dd44d`.
Source **READY_FOR_REVIEW**. Bản v1 đã được người vận hành áp dụng lên production và healthy.
Kiểm thử trình duyệt phát hiện thêm lỗi model chọn nhầm loại tra cứu và không hiểu câu đổi ngày;
bản bổ sung được ghi tại [catalogue routing v2](conversation-catalogue-routing-v2.md).
Source được chuẩn bị để tích hợp theo yêu cầu push/deploy tiếp theo của người dùng.

## Lỗi và bằng chứng

Frontend `useAssistantChat.ts` gửi tối đa 10 tin gần nhất, mỗi nội dung tối đa
1.000 ký tự. Backend `AssistantService` chuyển nguyên danh sách này tới AI.
Trong AI, `customer_question()` chỉ ghép các câu trước khi câu trả lời assistant
khớp chính xác template hỏi bổ sung. Sau một câu trả lời thông thường, tên phim
ở câu trước bị bỏ; orchestrator chỉ dựng system và một user message mới.
Do đó “lịch chiếu phim đó” không còn phim cần tra.

Tham số `search_movies.title` do model sinh được chuyển sang API. Guard cũ chỉ
cảnh báo khi tên thiếu căn cứ, vẫn gọi API. Kiểm thử có đầu vào `Hữu` và model
sinh `huux` hoặc `huu` tái hiện việc tìm sai chữ và phản hồi tên sai. Đây là kiểm
thử kiểm soát lỗi của model tại ranh giới tool; chưa có chuỗi câu nguyên văn của
người dùng để xác nhận có thêm lỗi bộ gõ trên trình duyệt hay không.

Đã đối chiếu Draw.io trang 12, 13 và 17: context management thuộc Agent Runtime;
tra cứu qua Tool Executor → Backend, tách khỏi trusted role/branch và không truy
cập DB trực tiếp. Không thay prompt/adapter/train dataset hoặc quyền nghiệp vụ.

## Thay đổi

- `conversation.py`: dựng ngữ cảnh cho câu nối tiếp ngắn từ tối đa 10 tin được
  gửi trong chính request. Chỉ tên phim trong danh mục API và tên/alias rạp thật
  do user nhắc được dùng. Không dùng danh sách hoặc chỉ dẫn trong câu assistant
  để tự chọn một phim. Không lưu memory chung giữa tài khoản/request.
- Giữ phim/rạp đã chọn, ưu tiên tên phim và ngày mới, không kéo phim cũ vào các
  câu chào, câu hỏi tài khoản hoặc danh sách phim mới. Nhiều phim chưa chọn rõ
  không tự được gán một phim. Cụm “ngày mai” không bị xem là phim `Mai`.
- `app.py`: thêm bước này cho customer follow-up; giữ luồng hỏi bổ sung hiện có,
  không thay business scope, role hoặc thông tin xác thực.
- `orchestrator.py`: giữ cách viết tên phim từ câu gốc trước khi tạo khóa chống
  gọi trùng và gọi API. Chuẩn hóa Unicode NFC; với model sinh dạng bỏ dấu/đuôi
  phím dấu như `huux`, chỉ khôi phục từ các token có sẵn duy nhất trong câu gốc.
  Không chuyển toàn bộ đầu vào của user như một chuỗi Telex, không đoán tên mới.
- Manifest source có hash của module mới và các file thay đổi; tiếp tục xác minh
  serving contract, uv.lock, base revision, adapter và source lúc khởi động.
- Giữ bản sửa `HH:mm` → datetime theo ngày truy vấn đang chạy production trong
  `tools/showtimes/handler.py` và `schemas.py`; đưa lại vào nhánh để bản vá không
  làm mất sửa chữa trước. Các chỉnh sửa enum/Modal đã có trên base Git được giữ
  khi tạo image từ snapshot production cũ hơn.

Không đổi frontend, backend, schema/dữ liệu DB, env, Compose, workflow, weights,
GPU precision hoặc model serving contract. Đầu vào cho model vẫn là một câu đã
giải nghĩa cùng system; không nối toàn bộ lịch sử vào GPU prompt.

## Kiểm chứng

- Test trước sửa: **8 failed, 5 passed**, thất bại đúng ở mất tên phim/rạp/ngày
  và truy vấn `Hữu` bị chuyển thành `huux`/`huu`.
- Test hồi quy mới: **17 passed**, gồm đổi phim, đổi ngày, câu hỏi độc lập, tên
  tài khoản, nhiều phim gây mơ hồ, request khác không được thừa hưởng phim,
  Unicode NFC/NFD, tên phim có từ `Ngày`/`Có`, và chuỗi hai request qua app →
  executor → HTTP adapter trả lịch `19:30` đúng movie/branch/date từ dữ liệu tool.
- Toàn bộ pytest offline: **1.054 passed, 3 skipped, 14 warnings** trong 10,43s.
  Ba skip do dataset RC9 không cài; warnings là Torch deprecation có sẵn.
- Ruff check pass; format check **140 files** pass; mypy **96 source files** pass.
- Image ứng viên kiểm tra manifest và model artifact thật bằng mount read-only,
  không network, không cấp GPU, không khởi tạo `LocalQwenClient`. Ca ngữ cảnh,
  chữ tiếng Việt và clock-only showtime pass.

Lần chạy full pytest trong sandbox bị treo ở HTTP TestClient; đã dừng riêng
process test đó và chạy đủ suite offline ngoài sandbox. Không bỏ qua test treo.

## Bàn giao triển khai

Image ứng viên: `cinezo-assistant-gpu:conversation-context-20261227`.
ID đã khóa trong script:
`sha256:daf919dbfb6959c4818102cffaab00a1820e87f517731bebc654d36fe9c3bd9e`.

Image production trước sửa:
`sha256:354d7b91735d7203026069664ca89a4f82bd809c04fc5015277d1edd3d6a057f`.

Script: `/tmp/cinezo-apply-ai-conversation-fix.py`.
Preflight source: `/tmp/cinezo-ai-conversation-build/preflight.py`, checksum khóa
trong script. `--preflight-only` đã chạy thành công bằng chính script bàn giao.

```bash
sudo python3 /tmp/cinezo-apply-ai-conversation-fix.py
```

Môi trường agent đặt `no new privileges`, nên lần thử sudo của agent đã dừng trước
khi chạy script. Sau đó người vận hành đã chạy script thành công. Đã kiểm tra image
production đúng ID ứng viên v1, running/healthy, restart 0. Rollback record do người
vận hành cung cấp: `/opt/cinezo/state/ai-conversation-fix-20261227T134855571604Z.json`.

Khi người vận hành chạy lệnh, script kiểm tra lại image/base/Compose identity,
chạy preflight không GPU, giữ image rollback, sau đó chỉ `compose up --no-deps`
service `assistant`. Chờ Docker healthcheck có xác thực; nếu lỗi tự retag image
cũ và khôi phục. Bốn container backend/frontend/postgres/Funnel được so sánh ID.
Rollback record chỉ chứa image/container ID, không chứa secret. Compose tự đọc
env private; script không mở/in nội dung file env hoặc lưu stdout/stderr Compose.

Sau khi healthy, cần kiểm tra bằng phiên đăng nhập thật:

1. “Phim Trại Giam Hạnh Phúc nội dung gì?”
2. “Lịch chiếu phim đó ở Đà Nẵng hôm nay?”
3. “Ngày mai thì sao?”
4. “Tìm phim Hữu” — kiểm tra phản hồi/truy vấn giữ đúng chữ, không giả định có phim
   tên Hữu trong danh mục.

## Giới hạn

Đây là bộ giải nghĩa tên phim/rạp/ngày đã nhắc, không phải memory dài hạn được
train vào model. Chỉ nhớ được nội dung còn trong tối đa 10 tin frontend gửi;
không giữ lịch sử sau khi giao diện xóa/unmount. Phim được nhắc mơ hồ hoặc chưa
khớp danh mục cần hỏi rõ. Kiểm thử website sau rollout v1 cho thấy model hiểu câu
nội dung phim thành tìm rạp, và hỏi lại ngày khi user nói “ngày kia”. Đây là lý do
cần bản bổ sung v2; không kết luận healthcheck là bằng chứng hội thoại đã đúng.
