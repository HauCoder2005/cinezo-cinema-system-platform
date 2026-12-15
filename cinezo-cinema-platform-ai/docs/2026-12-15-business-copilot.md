# Business Copilot — ADMIN và MANAGER

Ngày 15/12/2026. Bổ sung luồng business dùng chung Qwen3.5-4B và adapter RC9 với customer; không đổi model, tham số sinh hoặc prompt customer. Không tạo thao tác ghi dữ liệu.

## Danh tính và request

Spring POST `/api/assistant/chat` vẫn authenticated và chỉ nhận `messages` từ client. `AssistantService` tự dựng các trường sau từ `AuthUserPrincipal`; các trường giả danh role/agent/access_token/branch_id/branchId trong body bị bỏ qua.

| Principal | agent gửi AI | branch_id | Kết quả |
|---|---|---|---|
| CLIENT | customer | null | Luồng khách hàng |
| ADMIN | business | null | Có thể xem toàn chuỗi |
| MANAGER có rạp | business | principal.cinemaId() | Chỉ rạp được gán |
| MANAGER chưa có rạp | — | — | Spring 403: Quản lý chưa được gán rạp |
| STAFF/vai trò khác | — | — | Spring 403 như trước |

Payload ví dụ, token chỉ vận chuyển nội bộ:

```json
{"agent":"business","role":"MANAGER","branch_id":1,"user_id_present":true,"access_token":"<Bearer của người dùng>","messages":[{"role":"user","content":"Doanh thu tháng này"}]}
```

FastAPI bổ sung branch_id kiểu int hoặc null (ID phải dương). Chỉ chấp nhận customer/CLIENT và business/ADMIN, business/MANAGER; tổ hợp khác trả 501. Business/MANAGER thiếu branch_id trả 422. Internal-token dependency giữ nguyên. Semaphore theo email, timeout và ánh xạ lỗi của Spring giữ nguyên. SecurityConfig, AssistantController và DashboardService không bị chỉnh sửa; báo cáo vẫn được backend kiểm tra phạm vi theo bản sửa 5b76321.

## Prompt đúng RC9

Đã đọc business.v1.md nhưng RC9 **không sử dụng v1**. `cinezo_data/runtime_context.py` chọn `contracts/system_prompts/2026-12-13-business-v2.md`, thêm danh bạ từ demo/catalog/v2/cinema.csv và cinema_alias.csv. `rc9_first_turn.py` giữ định dạng này và dựng STAFF với phạm vi “không có”.

`prompt.business_system` tái tạo đúng định dạng trên bằng cách đọc CSV/Markdown, không import cinezo_data. ADMIN có danh bạ toàn chuỗi; MANAGER chỉ có dòng của branch_id tin cậy; STAFF không có dòng nào. Thời điểm chuyển về múi giờ service và dùng isoformat như exporter. Tools business lấy nguyên danh sách tám tool từ dòng đầu `datasets/training/2026-12-15-rc9-first-turn/business/train.jsonl`. Tools customer vẫn lấy dòng customer với chín tool.

Test so sánh system message từng ký tự và tools với các dòng train ADMIN, MANAGER, STAFF; customer exact-prompt test vẫn qua.

## Guard phạm vi và dữ liệu

- MANAGER: branch_id của mọi lời gọi được gán từ Context tin cậy. Model truyền ID khác, câu hỏi nêu ID/alias chi nhánh khác hoặc đòi toàn chuỗi thì dừng và refuse unauthorized_branch trước mọi request mạng. Tên không phân giải được an toàn thì hỏi lại.
- ADMIN: alias/tên chi nhánh trong câu hỏi tạo truy vấn GET `/api/public/cinemas?search=...&page=1&perPage=50`. Chỉ một kết quả khớp tên/alias mới được dùng làm cinemaId cho báo cáo. Không khớp, nhiều kết quả, trang kết quả chưa đầy đủ hoặc ID model mâu thuẫn với kết quả live thì hỏi lại chi nhánh. Lookup được dùng lại trong cùng câu hỏi. ID được nêu trực tiếp trong câu hỏi có thể dùng ngay. Model tự thêm ID khi câu hỏi không xác định rạp thì hỏi lại.
- ADMIN bỏ branch_id được xem toàn chuỗi theo contract, bao gồm câu hỏi không chỉ định rạp; không bắt buộc hỏi lại cho mọi báo cáo toàn chuỗi.
- Giữ khóa lặp theo tên + JSON tham số đã ép kiểu/sắp xếp; tối đa 3 tool mỗi bước và 6 tool mỗi câu hỏi. Giới hạn này đếm lời gọi tool; compare có hai GET báo cáo, và ADMIN có thể thêm một GET lookup công khai.
- Executor cũng kiểm tra role/agent và ép phạm vi MANAGER độc lập với orchestrator. Không chuyển cookie sang backend; chỉ gửi Bearer của chính người dùng cho báo cáo. Không theo redirect.
- Kiểm schema trước gọi báo cáo; khoảng ngày đảo ngược không gọi mạng. Kiểm tra filter trả về trùng ngày/chi nhánh/phim đã yêu cầu. Kiểm kiểu số hữu hạn, từ chối bool/string giả số, số âm và count không phải integer. Kiểm ranking không chứa rạp/phim ngoài filter. Chỉ truyền các trường được chiếu cho model, không đưa toàn bộ response thô.
- Backend 403 tiếp tục được thể hiện là refuse. Các lỗi mạng/dữ liệu khác không được biến thành số 0 hoặc báo cáo giả.
- Trace bổ sung agent/role/branch_id, giữ nguyên redact access token và internal token.

**Danh bạ train không phải nguồn cấp quyền:** các ID/tên/alias trong prompt tái hiện catalog v2 để khớp RC9. Khi triển khai dữ liệu rạp khác catalog, cần đồng bộ danh bạ đã quản trị; không xem việc model nêu tên trong danh bạ là bằng chứng được cấp quyền. MANAGER luôn chịu branch_id từ principal và kiểm tra cuối tại Spring; alias không biết được hỏi lại. ADMIN có tên rạp phải kiểm tra qua API live. Danh bạ lệch có thể gây từ chối/hỏi lại thận trọng; không tự mở rộng phạm vi.

## Ánh xạ tool business

Tất cả API báo cáo bên dưới là GET `/api/admin/dashboard/reports/revenue`, xác thực Bearer. start_date → startDate, end_date → endDate, branch_id → cinemaId; MANAGER luôn dùng branch_id tin cậy.

| Tool | API / tham số | Trường sử dụng và hành vi |
|---|---|---|
| get_revenue_report | Một GET với startDate, endDate, cinemaId tùy phạm vi | summary.totalRevenue, totalTicketsSold, totalPaidBookings; tên rạp từ cinemaRevenueRanking |
| compare_revenue_periods | Hai GET: first_start_date/first_end_date và second_start_date/second_end_date → startDate/endDate, cùng cinemaId | Hai summary thực; chênh lệch kỳ sau trừ kỳ đầu và % so kỳ đầu. Kỳ đầu bằng 0 thì không tính % |
| get_branch_performance | Một GET với startDate, endDate, cinemaId tùy phạm vi | cinemaRevenueRanking, sắp doanh thu giảm dần, ID tăng dần khi hòa; tối đa 20 dòng |
| get_movie_performance | Một GET với startDate, endDate, cinemaId và movie_id → movieId nếu có | movieRevenueRanking. sort_by=revenue hoặc tickets_sold (mặc định) được sắp giảm dần trước áp limit (mặc định 10, tối đa 20); hòa theo movieId. sort_by=occupancy → not_available, không gọi mạng |
| get_occupancy_report | not_available | API chưa có mẫu số sức chứa để tính tỷ lệ; không lấy lượng vé thay tỷ lệ |
| get_promotion_performance | not_available | Chưa có API phân tích khuyến mãi |
| forecast_revenue | not_available | Chưa có API/mô hình dự báo |
| predict_occupancy | not_available | Chưa có API/mô hình dự đoán |

Các tool not_available không gọi mạng, kể cả lookup tên rạp. Mock executor business cũng trả not_available, không lấy CSV demo để bịa doanh thu. Câu trả lời business khi không có API là **“Chức năng này chưa có dữ liệu trên hệ thống.”**; thông báo customer giữ nguyên.

## Câu trả lời

Template trong reply_templates.yaml hiển thị phạm vi, ngày dd/MM/yyyy, tiền dạng `1.234.567 đ`, số vé và số đơn đã thanh toán. Tên rạp lấy từ ranking backend kể cả báo cáo không phát sinh doanh thu; nếu backend không trả tên, ghi trung thực `Chi nhánh #ID`, không đoán tên. Toàn chuỗi ghi rõ “Toàn chuỗi”. Thống kê và ranking đều lấy từ response đã kiểm tra kiểu. Chỉ trình bày text; không sinh diễn giải số liệu bằng model.

Ví dụ định dạng với fixture test:

```text
Cinezo Quận 1 · 01/12/2026–15/12/2026
Doanh thu: 1.234.567 đ; vé đã bán: 12; đơn đã thanh toán: 6.
```

## Kiểm chứng

- AI: ruff check sạch; ruff format kiểm 39 file; mypy sạch 20 source file.
- `HF_HUB_OFFLINE=1 uv run --group train --group serve pytest -q`: **180 passed**, bao gồm 46 test business mới và test API/customer cũ. Dùng Fake LLM và httpx MockTransport, không nạp model thật/GPU, không gọi API ngoài.
- Backend: JDK 25 có tại ~/.jdks/sapmachine-25.0.5.1. `./mvnw -q test -Dtest='Assistant*'`: 24 test, 4 qua, 20 lỗi khởi tạo Mockito/MockMaker do không self-attach được JVM agent trong sandbox; không báo nhóm controller PASS. `./mvnw -q -DskipTests package`: PASS, đã compile cả test source.
- Các test Spring bổ sung CLIENT/ADMIN/MANAGER chuyển đúng agent và branch_id, STAFF 403, MANAGER chưa gán rạp 403, body giả role/branch/token bị bỏ qua. Các test semaphore/timeout/cookie cũ giữ lại.
- Log yêu cầu trong Documents chỉ đọc, nên dùng `/tmp/cinezo-log/2026-12-15-business-copilot-*.log`.
- Không commit, không push, không sửa .env, SecurityConfig, frontend, Data hoặc các file ngoài nhiệm vụ. Chưa demo model thật end-to-end cho business.

Lệnh chạy lại ngoài sandbox:

```sh
cd /data/projects/cinezo-cinema-platform/cinezo-cinema-platform-ai
uv run --group dev ruff check . && uv run --group dev ruff format --check .
uv run --group dev mypy
HF_HUB_OFFLINE=1 uv run --group train --group serve pytest -q
cd /data/projects/cinezo-cinema-platform/cinezo-cinema-platform-backend
export JAVA_HOME=$HOME/.jdks/sapmachine-25.0.5.1
./mvnw -q test -Dtest='Assistant*'
./mvnw -q -DskipTests package
```
