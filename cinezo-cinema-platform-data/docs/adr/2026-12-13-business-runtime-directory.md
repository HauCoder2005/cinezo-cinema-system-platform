# Quyết định: danh bạ chi nhánh trong ngữ cảnh Business Copilot

Ngày 2026-12-13. Áp dụng từ system prompt `v2` của RC7.

Business Copilot nhận danh bạ ID, tên và alias từ `demo/catalog/v2` trong system message tin cậy. ADMIN nhận toàn chuỗi; MANAGER chỉ nhận các ID thuộc `authorization_context.branch_ids`. Model chỉ ánh xạ tên hoặc alias khi kết quả duy nhất trong danh bạ hiển thị. Yêu cầu xem chi nhánh ngoài phạm vi trả `refuse_reason=unauthorized_branch`.

Danh bạ là ngữ cảnh cho chọn đối số, không thay thế kiểm tra quyền tại Tool Executor. Khi triển khai runtime thật, thay nguồn CSV demo bằng danh bạ authoritative có kiểm tra quyền. Customer tiếp tục dùng prompt `v1` và công cụ `search_cinemas`.
