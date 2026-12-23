# Zobot: nhân viên được phân ca theo rạp và ngày

- Agent: Codex — Senior Backend Engineer; phạm vi Backend + AI được người dùng giao trực tiếp.
- Nhánh: `dev/codeser`; trạng thái: READY_FOR_REVIEW.
- Không thực hiện commit/push; không thêm/sửa/chạy migration. Contract RC9 được đối chiếu từng byte.

## Hành vi đã triển khai

`GET /api/admin/dashboard/reports/staff-on-shift?cinemaId=&date=` dùng ReportScopeResolver.
ADMIN bắt buộc chọn rạp, thiếu/rạp không dương trả 400. MANAGER dùng rạp được gán và bị 403
khi yêu cầu rạp khác. STAFF/CLIENT bị 403 trước khi query. Không đăng nhập trả 401.
Ngày mặc định lấy từ Clock inject, quy đổi Asia/Ho_Chi_Minh.

Response data chỉ có cinemaId, date, totalStaff và shifts. Mỗi shift có shiftName, startTime,
endTime, onNow, staff; mỗi staff chỉ có fullName và position. Không đưa entity tài khoản vào response.
DTO và schema AI đều loại account id, phone, email, avatar. Position được dịch sang tiếng Việt khi
Zobot trả lời; dữ liệu lạ/null dùng nhãn chưa cập nhật, không echo giá trị chưa biết.

Tái sử dụng ScheduleRepository, bổ sung một SELECT gộp bằng CTE cho cả headcount và roster.
Headcount tính các tài khoản employee đang active của rạp, gồm ADMIN/MANAGER/STAFF theo nhóm
AccountRoles, kể cả người chưa được phân ca. SQL join role theo tên qua tham số, không hardcode
role_id. Ca CANCELLED, tài khoản khóa, CLIENT và người ở rạp khác không vào roster.
Một nhân viên có assignment lặp không bị lặp trong cùng ca. Không query theo từng nhân viên/ca.

Ca qua đêm giữ ngày bắt đầu: ca 20:00–02:00 ngày 23/12 có onNow=true lúc 01:00 ngày 24/12,
false từ 02:00 (và lúc 03:00). API ngày 24/12 liệt kê các ca bắt đầu ngày 24/12, không chuyển
ca đêm hôm trước sang ngày mới. Zobot hỏi đang làm/bây giờ đọc **hai ngày cố định**: hôm trước và
hôm nay, rồi chỉ hiện onNow=true. Đây là cách giữ cả quy tắc ngày bắt đầu lẫn ca đêm đang tiếp diễn.
Hỏi theo ngày, gồm hôm nay/ngày mai/ca tối nay, đọc một ngày và hiện toàn bộ ca được phân cho ngày đó.

AI bổ sung ToolName.GET_STAFF_ON_SHIFT, category tools/staff/{paths,schemas,handler}, registry và
NAMES extension giống sáu công cụ quản lý trước. Chỉ thêm metadata vào contract RC10; serving
contract RC9 và prompt RC9 không đổi. Quyền tool và phạm vi response tiếp tục được kiểm tra.

business_routing.yaml nhận cả năm câu yêu cầu. Route không gọi Qwen, kể cả khi từ chối/hỏi lại:

| Role | Kết quả Zobot |
|---|---|
| ADMIN | Chưa nêu rạp: hỏi rạp nào; nêu rạp hợp lệ: đọc lịch rạp đó |
| MANAGER | Mặc định rạp được gán; rạp khác/toàn chuỗi: từ chối |
| STAFF | “Báo cáo chỉ dành cho quản lý.”; không gọi tool/model |
| CLIENT | Từ chối bằng thông báo quản lý; không gọi tool/model |

Câu hỏi doanh số/doanh thu nhân viên, lương/thu nhập, tuyển dụng/ứng viên và số điện thoại/liên hệ
không đi vào route staff. Có thêm kiểm tra không bắt nhầm câu mua vé, phim và đạo diễn.
Khi ADMIN trả lời tên rạp sau câu hỏi làm rõ, app giữ lại câu hỏi lịch làm ban đầu.
Không có ca cần hiển thị thì trả đúng: “Chưa có lịch làm được phân cho ngày này.”

```mermaid
flowchart LR
    Question[Câu hỏi] --> Rule[business_routing.yaml]
    Rule --> Permission[Kiểm tra role và rạp]
    Permission --> Dates[Một ngày hoặc hai ngày cho câu hỏi đang làm]
    Dates --> Tool[tools/staff handler]
    Tool --> Scope[Backend ReportScopeResolver]
    Scope --> SQL[ScheduleRepository: một SELECT gộp]
    SQL --> DTO[DTO không có thông tin liên hệ]
    DTO --> Schema[AI schema và kiểm tra rạp/ngày trả về]
    Schema --> Render[Trả lời theo ca và chức vụ tiếng Việt]
```

## Kiểm chứng

| Lệnh/nhóm test | Kết quả thật |
|---|---|
| Baseline AI trước sửa: pytest -q | 696 passed, 14 warning có sẵn |
| Backend clean verify toàn bộ | BUILD SUCCESS; 375 reported, **367 đạt**, 8 bỏ qua, 0 failure/error |
| StaffOnShift2026_12_24ControllerTest | 6 invocation đạt; security chain, scope và Clock thực trong service |
| StaffOnShift2026_12_24SqlTest | 6 invocation đạt; SQL thật trên H2 PostgreSQL mode |
| AI pytest -q toàn bộ sau code cuối | **764 passed**, 14 warning có sẵn |
| AI ruff check . | Passed |
| AI ruff format --check . | 128 files already formatted |
| AI mypy | Không lỗi, 86 source files |
| AI deploy/write_release_manifest.py, sau code và kiểm thử cuối | Exit 0; 97 source/config hashes khớp; đủ 5 source mới |
| git diff --check | Passed |

Test mới bao phủ bốn role; MANAGER khác rạp; ADMIN thiếu rạp; ngày Việt Nam khác ngày UTC;
ca đêm lúc 01:00, 02:00 và 03:00; CANCELLED; tài khoản khóa; role ids cố tình khác số mặc định;
người chưa phân ca trong headcount; schema JSON chỉ có field cho phép; response AI sai rạp/ngày;
nhận đúng/không nhận nhầm; ngày mai; chỉ lọc onNow cho câu hỏi hiện tại; không gọi Qwen;
và follow-up rạp của ADMIN. Assertion test cũ được giữ, chỉ thêm case args cho tool mới vào
helper fixture của test generic liệt kê EXTENDED_PATHS.

Tám test backend bỏ qua:

- Ba test AuthMigrationPostgres2026_12_24Test và ba test PostgresRepositoryIntegrationTest:
  PG_TEST_DB_URL không cấu hình trong lần chạy này. Không bật test Flyway, phù hợp yêu cầu
  không thực hiện migration; không kiểm chứng lại SQL trên PostgreSQL thật trong nhiệm vụ này.
- Hai assumption có sẵn của BackendArchitectureTest: chưa có com.cinezo.modules để kiểm tra
  chu kỳ và tên layer. Không sửa/disable các test này.

Warning AI là DeprecationWarning của torch trong test training có sẵn; không sửa training/Data.
Log: `~/Documents/cinezo-log/2026-12-24-staff-on-shift/`.

Release manifest đã được tạo sau code và kiểm thử/lint cuối. Đối chiếu 97 source/config hashes
đều khớp, bao gồm staff_roster.py và 4 file của tools/staff. RC9 khớp từng byte với snapshot đầu
nhiệm vụ; các tool/template RC10 cũ giữ nguyên, chỉ thêm get_staff_on_shift. Toàn bộ 186 file
được theo dõi trong snapshot ngoài các file giao nhau có chủ đích đều giữ nguyên; migration
giữ nguyên cả danh sách lẫn nội dung. Bằng chứng: final-integrity.json trong thư mục log.

## Phạm vi file

Các đường dẫn dưới đây tương đối với module tương ứng; danh sách chỉ gồm phần làm trong nhiệm vụ.
Các thay đổi frontend/Data và luồng hỏi khu vực rạp có sẵn được giữ lại.

Backend — thêm:

- src/main/java/com/cinezo/controllers/admin/StaffOnShiftReportController.java
- src/main/java/com/cinezo/dtos/reporting/StaffOnShiftReport.java
- src/main/java/com/cinezo/service/reporting/StaffOnShiftReportService.java
- src/test/java/com/cinezo/controllers/admin/StaffOnShift2026_12_24ControllerTest.java
- src/test/java/com/cinezo/service/reporting/StaffOnShift2026_12_24SqlTest.java

Backend — sửa:

- src/main/java/com/cinezo/repositories/staff/ScheduleRepository.java

AI — thêm:

- src/cinezo_ai/assistant/staff_roster.py
- src/cinezo_ai/assistant/tools/staff/__init__.py
- src/cinezo_ai/assistant/tools/staff/paths.py
- src/cinezo_ai/assistant/tools/staff/schemas.py
- src/cinezo_ai/assistant/tools/staff/handler.py
- tests/test_2026_12_24_staff_on_shift.py

AI — sửa:

- configs/business_routing.yaml
- configs/reply_templates.yaml
- configs/serving/2026-12-23-rc10-serving-contract.json
- src/cinezo_ai/assistant/enums/tool.py
- src/cinezo_ai/assistant/tools/core/definitions.py
- src/cinezo_ai/assistant/tools/registry.py
- src/cinezo_ai/assistant/business_mock.py
- src/cinezo_ai/assistant/business_render.py
- src/cinezo_ai/assistant/business_routes.py
- src/cinezo_ai/assistant/routing.py
- src/cinezo_ai/assistant/orchestrator.py
- src/cinezo_ai/assistant/app.py
- tests/test_2026_12_23_business_capabilities.py (helper args cho tool mới)
- deploy/2026-12-18-release-rc9.json (sinh lại bằng writer)
- docs/2026-12-18-release-rc9.md (sinh lại bằng writer)

Docs — thêm báo cáo này. Tổng phạm vi nhiệm vụ: 12 file thêm, 16 file sửa, 0 file xóa.
Không thêm dependency/migration.

## Điểm làm rõ và bàn giao

Không có thay đổi chức năng ngoài yêu cầu. Diễn giải ngày: API giữ đúng ngày bắt đầu ca;
Zobot tra tối đa hai ngày cho truy vấn hiện tại, mỗi ngày một truy vấn gộp. Không cần thêm tham số
API hoặc migration để phát hiện ca đêm. Chưa lọc riêng một loại ca theo nhãn sáng/tối vì yêu cầu
quy định câu hỏi theo ngày hiển thị cả ngày.

Chưa gọi AI model, provider hoặc backend production thật; chưa deploy. Manifest đã xác minh;
bước tiếp là review/integration theo workflow người dùng, không tự commit/push.
