# ADR 0008 — Kịch bản Cinezo và benchmark

## Quyết định

Kịch bản lưu trong YAML theo thư mục customer, business và security. Một tài liệu YAML có thể chứa một đối tượng hoặc một danh sách. Mỗi kịch bản có ID snake_case duy nhất. Model frozen từ chối trường lạ. Mỗi kịch bản có ít nhất ba cách hỏi khác nhau, gồm một cách hỏi không dấu hoặc viết tắt.

Trong câu hỏi, `{slot}` lấy `text`. Trong arguments, `{slot.value}` lấy giá trị gốc và hỗ trợ truy cập trường con. Một giá trị `{days_from_reference: N}` trong slot quy đổi thành ngày ISO từ `Settings.reference_date` (mặc định 2026-12-10 theo lịch Asia/Ho_Chi_Minh). ID số trong scenario là dữ liệu giả lập. Kịch bản chỉ dùng tham số do catalogue định nghĩa.

Validator kiểm toàn bộ tổ hợp đối với catalogue, JSON Schema, role, branch scope, tool bị cấm và điều kiện dùng tool ML. Các ca clarify/refuse có intent trả lời và không có lời gọi. Các chuỗi thay thế chịu cùng quy tắc với chuỗi chính.

Tách benchmark theo scenario trước khi chia tập. Mọi ca security vào benchmark, phần còn lại lấy theo phân tầng agent và category cho đủ tỷ lệ tổng. GroupAwareSplit giữ toàn bộ biến thể của một scenario ở cùng tập. Chuỗi chuẩn hóa bỏ dấu, viết thường và gộp khoảng trắng. So trùng chính xác với mọi tập còn lại và so Jaccard 3-gram với train.

## Hợp đồng và phạm vi release

Bản RC1 lưu nguồn `cinezo_scenario`, độ khó, hành vi, intent, trạng thái thứ tự và tool cấm. Thông tin xác thực dùng role backend và branch scope giả lập. Manifest ghi ngày tham chiếu và hash từng JSONL. xLAM chỉ xuất hiện trong provenance của release này.

## Bổ sung RC3

Schema 1.4.0 đưa ngữ cảnh runtime tin cậy và system prompt v1 vào mỗi mẫu Cinezo. Các release JSONL cũ giữ schema gốc. Tool hiển thị là toàn bộ catalogue theo agent; quyền của actor và branch scope tiếp tục áp dụng cho lời gọi tool. Câu hỏi dùng tên hoặc vị trí thực thể. Ground truth lưu ID từ fixture và gồm các bước tra cứu trước những lời gọi dùng ID.
