# Sửa review business assistant và hardening — 23/12/2026

Codex · `dev/codeser` · một change set tiếp tục cây chưa commit · không commit, không huấn luyện, không sửa UI component hoặc `.env` thật. Báo cáo này cập nhật các kết luận của change set business-capabilities trước đó. Giữ nguyên notebook Data và thay đổi ngoài phạm vi.

## Kết quả

- Period parser hỗ trợ tháng trước; tháng N[/YYYY] (lần gần nhất không ở tương lai, tháng hiện tại tính đến hôm nay); quý này/trước; năm nay; N ngày/tuần/tháng qua. N tháng là cửa sổ lùi theo tháng lịch, bao gồm hôm nay. Kỳ chưa hiểu, ngày tương lai hoặc hơn 92 ngày phải hỏi lại. Default 14 ngày chỉ khi không có biểu thức thời gian; câu trả lời follow-up thay thế kỳ sai cũ. API khuyến nghị vẫn chỉ nhận 2–8 tuần hoàn tất: thời gian khác sẽ được hỏi lại. Mọi reply báo cáo có `dd/mm/yyyy–dd/mm/yyyy`; bản quảng cáo không chèn kỳ báo cáo vận hành.
- Routing dùng nhóm động từ/ý định + đối tượng, bỏ dấu/case; ưu tiên booking-code. Negative tests giữ câu doanh thu, lịch chiếu và ghế ở route cũ. Nhận title dài nhất trong các match lồng nhau; Mai trong “ngày mai” không là phim, còn “phim Mai” và “phim Ngày Mai” được nhận đúng. Catalogue live chỉ đề xuất tối đa năm phim NOW_SHOWING/COMING_SOON.
- Prompt quảng cáo chỉ nhận title, genres, duration, rating, synopsis, release date, active promotions; không có tickets/netRevenue/bestWindows/occupancy/upcomingShowtimes/cinemaId/kỳ báo cáo. Brief đầy đủ được xác thực ở biên nội bộ, chỉ projection public vào prompt. Prose tự nhiên được phép; validator chặn số/giá/%/ngày/URL/email/phone/code mới, số liệu vận hành và claim chưa có căn cứ. Có thêm test phần trăm viết bằng chữ và URL không có scheme. Đây là guard theo quy tắc, không phải bằng chứng ngữ nghĩa hoàn hảo; vẫn bắt buộc duyệt nội dung.
- Base model tắt adapter trong cùng inference lock; sampling 0,7 / top_p 0,9; budget SMS 128, poster 256, Facebook 512 token. Retry đúng một lần với lý do an toàn, sau đó template. API trả `source: model|template`; reply hiển thị “Nguồn: mô hình/mẫu dữ kiện” và “Bản nháp — cần duyệt trước khi đăng”. Mock không inference GPU.
- Draft tool có `CINEZO_ASSISTANT_DRAFT_TIMEOUT_S=120` (phải nhỏ hơn 170); tool khác giữ 8 giây. Có thông báo timeout rõ ràng. Tiền dùng `15.234.567 đ`, tỷ lệ `40%` hoặc dấu phẩy thập phân, khung giờ/confidence/status/method dịch sang tiếng Việt; forecast method là “trung bình cùng thứ trong 8 tuần gần nhất”. Greeting/permissions MANAGER/ADMIN có khả năng và ví dụ mới.
- Policy resource chứa status từng topic. Tất cả bảy topic hiện vẫn DRAFT: public API trả metadata, không trả text; executor cũng loại text DRAFT nếu backend gửi thừa. Chỉ APPROVED có text. Trợ lý báo chính sách chính thức chưa công bố và hướng dẫn đến quầy. Test APPROVED dùng fixture riêng, không tự phê duyệt policy thật.
- `revenueBasis` trên promotions/forecast/brief là NET_ORDER_INCLUDING_CONCESSIONS; concession report là GROSS_CONCESSION_LINES. Reply nói rõ cơ sở. Doanh thu cũ vẫn là tổng `seat_price` (doanh thu vé); không đổi phép tính. Code feature được format, method camelCase, public controller chuyển về controllers/client.

## Production hardening

Springdoc api-docs/swagger-ui tắt ở prod; kiểm HTTP thật qua MockMvc với prod profile trả 404. Bổ sung handler tài nguyên không tồn tại để không bị catch-all đổi thành 500.

Filter chạy sau xác thực JWT, quota theo principal đã xác thực, không dùng user ID/header do caller cung cấp. In-memory bounded tối đa 20.000 khóa; fixed window từ request đầu tiên, key hết hạn được dọn khi có request; hết chỗ từ chối 429, không evict quota sống. Từng JVM có quota riêng. `app.rate-limit.enabled/max-keys` và các rule `login`, `registration`, `refresh`, `api`, `assistant-ip`, `assistant-user`, `assistant-daily`, `marketing-user` cấu hình được `limit/window` (Spring duration).

| Phạm vi | Mặc định |
|---|---|
| Login | 10/phút/IP |
| Register, forgot (bucket riêng) | 5/10 phút/IP |
| Refresh | 30/phút/IP |
| API khác | 120/phút/IP |
| Assistant | 20/phút/IP, 6/phút + 60/ngày/người dùng |
| Marketing drafts | 10/giờ/người dùng |

Prod lấy địa chỉ XFF cuối cùng của header cuối cùng, chỉ literal IP, không resolve hostname; non-prod bỏ giá trị XFF và dùng remote address. Thiếu XFF coi là internal Docker/SSR và bỏ quota IP, **vẫn áp quota người dùng**. Header có nhưng sai/blank dùng remote address. Ingress phải append địa chỉ quan sát vào XFF; backend không được mở trực tiếp. Test xoay giá trị spoof bên trái, header nhiều dòng, non-prod spoof, key cap/expiry, callback exclusion, per-user sau security chain. Payment IPN/return và OPTIONS được loại. 429 có JSON + Retry-After, không log token/password/body. HourlyRateLimiter cũ được thay bằng cơ chế chung này.

Frontend config phát nosniff, Referrer-Policy strict-origin-when-cross-origin, X-Frame-Options DENY, Permissions-Policy tắt camera/microphone/geolocation, HSTS một năm/includeSubDomains; chưa CSP. Không sửa component.

Prometheus/Grafana có network monitoring không internal, vẫn giữ application internal để scrape; publish loopback 127.0.0.1. Assistant/GPU exporter chỉ application và không publish cổng. Đã bổ sung Public exposure hardening và curl checks vào `devops/docs/2026-12-20-home-deploy.md`.

GPU image có cinezo UID/GID 1000, USER cinezo:cinezo, HOME /home/cinezo; COPY source/config dùng a+rX. Pin Dockerfile frontend 1.14 vì symbolic chmod cần phiên bản này theo [Dockerfile reference](https://docs.docker.com/reference/dockerfile/#copy---chmod). Build vẫn có thể cần tải/cache frontend BuildKit; chưa build image GPU thật.

RC9 serving contract giữ nguyên byte, không kích hoạt RC10. Release manifest tái tạo, bao gồm hash Dockerfiles và runtime/config hiện tại.

## Kiểm chứng

- Backend full `JAVA_HOME=/opt/intellij/jbr ./mvnw test`: **308 test, 0 failure/error, 5 skip**. Gồm architecture, prod Swagger 404, quota sau JWT, IP spoof và policy APPROVED/DRAFT. Các transport tests cũ tắt quota riêng để kiểm lỗi upstream độc lập; production integration tests giữ quota bật.
- AI offline `pytest -q`: **532 pass**, 15 warning NVML/Torch có sẵn; `ruff check .`, `ruff format --check .`, `mypy`: pass (29 source files). Hợp đồng RC9 không đổi. RC9 release hash kiểm khớp, cả Dockerfile.
- Frontend `npm run lint`: **0 error, 52 warning có sẵn**; `npx tsc --noEmit`: pass; `npm run build`: pass (Next webpack, build static/dynamic routes). `node --test tests/2026-12-23-security-headers.test.mjs`: 1 pass.
- DevOps `python3 -m unittest discover -s tests`: **42 pass**. Compose config: none=4 service, ai-local=6, monitoring=6, cả hai=8; tất cả hợp lệ. Không in output cấu hình có giá trị credential; dùng fixture validation-only.
- `git diff --check`: pass. Không có commit hoặc chỉnh `.env` thật. Không chạy pipeline huấn luyện/generation dataset.

## Reply mẫu cho toàn bộ câu hỏi A3

Dữ liệu giả, role MANAGER rạp 1, mốc 23/12/2026. Dùng model stub và validator/renderer thật để minh họa, **không phải số liệu chạy production hoặc suy luận GPU**. Tên X và tất cả số liệu dưới đây là fixture.

### Viết bài đăng Facebook cho phim X

> Bản nháp — cần duyệt trước khi đăng
> Nguồn: mô hình.
> Cùng hẹn nhau xem X
> Chia sẻ khoảnh khắc điện ảnh tại Cinezo
> Dành thời gian bên những người bạn yêu quý, cùng khám phá câu chuyện gia đình trong X. Xem lịch chiếu và chọn buổi hẹn phù hợp nhé!
> Xem lịch chiếu
> #Cinezo

### Viết caption cho phim X

> Bản nháp — cần duyệt trước khi đăng
> Nguồn: mô hình.
> Cùng hẹn nhau xem X
> Chia sẻ khoảnh khắc điện ảnh tại Cinezo
> Dành thời gian bên những người bạn yêu quý, cùng khám phá câu chuyện gia đình trong X. Xem lịch chiếu và chọn buổi hẹn phù hợp nhé!
> Xem lịch chiếu
> #Cinezo

### Viết nội dung poster cho phim X

> Bản nháp — cần duyệt trước khi đăng
> Nguồn: mô hình.
> Hẹn gặp nhau cùng X
> Một lời hẹn điện ảnh cùng bạn bè tại Cinezo
> Xem lịch chiếu
> Tiêu đề trên, ảnh phim ở giữa, lời mời phía dưới.

### Làm poster phim X

> Bản nháp — cần duyệt trước khi đăng
> Nguồn: mô hình.
> Hẹn gặp nhau cùng X
> Một lời hẹn điện ảnh cùng bạn bè tại Cinezo
> Xem lịch chiếu
> Tiêu đề trên, ảnh phim ở giữa, lời mời phía dưới.

### Soạn tin nhắn SMS quảng bá phim X

> Bản nháp — cần duyệt trước khi đăng
> Nguồn: mô hình.
> Hẹn nhau tại Cinezo cùng X! Một buổi xem phim, thêm thời gian bên nhau. Xem lịch chiếu và chọn buổi hẹn phù hợp nhé.

### Nên khuyến mãi khung giờ nào?

> 26/10/2026–20/12/2026
> Cân nhắc ưu đãi theo khung giờ: Cửa sổ vắng nhưng phim có nhu cầu cao ở khung khác. X · Thứ tư · buổi chiều: 80/800 ghế (10%), 8 suất; độ tin cậy cao; gợi ý giảm 15–20%.

### Khung giờ nào vắng khách?

> 10/12/2026–23/12/2026
> X · Thứ tư · buổi chiều: 80/800 ghế (10%), 8 suất

### Suất nào ít khách nhất?

> 10/12/2026–23/12/2026
> X · Thứ tư · buổi chiều: 80/800 ghế (10%), 8 suất

### Suất chiếu nào nên bỏ bớt?

> 26/10/2026–20/12/2026
> Cân nhắc giảm hoặc gộp suất: Ít nhất 60% mẫu có lấp đầy dưới 30%. X · Thứ tư · buổi chiều: 80/800 ghế (10%), 8 suất; độ tin cậy cao.

### Bắp nước bán được bao nhiêu?

> 10/12/2026–23/12/2026
> Bắp nước: doanh thu 15.234.567 đ; đơn kèm bắp nước 4/10; tỷ lệ 40%.
> Combo minh họa: 10, doanh thu 15.234.567 đ
> Doanh thu dòng bắp nước trước giảm giá chung của đơn.

### Combo nào bán chạy nhất?

> 10/12/2026–23/12/2026
> Bắp nước: doanh thu 15.234.567 đ; đơn kèm bắp nước 4/10; tỷ lệ 40%.
> Combo minh họa: 10, doanh thu 15.234.567 đ
> Doanh thu dòng bắp nước trước giảm giá chung của đơn.

## Ba bản nháp theo kênh

Các bản minh họa đã qua validator; human review vẫn bắt buộc.

### facebook

```json
{
  "source": "model",
  "drafts": {
    "headline": "Cùng hẹn nhau xem X",
    "tagline": "Chia sẻ khoảnh khắc điện ảnh tại Cinezo",
    "body": "Dành thời gian bên những người bạn yêu quý, cùng khám phá câu chuyện gia đình trong X. Xem lịch chiếu và chọn buổi hẹn phù hợp nhé!",
    "call_to_action": "Xem lịch chiếu",
    "hashtags": [
      "#Cinezo"
    ]
  }
}
```

### poster

```json
{
  "source": "model",
  "drafts": {
    "headline": "Hẹn gặp nhau cùng X",
    "subline": "Một lời hẹn điện ảnh cùng bạn bè tại Cinezo",
    "cta": "Xem lịch chiếu",
    "layout_hint": "Tiêu đề trên, ảnh phim ở giữa, lời mời phía dưới."
  }
}
```

### sms

```json
{
  "source": "model",
  "drafts": {
    "text": "Hẹn nhau tại Cinezo cùng X! Một buổi xem phim, thêm thời gian bên nhau. Xem lịch chiếu và chọn buổi hẹn phù hợp nhé."
  }
}
```

## Chưa thực hiện / giới hạn

Không deploy/curl production, không build/chạy container GPU hoặc đo chất lượng base model thật. Test inference dùng stub, kiểm adapter context và sampling arguments. Chưa kiểm khả năng host networking/iptables của máy production; mới xác minh Compose config và test topology. XFF cần được ingress append đúng theo hướng dẫn; curl spoof check đã cung cấp để kiểm sau deploy. Quota theo JVM, không phải quota phân tán. Không tự duyệt policy, không đổi schema RC9 hay chạy dataset generation/training. Frontend có warning lint có sẵn, không sửa component để xóa warning ngoài phạm vi. Data notebook không động vào.

## File thay đổi

Snapshot toàn bộ cây chưa commit, gồm change set trước và file không thuộc task này. Các thay đổi riêng đợt review nằm ở routing/marketing/rendering/settings/tools/app/model/templates/probe/Dockerfile/manifest; DTO/service/controller policy/revenue, rate-limit/SecurityConfig/prod config/handler 404; next.config và test headers; compose prod/test/docs deployment. Không revert notebook Data hoặc các file metrics/security/DevOps có sẵn.

```text
 M cinezo-cinema-platform-ai/configs/business_routing.yaml
 M cinezo-cinema-platform-ai/configs/reply_templates.yaml
 M cinezo-cinema-platform-ai/deploy/2026-12-18-release-rc9.json
 M cinezo-cinema-platform-ai/deploy/Dockerfile.gpu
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
 M cinezo-cinema-platform-ai/src/cinezo_ai/reply_renderer.py
 M cinezo-cinema-platform-ai/tests/test_2026_12_15_assistant_business.py
 M cinezo-cinema-platform-ai/tests/test_2026_12_15_assistant_service.py
 M cinezo-cinema-platform-ai/tests/test_2026_12_15_terminal_tool_results.py
 M cinezo-cinema-platform-ai/tests/test_2026_12_16_zobot_dialogue.py
 M cinezo-cinema-platform-ai/tests/test_2026_12_17_business_routes.py
 M cinezo-cinema-platform-ai/uv.lock
 M cinezo-cinema-platform-backend/src/main/java/com/cinezo/security/SecurityConfig.java
 M cinezo-cinema-platform-backend/src/main/java/com/cinezo/service/reporting/DashboardService.java
 M cinezo-cinema-platform-backend/src/main/java/com/cinezo/ultis/GlobalExceptionHandler.java
 M cinezo-cinema-platform-backend/src/main/resources/application-prod.yml
 M cinezo-cinema-platform-backend/src/test/java/com/cinezo/controllers/client/AssistantControllerTest.java
 M cinezo-cinema-platform-data/notebooks/02_quality_outliers.ipynb
 M cinezo-cinema-platform-data/reports/notebooks/01_overview.ipynb
 M cinezo-cinema-platform-devops/.env.prod.example
 M cinezo-cinema-platform-devops/compose.prod.yaml
 M cinezo-cinema-platform-devops/compose.yaml
 M cinezo-cinema-platform-devops/deploy/2026-12-18-bootstrap-oracle.sh
 M cinezo-cinema-platform-devops/deploy/2026-12-20-bootstrap-home.sh
 M cinezo-cinema-platform-devops/docs/2026-12-20-home-deploy.md
 M cinezo-cinema-platform-devops/monitoring/prometheus.yml
 M cinezo-cinema-platform-frontend/next.config.mjs
?? cinezo-cinema-platform-ai/configs/serving/2026-12-23-rc10-serving-contract.json
?? cinezo-cinema-platform-ai/src/cinezo_ai/assistant/business_catalogue.py
?? cinezo-cinema-platform-ai/src/cinezo_ai/assistant/business_mock.py
?? cinezo-cinema-platform-ai/src/cinezo_ai/assistant/business_render.py
?? cinezo-cinema-platform-ai/src/cinezo_ai/assistant/business_routes.py
?? cinezo-cinema-platform-ai/src/cinezo_ai/assistant/marketing.py
?? cinezo-cinema-platform-ai/src/cinezo_ai/assistant/metrics.py
?? cinezo-cinema-platform-ai/tests/test_2026_12_22_assistant_metrics.py
?? cinezo-cinema-platform-ai/tests/test_2026_12_23_business_capabilities.py
?? cinezo-cinema-platform-ai/tests/test_2026_12_23_business_review.py
?? cinezo-cinema-platform-backend/src/main/java/com/cinezo/controllers/admin/BusinessReportController.java
?? cinezo-cinema-platform-backend/src/main/java/com/cinezo/controllers/admin/MarketingController.java
?? cinezo-cinema-platform-backend/src/main/java/com/cinezo/controllers/client/PublicAssistantReadController.java
?? cinezo-cinema-platform-backend/src/main/java/com/cinezo/dtos/reporting/BusinessReports.java
?? cinezo-cinema-platform-backend/src/main/java/com/cinezo/dtos/reporting/MarketingDraftRequest.java
?? cinezo-cinema-platform-backend/src/main/java/com/cinezo/dtos/reporting/MarketingDraftResponse.java
?? cinezo-cinema-platform-backend/src/main/java/com/cinezo/helpers/
?? cinezo-cinema-platform-backend/src/main/java/com/cinezo/repositories/reporting/BusinessReportRepository.java
?? cinezo-cinema-platform-backend/src/main/java/com/cinezo/security/ratelimit/
?? cinezo-cinema-platform-backend/src/main/java/com/cinezo/service/assistant/MarketingDraftService.java
?? cinezo-cinema-platform-backend/src/main/java/com/cinezo/service/reporting/BusinessReportService.java
?? cinezo-cinema-platform-backend/src/main/java/com/cinezo/service/reporting/PublicAssistantReadService.java
?? cinezo-cinema-platform-backend/src/main/java/com/cinezo/service/reporting/ReportScopeResolver.java
?? cinezo-cinema-platform-backend/src/main/resources/policies/
?? cinezo-cinema-platform-backend/src/test/java/com/cinezo/controllers/admin/BusinessReports2026_12_23ControllerTest.java
?? cinezo-cinema-platform-backend/src/test/java/com/cinezo/helpers/
?? cinezo-cinema-platform-backend/src/test/java/com/cinezo/repositories/reporting/BusinessReports2026_12_23SqlTest.java
?? cinezo-cinema-platform-backend/src/test/java/com/cinezo/security/ProductionExposure2026_12_23Test.java
?? cinezo-cinema-platform-backend/src/test/java/com/cinezo/security/ratelimit/
?? cinezo-cinema-platform-backend/src/test/java/com/cinezo/service/assistant/MarketingDraft2026_12_23Test.java
?? cinezo-cinema-platform-backend/src/test/java/com/cinezo/service/reporting/BusinessReports2026_12_23ServiceTest.java
?? cinezo-cinema-platform-backend/src/test/java/com/cinezo/service/reporting/Policies2026_12_23Test.java
?? cinezo-cinema-platform-data/contracts/rc10/
?? cinezo-cinema-platform-data/docs/2026-12-23-rc10-dataset-preparation.md
?? cinezo-cinema-platform-data/scenarios/rc10/
?? cinezo-cinema-platform-data/tests/test_2026_12_23_rc10_specs.py
?? cinezo-cinema-platform-devops/monitoring/grafana/dashboards/assistant.json
?? cinezo-cinema-platform-devops/tests/test_2026_12_22_observability.py
?? cinezo-cinema-platform-devops/tests/test_2026_12_23_public_exposure.py
?? cinezo-cinema-platform-docs/reports/backend/2026-12-23-assistant-business-capabilities.md
?? cinezo-cinema-platform-docs/reports/backend/2026-12-23-assistant-review-hardening.md
?? cinezo-cinema-platform-frontend/tests/2026-12-23-security-headers.test.mjs
```
