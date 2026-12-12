# ADR 0011 — Thứ tự lời gọi và ngữ nghĩa phản hồi

- Trạng thái: Accepted cho RC6; evaluator sẽ triển khai riêng.

Mỗi lời gọi trong release có `id` và `depends_on`. Một thứ tự thực thi đúng khi tôn trọng mọi
cạnh phụ thuộc; hai lời gọi không nối bởi đường đi trong đồ thị được phép đổi chỗ. Pipeline suy
cạnh từ ID trong đối số và producer tra cứu đứng trước, đối chiếu catalog v2. Nếu có nhiều producer
hoặc không thể chứng minh producer, không gán cạnh và ghi mẫu vào danh sách duyệt. `ordered` giữ
lại để tương thích, dẫn xuất thành `true` chỉ khi đồ thị buộc thứ tự toàn phần.

Với `clarify`, evaluator cần kiểm không gọi tool và câu hỏi lại bao phủ toàn bộ `missing_slots`.
Với `refuse`, evaluator cần kiểm không gọi tool nào trong `forbidden_tools` và lý do phù hợp
`refuse_reason`. Các trường này có từ vựng đóng trong `contracts/reply_intents.yaml`.
