# Xuất dữ liệu lượt đầu — 2026-12-15-rc9-first-turn

Nguồn `agent-dataset-v0.1.0-rc9`, manifest SHA-256 `8acf067b6f343ecda7f22117cdf0db9ecb45852bad8fc26a2d38a78af4226777`.
Tokenizer `Qwen/Qwen3.5-4B`; p100 = 2045 token; đề xuất `max_seq_length = 2304` (p100 + 10%, làm tròn bội 256).

| Agent | Split | Trước | Sau | Loại dependency | Mẫu cắt | Lời gọi cắt | Giữ cờ unproven |
|---|---|---:|---:|---:|---:|---:|---:|
| customer | train | 866 | 865 | 1 | 177 | 220 | 0 |
| customer | validation | 52 | 52 | 0 | 35 | 35 | 0 |
| customer | test | 57 | 57 | 0 | 17 | 27 | 0 |
| customer | benchmark | 116 | 116 | 0 | 18 | 31 | 0 |
| business | train | 1648 | 1449 | 199 | 0 | 0 | 0 |
| business | validation | 53 | 42 | 11 | 0 | 0 | 0 |
| business | test | 50 | 50 | 0 | 0 | 0 | 0 |
| business | benchmark | 106 | 106 | 0 | 0 | 0 | 2 |

Nhãn `assistant.tool_calls` chỉ gồm lời gọi gốc (`depends_on: []`).
Mẫu clarify/refuse dùng nhãn JSON có cấu trúc theo intent/slot/lý do; không bịa câu trả lời tự nhiên.
Benchmark được xuất riêng để giữ cờ `unproven_dependency`, không dùng huấn luyện.
