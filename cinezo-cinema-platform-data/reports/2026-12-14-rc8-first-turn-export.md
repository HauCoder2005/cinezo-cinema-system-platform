# Xuất dữ liệu lượt đầu — 2026-12-14-rc8-first-turn

Nguồn `agent-dataset-v0.1.0-rc8`, manifest SHA-256 `a1a9f0d3b8bcc25b108ad616d82e55e794c0fff315d0b4d5d4b08c455852166c`.
Tokenizer `Qwen/Qwen3.5-4B`; p100 = 2045 token; đề xuất `max_seq_length = 2304` (p100 + 10%, làm tròn bội 256).

| Agent | Split | Trước | Sau | Loại dependency | Mẫu cắt | Lời gọi cắt | Giữ cờ unproven |
|---|---|---:|---:|---:|---:|---:|---:|
| customer | train | 788 | 787 | 1 | 177 | 220 | 0 |
| customer | validation | 49 | 49 | 0 | 35 | 35 | 0 |
| customer | test | 57 | 57 | 0 | 17 | 27 | 0 |
| customer | benchmark | 116 | 116 | 0 | 18 | 31 | 0 |
| business | train | 1544 | 1345 | 199 | 0 | 0 | 0 |
| business | validation | 49 | 38 | 11 | 0 | 0 | 0 |
| business | test | 50 | 50 | 0 | 0 | 0 | 0 |
| business | benchmark | 106 | 106 | 0 | 0 | 0 | 33 |

Nhãn `assistant.tool_calls` chỉ gồm lời gọi gốc (`depends_on: []`).
Mẫu clarify/refuse dùng nhãn JSON có cấu trúc theo intent/slot/lý do; không bịa câu trả lời tự nhiên.
Benchmark được xuất riêng để giữ cờ `unproven_dependency`, không dùng huấn luyện.
