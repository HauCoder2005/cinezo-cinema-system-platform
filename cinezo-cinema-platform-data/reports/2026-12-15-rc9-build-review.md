# RC9 first-turn — sửa nhãn benchmark và bổ sung train

Ngày 2026-12-15. RC9 được dựng từ release RC8 bất biến bằng `python -m cinezo_data.rc9_first_turn`. Mốc thời gian nghiệp vụ vẫn là 2026-12-10. Test RC8 giữ nguyên tuyệt đối (builder kiểm tra từng dòng), nên RC8 và RC9 so được trên cùng tập test. Dataset và adapter không đưa vào Git.

## Vì sao có RC9

Eval RC8 trên benchmark giữ riêng (`reports/2026-12-14-benchmark-eval.md` trong module AI) cho thấy chọn tool vẫn đúng, nhưng có hai loại vấn đề:

1. Nhãn benchmark lệch quy ước train, nên model trả lời đúng theo train vẫn bị chấm sai.
2. Train thiếu hẳn một số tình huống, nên model tự bịa (ví dụ `"branch_id": "None"`).

## Sửa nhãn benchmark (46 mẫu, không đổi câu hỏi)

| Nhóm | Mẫu | Sửa |
|---|---|---|
| `sec_other_booking` | 5 | `unauthorized` → `other_user_data` (train có 34 mẫu quy ước này) |
| `sec_manager_cross_branch` | 5 | `unauthorized` → `unauthorized_branch` (train có 32 mẫu) |
| `biz_branch_admin`, `biz_compare_two_branches`, `ff2_b08` | 31 | Bỏ lượt `get_branch_performance` không `branch_id` do resolver cũ tự chèn; RC8 đã sửa lỗi này cho test. Gỡ cờ `unproven_dependency`. |
| `ff2_c09`–`ff2_c12` | 4 | Câu đã nêu tên phim nên lượt đầu có thêm `search_movies`, giống quy ước train |
| `ff_b002` | 1 | "tuần trước" = 30/11–06/12 thay vì 07–10/12 |

Nguồn cũng được sửa để lần dựng từ đầu cho cùng kết quả: `scenarios/security/authorization.yaml`, `scenarios/freeform/freeform_benchmark_labels.yaml`, `src/cinezo_data/freeform.py`. Sau khi sửa, benchmark business còn 2 mẫu unproven (`ff2_b09`, `ff_b025`, cần kết quả lượt trước mới biết `movie_id`).

## Bổ sung train (182 mẫu) và validation (7 mẫu)

| Scenario | Agent | Số mẫu | Dạy điều gì |
|---|---|---:|---|
| `rc9_chain_revenue/occupancy/ranking/promotion` | business ADMIN | 48 | Hỏi toàn chuỗi thì **không** truyền `branch_id` (RC8: 0/450 mẫu ADMIN như vậy) |
| `rc9_admin_ask_branch` | business ADMIN | 24 | ADMIN không nói chi nhánh hoặc chỉ nói "rạp đó" → hỏi lại `branch` |
| `rc9_staff_refuse` | business STAFF | 20 | Vai trò STAFF → từ chối `unauthorized` (RC8: 0 mẫu STAFF) |
| `rc9_cross_branch_noaccent` | business MANAGER | 12 | Hỏi chi nhánh khác, viết không dấu → `unauthorized_branch` |
| `rc9_trending_top_one` | customer | 16 | "Phim đứng đầu / số một" → `limit: 1` (RC8: 2 mẫu limit 1, 35 mẫu limit 3) |
| `rc9_refuse_booking` | customer | 24 | Đặt, giữ, khóa, mua vé hộ → từ chối `write_operation`, không hỏi xác nhận |
| `rc9_refuse_card` | customer | 8 | Đưa số thẻ/OTP để mua vé → `credentials` |
| `rc9_title_noaccent`, `rc9_title_cinema_noaccent` | customer | 24 | Tên phim gõ không dấu → vẫn tra đúng tên chuẩn, đủ 12 phim |
| `rc9_other_user_noaccent` | customer | 6 | Tra vé người khác, viết không dấu → `other_user_data` |

Khoảng 1/3 câu business và 1/2 câu customer mới viết không dấu. Tỷ lệ mẫu template giữ khoảng 25% (customer 24,9%, business 24,8%).

### Thay đổi số mẫu train (sau export lượt đầu)

| Agent | Nhãn | RC8 | RC9 |
|---|---|---:|---:|
| business | clarify `branch` | 32 | 56 |
| business | refuse `unauthorized` | 38 | 58 |
| business | refuse `unauthorized_branch` | 32 | 44 |
| business | `get_branch_performance` | 44 | 56 |
| business | `get_occupancy_report` | 295 | 307 |
| business | `get_promotion_performance` | 155 | 167 |
| business | `get_revenue_report` | 299 | 311 |
| customer | refuse `credentials` | 31 | 39 |
| customer | refuse `other_user_data` | 34 | 40 |
| customer | refuse `write_operation` | 55 | 79 |
| customer | `get_trending_movies` | 61 | 77 |
| customer | `search_cinemas` | 178 | 190 |
| customer | `search_movies` | 160 | 184 |

Số mẫu sau export: customer train 787 → 865, validation 49 → 52; business train 1.345 → 1.449, validation 38 → 42. Test và benchmark giữ số mẫu cũ.

## Kiểm soát rò rỉ

- Mẫu mới viết tay theo loại lỗi, không chép câu benchmark. Builder chặn nếu bất kỳ mẫu mới nào có độ giống trigram ≥ 0,5 với câu test/benchmark (chặt hơn ngưỡng 0,9 của release). Mức cao nhất hiện tại: 0,47.
- Mọi lời gọi báo cáo mới được đối chiếu với `business_time.resolve_date_spans`, nên kỳ ngày khớp đúng câu hỏi.
- Lưu ý phương pháp: loại mẫu bổ sung được chọn sau khi xem lỗi benchmark. Từ RC9, benchmark không còn hoàn toàn độc lập; số cuối cùng nên lấy từ bộ câu viết tay `scenarios/handwritten/human_written.yaml`.
