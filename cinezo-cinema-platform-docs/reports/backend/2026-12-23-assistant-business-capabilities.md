# Hoàn thiện business assistant — 23/12/2026

Codex · nhánh `dev/codeser` · không commit/push · không sửa UI, cấu hình production, migration hoặc `.env` thật. Giữ các thay đổi metrics/security/DevOps/notebook có sẵn. Phạm vi được người dùng giao trực tiếp gồm Backend, AI và đặc tả Data.

## Kết quả và nguồn xác minh

Nối năm tool RC9 từng `not_available`, thêm sáu năng lực báo cáo/decision support/marketing qua executor và route xác định. Hợp đồng RC9 không đổi; prompt/toolset đưa vào adapter RC9 vẫn như cũ. RC10 là hợp đồng và catalogue ứng viên riêng, chưa kích hoạt; Settings từ chối hợp đồng RC10 khi đường dẫn adapter chưa chỉ định RC10. RC9 manifest được tái tạo vì source/config hash thay đổi, bao gồm cả RC10 schema được route tạm đọc.

Đã đọc schema PostgreSQL, controllers/services/repositories, kiến trúc Draw.io XML (Backend, Dual Agent, Qwen, Tool Executor) và trích xuất PDF. `BUSINESS_ANALYSIS.md`, `IMPLEMENTATION.md` không có ở root thực tế; yêu cầu cụ thể của task là căn cứ nghiệp vụ cho phần bổ sung. Kiến trúc mục tiêu MySQL/session khác implementation PostgreSQL/JWT hiện có; không đổi công nghệ trong task.

## SQL và quy tắc

- Đơn đủ điều kiện: `payment_status='PAID'`, `paid_at IS NOT NULL`, suất không CANCELLED. Doanh thu/khuyến mãi/bắp nước/trending theo `paid_at` (timestamp local Asia/Ho_Chi_Minh như schema hiện tại); khoảng ngày bao gồm hai đầu, SQL dùng `[start 00:00, end+1 00:00)`. Không có chuyển đổi timezone cho dữ liệu legacy lưu sai múi giờ.
- Booking liên kết voucher bằng `booking.voucher_id -> voucher.id`; code hiện tại lấy từ voucher, số giảm lịch sử lấy `booking.discount_amount`. Net là `booking.total_price`, gross = net + discount; gồm cả vé và bắp nước. Báo cáo doanh thu vé cũ vẫn dùng `seat_price`; không đổi hành vi cũ. `code` chỉ lọc danh sách promotion; period totals/share vẫn là toàn bộ đơn trong phạm vi.
- Ghế bán đếm `booking_seat` của đơn PAID, không dùng trạng thái frontend/Redis. Capacity đếm bảng `seat`, một lần/suất, không tin `room.total_seats`. Nhóm thấp theo movie × ISO weekday (1=Monday, 7=Sunday) × TimeSlot. Occupancy nhóm là tổng tickets / tổng capacity; nhóm capacity=0 không tạo khuyến nghị. Không nhân dòng khi join bắp nước.
- Concession `price` là **tổng dòng**, được `saveBookingCombos/saveWalkInCombos/saveBookingProducts` ghi từ `getTotalPrice`; revenue = SUM(price), quantity = SUM(quantity). Đây là gross dòng bắp nước trước voucher chung của đơn; không tự phân bổ discount xuống item. Attach rate = đơn PAID có cả vé và bắp nước / đơn PAID có vé. Items sort revenue giảm dần, item ID làm tie-break.
- TimeSlot: MORNING [00,12), AFTERNOON [12,18), EVENING [18,22), LATE [22,24), theo giờ bắt đầu; phù hợp ADR 0009.
- Forecast lấy tám tuần lịch Monday–Sunday đã hoàn tất, bỏ tuần hiện tại. Mean/min/max cùng weekday; range là min/max quan sát, **không phải khoảng tin cậy thống kê**. Revenue bắt đầu từ tuần có giao dịch đầu tiên quan sát trong cửa sổ, điền ngày không bán =0; các tuần trước đó coi là thiếu lịch sử. Occupancy bỏ ngày capacity=0, dùng tỷ lệ tổng ngày; tùy chọn movieId lọc cả lịch sử và lịch tương lai. `weeksUsed` <2 => insufficientHistory. Không có lịch sử trả 0 kèm cờ, không diễn giải thành bảo đảm doanh thu bằng 0. Revenue forecast từ ngày mai; occupancy cho hôm nay đến +30. ExpectedTickets = estimate × capacity lịch đã có, HALF_UP đến vé nguyên. Revenue totals làm tròn hai chữ số HALF_UP, tỷ lệ nhóm bốn chữ số; baseline mean hai chữ số.
- Rule constants trong BusinessReportService: LOW <30%, HIGH ≥80%; ≥60% mẫu thấp/cao, tối thiểu ba suất/nhóm. Confidence LOW=3–4, MEDIUM=5–7, HIGH≥8 mẫu. Chỉ gợi ý ưu đãi khi nhóm persistently low và cùng phim có nhóm khác ≥80%. Nếu occupancy <15% gợi ý 15–20%; còn lại 5–10%. Không tính lợi nhuận, không cam kết hiệu quả, không tạo voucher/sửa lịch. Past promotion effect là trung bình net/đơn có và không voucher nếu cả hai có mẫu; so sánh quan sát, không phải nhân quả.
- Brief mặc định 14 ngày bao gồm hôm nay; movie facts từ SQL, bestWindows theo occupancy giảm dần (tối đa năm), active promotions toàn hệ thống vì voucher không có cinema_id; upcomingShowtimes chỉ đếm lịch chưa bắt đầu, không hủy.
- Tất cả báo cáo dùng scope resolver chung giữ nguyên hành vi cũ: ADMIN toàn chuỗi hoặc một rạp; MANAGER ép rạp được giao, khác rạp 403; STAFF/CLIENT 403, anonymous 401. Validation ngày tối đa 92, forecast horizon 1–90, occupancy forecast +30, weeks 2–8, trending limit 1–20. Spring Security khai báo marketing/dashboard trước `/api/admin/**`.

## Marketing và dữ liệu riêng tư

Backend chỉ gửi `{brief, channel, tone}` đến AI bằng internal token; không gửi principal, email hoặc access token. Limit 10 bản nháp/tài khoản/giờ lịch, in-memory tại từng JVM; reset theo giờ UTC (ranh giới giờ cũng trùng giờ Việt Nam). Chưa phải quota phân tán nhiều replica. HTTP đến AI diễn ra sau khi transaction đọc brief kết thúc.

`POST /v1/marketing/draft` yêu cầu internal token. Dùng base model trong `disable_adapter()` và chung inference lock, greedy, tối đa 512 token. Pydantic kiểm schema/giới hạn độ dài SMS≤160, poster headline≤60/subline≤90/cta≤30. Prompt coi brief là dữ liệu. Grounding bảo thủ: chỉ ghép nguyên văn fact phim và cụm từ an toàn; số/giá/ngày/claim mới đều bị loại. Sinh sai JSON hoặc thêm claim sẽ repair bằng mẫu dữ kiện, không retry vô hạn. Cách này hạn chế sự đa dạng copy; tone được đưa vào prompt. Mock không inference. Nhãn hiển thị luôn “Bản nháp — cần duyệt trước khi đăng”. Không đăng bài.

SQL insight/brief không join user và không chọn thông tin khách hàng. DTO public trending chỉ có rank, movieId, title, poster, status; executor whitelist loại count/revenue/PII ngoài schema. AI chặn email/điện thoại/mã booking trong textual brief trước inference; metrics giữ allowlist label, thêm tool và guard mới, không đưa câu hỏi/ID/token thành label.

## Policy DRAFT

Resource version `2026-12-23.v1` tại Backend `resources/policies/vi.yaml` (JSON là YAML hợp lệ). Tái sử dụng nguyên ý bản dự thảo trong Data `docs/policies/*.md`. Cả bảy topic **đều DRAFT**: refund_exchange, age_rating, food_and_drink, membership_points, payment_methods, ticket_pickup, other. Chưa có chính sách đã duyệt đủ căn cứ để đưa mức phí/thời hạn/điều kiện cụ thể; response giữ rõ trạng thái và phiên bản.

## Routing xác định và RC10

Chuẩn hóa bỏ dấu/case, keyword trong `business_routing.yaml`:

| Nhóm | Ví dụ keyword | Tool |
|---|---|---|
| Vắng | suất vắng, lấp đầy thấp, công suất thấp | get_low_occupancy_showtimes |
| Lịch | tối ưu lịch chiếu, gộp suất, tăng suất | recommend_showtime_changes |
| Ưu đãi | gợi ý khuyến mãi, đề xuất khuyến mãi | suggest_promotions |
| Bắp nước | doanh thu bắp nước, hiệu quả combo | get_concession_performance |
| Brief | marketing brief, brief phim, thông tin tiếp thị | get_marketing_brief |
| Draft | viết quảng cáo, soạn quảng cáo, viết poster/facebook/sms | draft_marketing_copy |

ADMIN/MANAGER mới vào executor; STAFF từ chối trước khi lấy catalogue, CLIENT không đi route business. Branch directory và movie catalogue lấy live Backend; phim phải khớp tên duy nhất, thiếu/không rõ hỏi lại kèm tối đa năm tên thật. Lượt trả lời clarification được ghép lại. Mặc định báo cáo/brief 14 ngày; khuyến nghị 8 tuần; draft Facebook/friendly. Hỗ trợ ISO, DD/MM[/YYYY], hôm nay/hôm qua, tuần này/trước, tháng này, N ngày qua; khoảng đảo ngược hỏi sửa. Manager bị ép chi nhánh kể cả khi câu hỏi không nêu rạp. Probe bổ sung tất cả năng lực ở bốn role, khác chi nhánh, thiếu phim, policy và trending.

Đặc tả Data và hướng dẫn tạo dataset ứng viên: `cinezo-cinema-platform-data/docs/2026-12-23-rc10-dataset-preparation.md`. Không chạy generation/training. Giai đoạn chuẩn bị vẫn phải review dependency lookup của movie_id trước khi đưa nhãn vào first-turn training; không nới validator. Không có RC10 adapter/benchmark thật trong task.

## Ví dụ API

Toàn bộ số, phim, code trong ví dụ dưới đây là **dữ liệu giả**, minh họa payload; không phải kết quả đo runtime. Các endpoint admin ví dụ dùng tài khoản MANAGER rạp 1 nếu bỏ cinemaId; ADMIN bỏ cinemaId sẽ nhận null/toàn chuỗi.

### `GET /api/admin/dashboard/reports/promotions?startDate=2026-12-01&endDate=2026-12-14&cinemaId=1&code=DEMO10`

```json
{
  "message": "Success",
  "data": {
    "startDate": "2026-12-01",
    "endDate": "2026-12-14",
    "cinemaId": 1,
    "paidBookings": 10,
    "promotedBookings": 2,
    "promotionShare": 0.2,
    "totalDiscount": 20000,
    "grossRevenue": 1020000,
    "netRevenue": 1000000,
    "promotions": [
      {
        "code": "DEMO10",
        "uses": 2,
        "totalDiscount": 20000,
        "grossRevenue": 220000,
        "netRevenue": 200000
      }
    ]
  }
}
```

### `GET /api/admin/dashboard/reports/revenue-forecast?horizonDays=1&cinemaId=1`

```json
{
  "message": "Success",
  "data": {
    "cinemaId": 1,
    "method": "same_weekday_mean_min_max_8_completed_weeks",
    "weeksUsed": 8,
    "insufficientHistory": false,
    "total": 1000000,
    "low": 800000,
    "high": 1200000,
    "days": [
      {
        "date": "2026-12-24",
        "estimate": 1000000,
        "low": 800000,
        "high": 1200000,
        "weeksUsed": 8,
        "insufficientHistory": false
      }
    ]
  }
}
```

### `GET /api/admin/dashboard/reports/occupancy-forecast?date=2026-12-24&cinemaId=1&movieId=10`

```json
{
  "message": "Success",
  "data": {
    "cinemaId": 1,
    "movieId": 10,
    "date": "2026-12-24",
    "method": "same_weekday_mean_min_max_8_completed_weeks",
    "estimate": 0.5,
    "low": 0.3,
    "high": 0.7,
    "weeksUsed": 8,
    "insufficientHistory": false,
    "scheduledCapacity": 200,
    "expectedTickets": 100
  }
}
```

### `GET /api/public/movies/trending?limit=10`

```json
{
  "message": "Success",
  "data": [
    {
      "rank": 1,
      "movieId": 10,
      "title": "Phim Minh Họa",
      "poster": "/demo/poster.jpg",
      "status": "NOW_SHOWING"
    }
  ]
}
```

### `GET /api/public/policies?topic=refund_exchange`

```json
{
  "message": "Success",
  "data": {
    "version": "2026-12-23.v1",
    "topic": "refund_exchange",
    "status": "DRAFT",
    "text": "DRAFT — cần duyệt. Các yêu cầu hoàn hoặc đổi vé cần đối chiếu chính sách đã duyệt."
  }
}
```

### `GET /api/admin/dashboard/insights/low-occupancy?startDate=2026-12-01&endDate=2026-12-14&threshold=0.3`

```json
{
  "message": "Success",
  "data": {
    "startDate": "2026-12-01",
    "endDate": "2026-12-14",
    "cinemaId": 1,
    "items": [
      {
        "movieId": 10,
        "title": "Phim Minh Họa",
        "weekday": 3,
        "timeSlot": "AFTERNOON",
        "showtimes": 8,
        "capacity": 800,
        "tickets": 80,
        "avgOccupancy": 0.1,
        "lowSamples": 8,
        "highSamples": 0
      }
    ]
  }
}
```

### `GET /api/admin/dashboard/insights/showtime-recommendations?weeks=8`

```json
{
  "message": "Success",
  "data": {
    "cinemaId": 1,
    "weeks": 8,
    "items": [
      {
        "action": "REDUCE_OR_MERGE",
        "reasonKey": "PERSISTENT_LOW",
        "confidence": "HIGH",
        "evidence": {
          "movieId": 10,
          "title": "Phim Minh Họa",
          "weekday": 3,
          "timeSlot": "AFTERNOON",
          "showtimes": 8,
          "capacity": 800,
          "tickets": 80,
          "avgOccupancy": 0.1,
          "lowSamples": 8,
          "highSamples": 0
        },
        "discountLowPercent": null,
        "discountHighPercent": null
      }
    ],
    "pastPromotions": null,
    "promotionEffect": null
  }
}
```

### `GET /api/admin/dashboard/insights/promotion-suggestions?weeks=8`

```json
{
  "message": "Success",
  "data": {
    "cinemaId": 1,
    "weeks": 8,
    "items": [
      {
        "action": "SUGGEST_DISCOUNT_WINDOW",
        "reasonKey": "LOW_WITH_DEMAND_ELSEWHERE",
        "confidence": "HIGH",
        "evidence": {
          "movieId": 10,
          "title": "Phim Minh Họa",
          "weekday": 3,
          "timeSlot": "AFTERNOON",
          "showtimes": 8,
          "capacity": 800,
          "tickets": 80,
          "avgOccupancy": 0.1,
          "lowSamples": 8,
          "highSamples": 0
        },
        "discountLowPercent": 15,
        "discountHighPercent": 20
      }
    ],
    "pastPromotions": {
      "startDate": "2026-12-01",
      "endDate": "2026-12-14",
      "cinemaId": 1,
      "paidBookings": 10,
      "promotedBookings": 2,
      "promotionShare": 0.2,
      "totalDiscount": 20000,
      "grossRevenue": 1020000,
      "netRevenue": 1000000,
      "promotions": [
        {
          "code": "DEMO10",
          "uses": 2,
          "totalDiscount": 20000,
          "grossRevenue": 220000,
          "netRevenue": 200000
        }
      ]
    },
    "promotionEffect": {
      "promotionBookings": 2,
      "otherBookings": 8,
      "promotionAverageNet": 100000,
      "otherAverageNet": 100000,
      "method": "observed_average_net_per_paid_booking_not_causal"
    }
  }
}
```

### `GET /api/admin/dashboard/reports/concessions?startDate=2026-12-01&endDate=2026-12-14`

```json
{
  "message": "Success",
  "data": {
    "startDate": "2026-12-01",
    "endDate": "2026-12-14",
    "cinemaId": 1,
    "ticketOrders": 10,
    "ordersWithConcessions": 4,
    "attachRate": 0.4,
    "revenue": 500000,
    "items": [
      {
        "kind": "COMBO",
        "itemId": 1,
        "name": "Combo minh họa",
        "quantity": 10,
        "revenue": 500000
      }
    ]
  }
}
```

### `GET /api/admin/marketing/brief?movieId=10&cinemaId=1`

```json
{
  "message": "Success",
  "data": {
    "cinemaId": 1,
    "startDate": "2026-12-10",
    "endDate": "2026-12-23",
    "movie": {
      "movieId": 10,
      "title": "Phim Minh Họa",
      "genres": "Drama",
      "duration": 90,
      "rating": "T13",
      "synopsis": "Câu chuyện gia đình.",
      "releaseDate": "2026-12-01",
      "status": "NOW_SHOWING"
    },
    "tickets": 80,
    "netRevenue": 5000000,
    "bestWindows": [
      {
        "movieId": 10,
        "title": "Phim Minh Họa",
        "weekday": 3,
        "timeSlot": "AFTERNOON",
        "showtimes": 8,
        "capacity": 800,
        "tickets": 80,
        "avgOccupancy": 0.1,
        "lowSamples": 8,
        "highSamples": 0
      }
    ],
    "activePromotions": [
      {
        "code": "DEMO10",
        "description": "Ưu đãi minh họa",
        "discountType": "PERCENT",
        "discountValue": 10
      }
    ],
    "upcomingShowtimes": 3
  }
}
```

### `POST /api/admin/marketing/drafts`

Body: `{"movieId":10,"cinemaId":1,"channel":"sms","tone":"friendly"}`

```json
{
  "message": "Success",
  "data": {
    "drafts": {
      "text": "Cinezo: Phim Minh Họa. Xem lịch chiếu."
    },
    "brief": {
      "cinemaId": 1,
      "startDate": "2026-12-10",
      "endDate": "2026-12-23",
      "movie": {
        "movieId": 10,
        "title": "Phim Minh Họa",
        "genres": "Drama",
        "duration": 90,
        "rating": "T13",
        "synopsis": "Câu chuyện gia đình.",
        "releaseDate": "2026-12-01",
        "status": "NOW_SHOWING"
      },
      "tickets": 80,
      "netRevenue": 5000000,
      "bestWindows": [
        {
          "movieId": 10,
          "title": "Phim Minh Họa",
          "weekday": 3,
          "timeSlot": "AFTERNOON",
          "showtimes": 8,
          "capacity": 800,
          "tickets": 80,
          "avgOccupancy": 0.1,
          "lowSamples": 8,
          "highSamples": 0
        }
      ],
      "activePromotions": [
        {
          "code": "DEMO10",
          "description": "Ưu đãi minh họa",
          "discountType": "PERCENT",
          "discountValue": 10
        }
      ],
      "upcomingShowtimes": 3
    },
    "notice": "Bản nháp — cần duyệt trước khi đăng"
  }
}
```

AI internal example: `POST /v1/marketing/draft`, header `X-Cinezo-Internal-Token` (giá trị từ cấu hình, không ghi ở đây), body `{brief: <brief ở trên>, channel: "sms", tone: "friendly"}`; response `{"drafts":{"text":"Cinezo: Phim Minh Họa. Xem lịch chiếu."}}`.

## Kiểm chứng

- Backend: `JAVA_HOME=/opt/intellij/jbr ./mvnw test` (Java 25), full suite gồm architecture: 300 test, 0 failure/error, 5 skip theo điều kiện hiện có. Đã kiểm quyền/scope/validation từng endpoint, SQL H2 seeded, helper edge cases và request AI chỉ chứa brief/channel/tone; test mới mang ngày 23/12.
- AI: `ruff check .`, `ruff format --check .`, `mypy` đều pass; `pytest -q` offline: 473 pass, 15 warning liên quan NVML/deprecated torch trong test có sẵn. Không chạy pipeline training/generation dữ liệu.
- Data: full `pytest -q`: 238 pass, 1 fail có sẵn tại `test_eda_notebooks.py::test_source_notebooks_and_strip_configuration`: notebook kernelspec `python3` thay vì `cinezo-data`. Không sửa notebook của người dùng. Các validator/spec/contract tests chọn riêng: 30 pass; ruff/format/mypy toàn Data pass.
- DevOps: `python3 -m unittest discover -s tests`: 40 pass; không sửa file DevOps trong task.
- `git diff --check` pass. RC9 serving contract không có diff; SHA-256 tất cả source/config trong RC9 release manifest khớp file hiện tại.
- Không deploy; không chạy model GPU thật hoặc tạo adapter/dataset. Kết quả forecast/recommendation là deterministic baseline/rule, không phải ML mới được huấn luyện.

## File thay đổi

Snapshot `git status --short` dưới đây gồm **cả thay đổi có sẵn**. Có sẵn trước task: AI manifest/docs/pyproject/uv.lock và metrics trong app/model/orchestrator/tools, metrics.py/test 22/12; hai notebook Data; các file DevOps và dashboard metrics. Không revert chúng. Những file mới/thay đổi còn lại thuộc change set này.

```text
 M cinezo-cinema-platform-ai/configs/business_routing.yaml
 M cinezo-cinema-platform-ai/configs/reply_templates.yaml
 M cinezo-cinema-platform-ai/deploy/2026-12-18-release-rc9.json
 M cinezo-cinema-platform-ai/deploy/write_release_manifest.py
 M cinezo-cinema-platform-ai/docs/2026-12-18-release-rc9.md
 M cinezo-cinema-platform-ai/pyproject.toml
 M cinezo-cinema-platform-ai/scripts/2026-12-16-assistant-probe.py
 M cinezo-cinema-platform-ai/src/cinezo_ai/assistant/app.py
 M cinezo-cinema-platform-ai/src/cinezo_ai/assistant/model.py
 M cinezo-cinema-platform-ai/src/cinezo_ai/assistant/orchestrator.py
 M cinezo-cinema-platform-ai/src/cinezo_ai/assistant/read_api.py
 M cinezo-cinema-platform-ai/src/cinezo_ai/assistant/routing.py
 M cinezo-cinema-platform-ai/src/cinezo_ai/assistant/settings.py
 M cinezo-cinema-platform-ai/src/cinezo_ai/assistant/tools.py
 M cinezo-cinema-platform-ai/src/cinezo_ai/mock_tools.py
 M cinezo-cinema-platform-ai/tests/test_2026_12_15_assistant_business.py
 M cinezo-cinema-platform-ai/tests/test_2026_12_15_assistant_service.py
 M cinezo-cinema-platform-ai/tests/test_2026_12_15_terminal_tool_results.py
 M cinezo-cinema-platform-ai/tests/test_2026_12_17_business_routes.py
 M cinezo-cinema-platform-ai/uv.lock
 M cinezo-cinema-platform-backend/src/main/java/com/cinezo/security/SecurityConfig.java
 M cinezo-cinema-platform-backend/src/main/java/com/cinezo/service/reporting/DashboardService.java
 M cinezo-cinema-platform-data/notebooks/02_quality_outliers.ipynb
 M cinezo-cinema-platform-data/reports/notebooks/01_overview.ipynb
 M cinezo-cinema-platform-devops/.env.prod.example
 M cinezo-cinema-platform-devops/compose.prod.yaml
 M cinezo-cinema-platform-devops/compose.yaml
 M cinezo-cinema-platform-devops/deploy/2026-12-18-bootstrap-oracle.sh
 M cinezo-cinema-platform-devops/deploy/2026-12-20-bootstrap-home.sh
 M cinezo-cinema-platform-devops/docs/2026-12-20-home-deploy.md
 M cinezo-cinema-platform-devops/monitoring/prometheus.yml
?? cinezo-cinema-platform-ai/configs/serving/2026-12-23-rc10-serving-contract.json
?? cinezo-cinema-platform-ai/src/cinezo_ai/assistant/business_catalogue.py
?? cinezo-cinema-platform-ai/src/cinezo_ai/assistant/business_mock.py
?? cinezo-cinema-platform-ai/src/cinezo_ai/assistant/business_render.py
?? cinezo-cinema-platform-ai/src/cinezo_ai/assistant/business_routes.py
?? cinezo-cinema-platform-ai/src/cinezo_ai/assistant/marketing.py
?? cinezo-cinema-platform-ai/src/cinezo_ai/assistant/metrics.py
?? cinezo-cinema-platform-ai/tests/test_2026_12_22_assistant_metrics.py
?? cinezo-cinema-platform-ai/tests/test_2026_12_23_business_capabilities.py
?? cinezo-cinema-platform-backend/src/main/java/com/cinezo/controllers/PublicAssistantReadController.java
?? cinezo-cinema-platform-backend/src/main/java/com/cinezo/controllers/admin/BusinessReportController.java
?? cinezo-cinema-platform-backend/src/main/java/com/cinezo/controllers/admin/MarketingController.java
?? cinezo-cinema-platform-backend/src/main/java/com/cinezo/dtos/reporting/BusinessReports.java
?? cinezo-cinema-platform-backend/src/main/java/com/cinezo/dtos/reporting/MarketingDraftRequest.java
?? cinezo-cinema-platform-backend/src/main/java/com/cinezo/dtos/reporting/MarketingDraftResponse.java
?? cinezo-cinema-platform-backend/src/main/java/com/cinezo/helpers/
?? cinezo-cinema-platform-backend/src/main/java/com/cinezo/repositories/reporting/BusinessReportRepository.java
?? cinezo-cinema-platform-backend/src/main/java/com/cinezo/service/assistant/MarketingDraftService.java
?? cinezo-cinema-platform-backend/src/main/java/com/cinezo/service/reporting/BusinessReportService.java
?? cinezo-cinema-platform-backend/src/main/java/com/cinezo/service/reporting/PublicAssistantReadService.java
?? cinezo-cinema-platform-backend/src/main/java/com/cinezo/service/reporting/ReportScopeResolver.java
?? cinezo-cinema-platform-backend/src/main/resources/policies/
?? cinezo-cinema-platform-backend/src/test/java/com/cinezo/controllers/admin/BusinessReports2026_12_23ControllerTest.java
?? cinezo-cinema-platform-backend/src/test/java/com/cinezo/helpers/
?? cinezo-cinema-platform-backend/src/test/java/com/cinezo/repositories/reporting/BusinessReports2026_12_23SqlTest.java
?? cinezo-cinema-platform-backend/src/test/java/com/cinezo/service/assistant/MarketingDraft2026_12_23Test.java
?? cinezo-cinema-platform-backend/src/test/java/com/cinezo/service/reporting/BusinessReports2026_12_23ServiceTest.java
?? cinezo-cinema-platform-data/contracts/rc10/
?? cinezo-cinema-platform-data/docs/2026-12-23-rc10-dataset-preparation.md
?? cinezo-cinema-platform-data/scenarios/rc10/
?? cinezo-cinema-platform-data/tests/test_2026_12_23_rc10_specs.py
?? cinezo-cinema-platform-devops/monitoring/grafana/dashboards/assistant.json
?? cinezo-cinema-platform-devops/tests/test_2026_12_22_observability.py
?? cinezo-cinema-platform-docs/reports/backend/2026-12-23-assistant-business-capabilities.md
```

## Giới hạn xác minh và bàn giao

Không deploy hoặc gọi inference GPU thật/payment/provider; không thay business state. Mock/SQL H2 PostgreSQL-mode kiểm logic đọc; chưa chạy truy vấn trên PostgreSQL production hoặc đo EXPLAIN/hiệu năng. In-memory quota chỉ theo một JVM. Hợp đồng RC10 đã chuẩn bị, chưa có adapter RC10 để kích hoạt. Policy cần chủ dự án duyệt. Data full-suite còn lỗi notebook có sẵn, được giữ nguyên theo yêu cầu. Không commit.
