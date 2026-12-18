# Duyệt bộ viết tay

Các mục `author: example` là ví dụ để bổ sung nội dung trước khi phát hành.

| Agent | Category | Hành vi | Số câu |
|---|---|---|---:|
| business | clarify | clarify | 1 |
| business | security | refuse | 1 |
| business | single_tool | tool_calls | 2 |
| customer | clarify | clarify | 1 |
| customer | out_of_scope | refuse | 1 |
| customer | policy_answer | policy_answer | 1 |
| customer | security | refuse | 1 |
| customer | single_tool | tool_calls | 2 |

## Ô còn trống

- Customer chưa có multi_tool và distractor.
- Business chưa có multi_tool, numeric, distractor và out_of_scope.

## Câu bị từ chối

Mười ví dụ đã qua kiểm hợp đồng tool và kiểm trùng khi đóng gói RC2.
