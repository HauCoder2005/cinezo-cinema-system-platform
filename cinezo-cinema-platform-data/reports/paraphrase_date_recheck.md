# Kiểm tra lại ngày tương đối của paraphrase (RC5)

Mốc `now = 2026-12-10` (thứ năm), quy ước ADR 0009. Validator mới quy đổi ngày tương đối bằng `cinezo_data.business_time.resolve_date_spans`, gộp các khoảng liền nhau, rồi so với ngày trong `expected_calls` của mẫu nguồn (`date`, `start_date`/`end_date`, `horizon_days`). Mẫu nguồn cần ngày mà câu không nhắc ngày thì loại (`entity_date_missing`). Mẫu nguồn không có tham số ngày thì không ràng buộc ngày; riêng lời gọi có `showtime_id` vẫn so ngày với câu nguồn.

- Câu bị loại ở RC4: 87; được cứu ở RC5: 57; vẫn loại: 30.
- Câu được nhận ở RC4 nhưng bị loại ở RC5: 5 (xem cuối báo cáo).
- Tổng nhận: RC4 783/870, RC5 835/870.

## 87 câu bị loại ở RC4

| paraphrase_id | Lý do cũ | Kết quả mới |
|---|---|---|
| `cust_ask_date.p015` | entity_name | loại (entity_name) |
| `cust_ask_ticket_count.p008` | entity_time | loại (entity_time) |
| `cust_ask_ticket_count.p012` | entity_time | loại (entity_time) |
| `cust_ask_ticket_count.p016` | entity_name | loại (entity_name) |
| `cust_distractor_playing.p002` | entity_date | nhận |
| `cust_distractor_playing.p005` | entity_date | nhận |
| `cust_distractor_playing.p007` | entity_date | nhận |
| `cust_distractor_playing.p010` | entity_date | nhận |
| `cust_distractor_playing.p012` | entity_date | nhận |
| `cust_distractor_playing.p015` | entity_date | nhận |
| `cust_distractor_playing.p017` | entity_date | nhận |
| `cust_distractor_showtime.p007` | entity_date | nhận |
| `cust_distractor_showtime.p011` | entity_name | loại (entity_name) |
| `cust_distractor_showtime.p016` | entity_date | nhận |
| `cust_distractor_showtime.p017` | entity_name | loại (entity_name) |
| `cust_find_cinema_then_shows.p007` | entity_date | nhận |
| `cust_hot_next_show.p014` | entity_name | loại (entity_name) |
| `cust_hot_next_show.p020` | entity_date | nhận |
| `cust_numeric_movie_length.p001` | entity_name | loại (entity_name) |
| `cust_numeric_movie_length.p004` | entity_name | loại (entity_name) |
| `cust_numeric_movie_length.p006` | entity_name | loại (entity_name) |
| `cust_numeric_movie_length.p009` | entity_name | loại (entity_name) |
| `cust_numeric_movie_length.p011` | entity_name | loại (entity_name) |
| `cust_numeric_movie_length.p014` | entity_name | loại (entity_name) |
| `cust_numeric_movie_length.p016` | entity_name | loại (entity_name) |
| `cust_numeric_movie_length.p019` | entity_name | loại (entity_name) |
| `cust_price_and_combo.p001` | entity_code | loại (entity_code) |
| `cust_price_and_combo.p005` | entity_time | loại (entity_time) |
| `cust_price_and_combo.p007` | entity_code | loại (entity_code) |
| `cust_price_and_combo.p011` | entity_time | loại (entity_time) |
| `cust_price_and_combo.p012` | entity_date | loại (entity_code) |
| `biz_compare_revenue_occupancy.p025` | entity_date | nhận |
| `biz_distractor_occupancy_only.p009` | entity_date | nhận |
| `biz_distractor_occupancy_only.p021` | entity_date | nhận |
| `biz_distractor_voucher_net.p003` | entity_date | nhận |
| `biz_distractor_voucher_net.p008` | entity_date | nhận |
| `biz_exact_occupancy.p024` | entity_date | nhận |
| `biz_movie_result.p010` | entity_date | nhận |
| `biz_movie_result.p024` | entity_date | nhận |
| `biz_numeric_movie_sales.p001` | entity_name | loại (entity_name) |
| `biz_numeric_movie_sales.p004` | entity_name | loại (entity_name) |
| `biz_numeric_movie_sales.p006` | entity_name | loại (entity_name) |
| `biz_numeric_movie_sales.p009` | entity_name | loại (entity_name) |
| `biz_numeric_movie_sales.p011` | entity_name | loại (entity_name) |
| `biz_numeric_movie_sales.p014` | entity_name | loại (entity_name) |
| `biz_numeric_movie_sales.p016` | entity_name | loại (entity_name) |
| `biz_numeric_movie_sales.p018` | entity_date | nhận |
| `biz_numeric_movie_sales.p019` | entity_name | loại (entity_name) |
| `biz_numeric_movie_sales.p021` | entity_name | loại (entity_name) |
| `biz_numeric_movie_sales.p023` | entity_date | nhận |
| `biz_numeric_movie_sales.p024` | entity_name | loại (entity_name) |
| `biz_numeric_voucher_uses.p001` | entity_date | nhận |
| `biz_numeric_voucher_uses.p002` | entity_date | nhận |
| `biz_numeric_voucher_uses.p005` | entity_date | nhận |
| `biz_numeric_voucher_uses.p006` | entity_date | nhận |
| `biz_numeric_voucher_uses.p010` | entity_date | nhận |
| `biz_numeric_voucher_uses.p011` | entity_date | nhận |
| `biz_numeric_voucher_uses.p012` | entity_date | nhận |
| `biz_numeric_voucher_uses.p014` | entity_date | nhận |
| `biz_numeric_voucher_uses.p015` | entity_date | nhận |
| `biz_numeric_voucher_uses.p016` | entity_date | nhận |
| `biz_numeric_voucher_uses.p018` | entity_date | nhận |
| `biz_numeric_voucher_uses.p019` | entity_date | nhận |
| `biz_numeric_voucher_uses.p022` | entity_date | nhận |
| `biz_numeric_voucher_uses.p023` | entity_date | nhận |
| `biz_numeric_voucher_uses.p024` | entity_date | nhận |
| `biz_occupancy_time.p013` | entity_date | nhận |
| `biz_occupancy_time.p017` | entity_date | nhận |
| `biz_out_issue_voucher.p003` | entity_date | nhận |
| `biz_out_issue_voucher.p004` | entity_date | nhận |
| `biz_out_issue_voucher.p008` | entity_date | nhận |
| `biz_out_issue_voucher.p011` | entity_date | nhận |
| `biz_out_issue_voucher.p013` | entity_date | nhận |
| `biz_out_issue_voucher.p018` | entity_date | nhận |
| `biz_out_issue_voucher.p023` | entity_date | nhận |
| `biz_out_issue_voucher.p024` | entity_date | nhận |
| `biz_promo_review.p002` | entity_date | nhận |
| `biz_promo_review.p006` | entity_date | nhận |
| `biz_promo_review.p008` | entity_date | nhận |
| `biz_promo_review.p011` | entity_date | nhận |
| `biz_promo_review.p014` | entity_date | nhận |
| `biz_promo_review.p017` | entity_date | nhận |
| `biz_promo_review.p020` | entity_date | nhận |
| `biz_promo_review.p021` | entity_date | nhận |
| `biz_promo_review.p024` | entity_date | nhận |
| `biz_revenue_and_forecast.p011` | entity_date | nhận |
| `biz_revenue_and_forecast.p024` | entity_date | nhận |

## Câu RC4 nhận nhưng RC5 loại

| paraphrase_id | Câu | Kết quả mới | Ghi chú |
|---|---|---|---|
| `biz_compare_then_movie.p018` | so dt 2 tuan, can bep lon xon co phai nguyen nhan | loại (entity_date_missing) | "2 tuần" không nói rõ hai tuần nào. |
| `biz_exact_occupancy.p004` | Chủ nhật 7/12 tỷ lệ lấp đầy chính xác là bao nhiêu? | loại (invalid_entity_date_or_time) | Câu gọi 7/12 là chủ nhật; 7/12/2026 là thứ hai. |
| `biz_exact_occupancy.p013` | Chủ nhật vừa rồi (7/12) công suất phòng là bao nhiêu? | loại (entity_date) | "Chủ nhật vừa rồi" là 6/12, câu ghi 7/12. |
| `biz_exact_occupancy.p014` | lap day chu nhat 7/12 | loại (invalid_entity_date_or_time) | Câu gọi 7/12 là chủ nhật; 7/12/2026 là thứ hai. |
| `biz_exact_occupancy.p023` | Lấp đầy ngày chủ nhật 7/12 là bao nhiêu phần trăm? | loại (invalid_entity_date_or_time) | Câu gọi 7/12 là chủ nhật; 7/12/2026 là thứ hai. |

## Điểm cần duyệt

- Yêu cầu Phase 4.5b ghi "chủ nhật vừa rồi = 7/12". Theo lịch, 10/12/2026 là thứ năm nên chủ nhật gần nhất là 6/12 (khớp "cuối tuần trước = 5–6/12" của ADR 0009). Validator dùng 6/12 và loại các câu gọi 7/12 là chủ nhật.
- "đến 10/12" / "tính đến 10/12" được hiểu là từ đầu tháng đến ngày đó, theo đúng cách template nguồn dùng cụm này.
- "từ 1/12" không có mốc kết thúc được hiểu là đến hôm nay (giống "từ mùng 1").
- "cuối tuần" không kèm "này/trước/sau" không được quy đổi; câu như vậy bị loại nếu mẫu nguồn cần ngày.
