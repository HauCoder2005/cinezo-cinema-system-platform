# Đặc tả dataset RC10 — 23/12/2026

Trạng thái: ứng viên, chưa sinh release, chưa huấn luyện, chưa kích hoạt adapter. Tuân theo ADR 0008/0009. Catalogue riêng `contracts/rc10/tools.yaml` giữ catalogue mặc định RC9; thêm sáu tool nghiệp vụ và cập nhật mapping năm endpoint RC9 đã triển khai. API inference tạo bản nháp là thao tác không ghi nghiệp vụ, không đăng bài; `read_only: true` mang nghĩa này.

Kịch bản trong `scenarios/rc10/{business,security}`: câu hỏi tiếng Việt/có dấu/không dấu; ngày cố định và tương đối, 4/8 tuần, hai phim fixture, ADMIN toàn chuỗi/chi nhánh, ba channel và ba tone. STAFF/CLIENT và MANAGER hỏi chi nhánh khác bị từ chối; thiếu phim phải hỏi lại, khoảng ngày đảo ngược phải sửa. ID fixture chỉ ở expected arguments, không có trong câu hỏi. Giữ nguyên taxonomy `ask_movie`, `ask_date_range`, `refuse_unauthorized`, `refuse_unauthorized_branch`.

Phạm vi runtime: MANAGER bị ép về rạp được giao; ADMIN có thể bỏ branch_id. Forecast là baseline thống kê, không còn đòi ML. Đề xuất chỉ giải thích; bản nháp phải được người duyệt. Không có tên/email/điện thoại/mã booking khách hàng trong kết quả nghiệp vụ.

Kiểm tra đặc tả, không sinh dataset:

```bash
.venv/bin/pytest -q tests/test_2026_12_23_rc10_specs.py tests/test_scenarios.py tests/test_contracts.py
```

Để tạo ứng viên RC10 sau khi duyệt, dùng pipeline hiện có và staging riêng. Chạy tại thư mục Data; cần các dữ liệu/paraphrase nguồn và tokenizer đã cache như release RC9. Những lệnh sau chỉ là hướng dẫn, chưa thực thi trong change set này:

```bash
RC10_STAGE=$(mktemp -d /tmp/cinezo-rc10.XXXXXX)
cp -R scenarios "$RC10_STAGE/scenarios"
cp scenarios/rc10/business/*.yaml "$RC10_STAGE/scenarios/business/"
cp scenarios/rc10/security/*.yaml "$RC10_STAGE/scenarios/security/"
export CINEZO_DATA_CONTRACTS_DIR="$PWD/contracts/rc10"
export CINEZO_DATA_SCENARIOS_DIR="$RC10_STAGE/scenarios"
export CINEZO_DATA_RELEASE_VERSION=agent-dataset-v0.1.0-rc10
uv run python -m cinezo_data.scenario_release
uv run python -m cinezo_data.sft_export --release agent-dataset-v0.1.0-rc10 --date 2026-12-23
```

Review báo cáo coverage, group split, near-duplicate và dependency trước khi dùng output. Đặc biệt movie_id phải có bằng chứng tra cứu; first-turn exporter cố ý loại lời gọi phụ thuộc chưa được chứng minh. Catalogue business RC10 hiện chưa đưa public `search_movies` vào model toolset; route tạm thực hiện tra cứu live bên ngoài model. Cần quyết định catalogue lookup cho adapter RC10 và bổ sung chuỗi lookup trước khi chấp nhận nhãn huấn luyện có movie_id. Không thay đổi validator để bỏ qua cờ `unproven_dependency`. Đây là đặc tả ứng viên, không tuyên bố dữ liệu đã sẵn sàng huấn luyện.

Settings AI vẫn dùng hợp đồng RC9. Chọn hợp đồng RC10 phải đồng thời chỉ định đường dẫn adapter RC10; không dùng RC9 adapter với toolset mới.
