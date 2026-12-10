# Báo cáo giai đoạn 2

- Đã đọc controller client/admin, DTO/service liên quan và `SecurityConfig`; inventory: [backend-api-inventory.md](../docs/backend-api-inventory.md).
- Catalogue 17 tool: `available` 6, `needs_change` 4, `needs_ml` 2, `new_endpoint` 5. Đã validate với Pydantic và Draft 2020-12; AI đọc YAML thật bằng model tối thiểu.
- Thiết kế chi tiết và 11 route đề xuất: [tool-design.md](../docs/tool-design.md).
- Rủi ro chính: `DashboardService.resolveScope` chưa giới hạn `cinemaId` MANAGER truyền vào. Các tool báo cáo có lọc chi nhánh ở trạng thái `needs_change`.
- Quyết định hợp đồng: [ADR 0003](../docs/adr/0003-tool-contract.md).

## Gate giai đoạn 2

- Data: `make lint` pass; `make test` 12 passed, 4 skipped (các test leakage thuộc khung chưa triển khai).
- AI: `make lint` pass; `make test` 3 passed, 4 skipped (các test leakage thuộc khung chưa triển khai).
- Không sửa backend/frontend/devops, không commit.

## Cập nhật sau review (Claude Code, 2026-12-10)

- Phân quyền theo [ADR 0005](../docs/adr/0005-tool-authorization.md) bản hiện hành: Assistant chỉ cho người đã đăng nhập, 9 tool customer `[CUSTOMER]`. Phương án `ANONYMOUS` và route báo giá công khai trước đó đã bị thay thế.
- `calculate_booking_price` dùng route sẵn có `POST /api/bookings/calculate`, status `available`.
- Định nghĩa trending/occupancy/nguồn policy và `enum` của `search_policy.topic`: [ADR 0006](../docs/adr/0006-business-metric-definitions.md).
- Thống kê status hiện tại: `available` 6, `needs_change` 4, `new_endpoint` 5, `needs_ml` 2.
