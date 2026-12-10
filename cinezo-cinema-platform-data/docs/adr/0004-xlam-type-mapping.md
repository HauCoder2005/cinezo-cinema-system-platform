# ADR 0004 — Chuẩn hóa kiểu tham số xLAM

- Trạng thái: Accepted theo quyết định người dùng; giữ `XlamTool` + `Sample.xlam_tools` được duyệt lại 2026-12-10
- Ngày: 2026-12-10
- Phạm vi: `cinezo_data.xlam_types`, adapter và hợp đồng Sample bổ sung

## Bối cảnh

`tools[].parameters` của xLAM là từ điển mô tả kiểu theo cú pháp Python, không phải JSON Schema. Qwen function calling và catalogue Cinezo dùng JSON Schema Draft 2020-12. Bộ chuyển đổi phải bảo toàn thông tin gốc khi không chắc chắn.

## Quyết định

- `str/int/float/bool` sang `string/integer/number/boolean`.
- `List[X]`, `list`, `List` sang `array`; có `items` khi X nhận diện được. `Tuple[...]` sang `array` với `prefixItems`, `minItems=maxItems`; `set` sang `array` với `uniqueItems`.
- `Union[int,float]` sang `number`, Union khác sang `anyOf`; `Dict` sang `object`.
- Hậu tố `, optional` loại khỏi `required`. `default` nhúng trong type được tách thành giá trị; giữ chuỗi gốc ở `x-original-type`.
- `Callable[...]` không được chuyển; gắn `unsupported_type`, đưa mẫu vào quarantine với lý do `out_of_scope:unsupported_type`. Kiểu khác không nhận diện được giữ `x-original-type` và cảnh báo `unknown_type`.
- Default sai kiểu và description rỗng/ngắn/`python` là WARNING. ERROR mới loại mẫu; WARNING vẫn giữ nếu không có lỗi khác.

## Hợp đồng Sample

Catalogue Cinezo `ToolSpec` chứa route, role và status nên không thể dùng để biểu diễn tool xLAM chưa có backend mapping. Bổ sung giá trị origin `xlam` theo yêu cầu pipeline, vẫn chấp nhận `XLAM` cũ. Bổ sung `XlamTool` và trường tùy chọn `xlam_tools` vào `Sample`, giữ `tools` cho catalogue Cinezo. Bổ sung `n_distractor_tools`, `has_parallel_calls`. Tăng schema từ `1.0.0` lên `1.1.0` và cập nhật phiên bản AI hỗ trợ; đây là thay đổi chỉ thêm trường, giữ các trường cũ.

## Bổ sung 2026-12-10

- Tham số vào `required` khi kiểu không có hậu tố `, optional` và default rỗng. Default hữu nghĩa như `0` và `False` được giữ. Số `ERROR:required_arguments_present` giảm từ 1.906 xuống 558.
- Adapter bỏ tool distractor có tham số `Callable` khi mẫu không gọi tool đó. Tool được gọi vẫn chịu quy tắc quarantine nếu kiểu không được hỗ trợ. Số mẫu `out_of_scope` giảm từ 593 xuống 233.
- `SensitiveCredentials` so khớp tên đầy đủ hoặc từng đoạn tên tham số, sau khi chuẩn hóa về snake_case. Mẫu có cờ vẫn được lưu và bị loại khỏi tập trộn.
- Allowlist áp dụng đồng nhất khi gắn cờ và khi thống kê. Các tên được miễn chính xác là `next_token`, `next_page_token`, `page_token`, `token_id` và `token_ids`. Lượt EDA offline trên WSL xác nhận số `FLAG:sensitive_credentials` giảm từ 1.404 xuống 1.320 và `suspected_false_positives` rỗng.

## Giới hạn hiện tại

Cache cục bộ Qwen/Qwen3.5-4B chỉ có `vocab.json`, `merges.txt`, `chat_template.jinja`. Chính sách nạp tokenizer đã chuyển sang [ADR 0007](0007-xlam-quality-and-mix-selection.md): mặc định bắt buộc tokenizer đầy đủ, fallback Qwen2 BPE chỉ khi bật rõ ràng và luôn ghi nguồn.
