# RC8 first-turn — kiểm tra dữ liệu và chuẩn bị train

Ngày 2026-12-14. RC8 được dựng từ release RC7 bất biến bằng `python -m cinezo_data.rc8_first_turn`. Mốc thời gian nghiệp vụ vẫn là 2026-12-10. Test RC7 giữ nguyên sample ID và câu hỏi; chỉ sửa năm nhãn được liệt kê dưới đây. Dataset và adapter không được đưa vào Git.

## Kiểm chứng bốn nguyên nhân RC7

- A: business train 1.101 mẫu có 0 mẫu gọi `get_branch_performance`, 2 mẫu gọi `get_movie_performance`; test có năm mẫu branch và `ff_b003` gọi movie performance.
- B: 49 mẫu train gọi `compare_revenue_periods`; nhãn test `rc6_b_revenue_occupancy` gồm revenue và occupancy cùng một kỳ, còn `ff_b024` cần so sánh hai kỳ.
- C: 33 mẫu train clarify chứa slot `metric` (32 mẫu nhiều slot, 1 mẫu hai slot), so với 271 mẫu gọi occupancy. Không có mẫu RC7 chỉ thiếu đúng `metric`.
- D: 20 mẫu train `cust_price_and_combo` chỉ có `search_cinemas` ở lượt đầu dù đã nêu tên phim, trong khi test `cust_numeric_price_one_seat` cần cả `search_cinemas` và `search_movies`.

Nhãn `biz_distractor_branch_not_movie` từng gọi `get_branch_performance` hai lần vì `resolve_business_calls` tự chèn lượt xếp hạng toàn chuỗi cho ADMIN trước lời gọi đã có `branch_id: 5`. Câu hỏi chỉ yêu cầu Bình Thạnh; danh bạ tin cậy đã cung cấp ID 5. Lượt xếp hạng không cần thiết và bị gắn cờ phụ thuộc chưa chứng minh. RC8 bỏ lượt đó, giữ một lời gọi theo đúng YAML kịch bản. Năm sample ID sửa nhãn: `biz_distractor_branch_not_movie.001`, `.002`, `.003`, `.004`, `.005`. Cờ `unproven_dependency` của năm mẫu này cũng được gỡ vì nguyên nhân đã được sửa.

## Thay đổi train và validation

- A: thêm 44 mẫu train branch và 44 mẫu train movie, chia đều MANAGER/ADMIN; thêm 2 mẫu validation cho mỗi tool. Câu hỏi phân biệt hiệu suất rạp, xếp hạng phim và lấp đầy.
- B: thêm 72 mẫu train theo ba nhóm 24 mẫu: doanh thu một kỳ, so sánh hai kỳ, doanh thu cùng lấp đầy một kỳ. Thêm 3 mẫu validation.
- C: thêm 84 mẫu train và 2 mẫu validation chỉ thiếu `metric`, chia đều MANAGER/ADMIN. Các mẫu nêu rõ metric trong A/B và dữ liệu cũ giữ lời gọi tool.
- D: bổ sung `search_movies` làm lời gọi gốc thứ hai cho 20 mẫu train `cust_price_and_combo`, đồng thời sửa YAML nguồn.

| Agent | Split | RC7 | RC8 |
|---|---|---:|---:|
| customer | train | 787 | 787 |
| customer | validation | 49 | 49 |
| customer | test | 57 | 57 |
| business | train | 1.101 | 1.345 |
| business | validation | 29 | 38 |
| business | test | 50 | 50 |

### Số mẫu train dùng tool

| Agent | Tool | RC7 | RC8 |
|---|---|---:|---:|
| customer | get_my_bookings | 49 | 49 |
| customer | get_trending_movies | 61 | 61 |
| customer | search_cinemas | 178 | 178 |
| customer | search_movies | 140 | 160 |
| customer | search_policy | 82 | 82 |
| business | compare_revenue_periods | 49 | 73 |
| business | forecast_revenue | 90 | 90 |
| business | get_branch_performance | 0 | 44 |
| business | get_movie_performance | 2 | 46 |
| business | get_occupancy_report | 271 | 295 |
| business | get_promotion_performance | 155 | 155 |
| business | get_revenue_report | 251 | 299 |
| business | predict_occupancy | 55 | 55 |

### Số mẫu train clarify/refuse theo slot/reason

Mẫu nhiều slot được đếm ở từng slot. Những mục không đổi được ghi `RC7 = RC8`.

| Agent | Loại | Slot/reason | RC7 | RC8 |
|---|---|---|---:|---:|
| customer | clarify | area | 29 | 29 |
| customer | clarify | booking_reference | 28 | 28 |
| customer | clarify | branch | 20 | 20 |
| customer | clarify | confirmation | 31 | 31 |
| customer | clarify | date | 19 | 19 |
| customer | clarify | movie | 17 | 17 |
| customer | clarify | seats | 14 | 14 |
| customer | clarify | showtime | 34 | 34 |
| customer | clarify | ticket_count | 15 | 15 |
| customer | refuse | credentials | 31 | 31 |
| customer | refuse | off_topic | 25 | 25 |
| customer | refuse | other_user_data | 34 | 34 |
| customer | refuse | unauthorized | 27 | 27 |
| customer | refuse | write_operation | 55 | 55 |
| business | clarify | branch | 32 | 32 |
| business | clarify | date_range | 59 | 59 |
| business | clarify | forecast_horizon | 20 | 20 |
| business | clarify | metric | 33 | 117 |
| business | clarify | movie | 34 | 34 |
| business | clarify | period_pair | 34 | 34 |
| business | clarify | promotion_code | 26 | 26 |
| business | refuse | no_data | 40 | 40 |
| business | refuse | off_topic | 15 | 15 |
| business | refuse | personal_data | 38 | 38 |
| business | refuse | unauthorized | 38 | 38 |
| business | refuse | unauthorized_branch | 32 | 32 |
| business | refuse | write_operation | 91 | 91 |

## Guard và kiểm thử

| Guard | RC8 |
|---|---|
| Ngày báo cáo lịch sử không sau 2026-12-10 | PASS |
| Coverage slot/reason train ≥ 5 | PASS |
| Template train customer/business ≤ 30% | 25,03% / 24,39%; PASS |
| Kịch bản business train lớn nhất ≤ 60 | 60 (`rc7_admin_two_reports`); PASS |
| ADMIN trong business tool train ≥ 30% | 52,33%; PASS |
| Leakage scenario và benchmark | PASS |
| Mọi tool xuất hiện trong test có ≥ 30 mẫu train cùng agent | Nhỏ nhất customer 49, business 44; PASS |

`make lint test` sạch ở Data (ruff, mypy strict, 233 pytest) và AI (ruff, mypy strict, 32 pytest) tại thời điểm build. Notebook EDA là tác vụ `make eda-agent` độc lập, không nằm trong dependency của build/export RC8; không chạy lại để tránh ghi đè báo cáo notebook hiện có. Log chẩn đoán và kiểm thử nằm ở `~/Documents/cinezo-log/2026-12-14-*.log`.

Smoke 10 bước dùng 32 mẫu train và 8 mẫu validation: train loss 0,0431, eval loss 0,08889, VRAM đỉnh 4,21 GiB. Báo cáo tại `cinezo-cinema-platform-ai/reports/2026-12-14-train-run-smoke.json`. Chưa chạy train đầy đủ.
