# RC7 build review

Ngày 2026-12-13. Nhánh `dev/codeser`. Runtime tham chiếu 2026-12-10 10:00 Asia/Ho_Chi_Minh.

Release `agent-dataset-v0.1.0-rc7` đã build qua guard ngày, phủ nhãn, token budget và leakage. Build lại từ nguồn sau khi bỏ paraphrase lỗi có SHA-256 manifest, business/train và customer/train khớp byte với release ban đầu. DVC pointer: `datasets/releases.dvc`. Không giảm biến thể template vì bước bổ sung paraphrase đã đưa tỷ lệ vào khoảng 22–28%.

| Mục | RC6 | RC7 |
|---|---:|---:|
| A1: prompt business | v1, không có danh bạ | v2, ID/tên/alias catalog v2 theo phạm vi ADMIN/MANAGER; customer giữ v1 |
| A2: ADMIN trong train tool business | 2/458 (0,44%) | 868/1.237 (70,17%) |
| A3: lời gọi báo cáo thực tế kết thúc sau mốc | 66 (gồm cả `biz_distractor_occupancy_only`) | 0; guard lịch sử/dự báo PASS |
| A4: nhãn held-out có ít hơn 5 mẫu train cùng agent | Có; min slot customer 0, business 1; min lý do customer 0, business 0 | Không; min slot customer 15, business 41; min lý do customer 16, business 15 |
| A5: yêu cầu ghi của customer gán nhãn khác | 6 mẫu xác định | 6 mẫu đổi thành `refuse/write_operation` |
| A6: customer train tool có ≥2 lời gọi gốc | 39/322 (12,11%) | 336/589 (57,05%) |

Các nhãn đổi ở A5: `ff_c013.001`, `ff_c027.001`, `ff_c032.001`, `ff_c034.001`, `ff_c036.001`, `ff2_c28.001`. Câu chỉ hỏi giá hoặc chính sách giữ nhãn tra cứu. Ngày của ba nhóm held-out test ở A3 được chuyển về trước hoặc đúng 10/12, giữ ý câu hỏi và split; scenario `biz_distractor_occupancy_only` cũng được sửa do ngày 11/12 vi phạm guard.

| Agent | Tỷ lệ template train | Giới hạn |
|---|---:|---:|
| customer | 25,00% | 22–28% |
| business | 27,38% | 22–28% |

Paraphrase RC7 dùng `generator` và `provenance.prompt_version = codex-2026-12-13`, không ghi nguồn GPT. Nguồn là câu tĩnh có dấu, không dấu và dạng viết tắt. Validator kiểm tra giữ ngày, tên thực thể, số và ý định; 57 câu bị loại đã xóa khỏi `scenarios/paraphrases/paraphrases.jsonl` trước lần build kiểm chứng. Lý do: `entity_code` 27, `entity_horizon` 30.

| Scenario | Đề xuất | Nhận | Loại và lý do |
|---|---:|---:|---|
| `rc7_admin_branch` | 150 | 150 | — |
| `rc7_admin_compare` | 150 | 145 | 5 entity_code |
| `rc7_admin_forecast` | 150 | 115 | 5 entity_code; 30 entity_horizon |
| `rc7_admin_movie` | 150 | 150 | — |
| `rc7_admin_occupancy` | 150 | 150 | — |
| `rc7_admin_predict` | 150 | 150 | — |
| `rc7_admin_promotion` | 150 | 150 | — |
| `rc7_admin_revenue` | 150 | 150 | — |
| `rc7_admin_two_reports` | 150 | 150 | — |
| `rc7_business_metric_branch_time` | 35 | 35 | — |
| `rc7_business_movie` | 35 | 35 | — |
| `rc7_business_no_data` | 35 | 35 | — |
| `rc7_business_off_topic` | 10 | 10 | — |
| `rc7_business_period_pair` | 35 | 35 | — |
| `rc7_business_personal_data` | 35 | 35 | — |
| `rc7_business_unauthorized` | 35 | 35 | — |
| `rc7_business_unauthorized_branch` | 35 | 28 | 7 entity_code |
| `rc7_customer_area` | 35 | 35 | — |
| `rc7_customer_booking_reference` | 35 | 35 | — |
| `rc7_customer_cinema_movie` | 150 | 150 | — |
| `rc7_customer_confirmation` | 35 | 35 | — |
| `rc7_customer_credentials` | 35 | 35 | — |
| `rc7_customer_movie_cinema` | 150 | 140 | 10 entity_code |
| `rc7_customer_other_user_data` | 35 | 35 | — |
| `rc7_customer_showtime` | 35 | 35 | — |
| `rc7_customer_unauthorized` | 35 | 35 | — |
| **Tổng** | **2.150** | **2.093** | **57** |

## Số mẫu RC7 theo agent, split, vai trò

| Agent | Split | Vai trò | Mẫu |
|---|---|---|---:|
| customer | train | CLIENT | 980 |
| customer | validation | CLIENT | 49 |
| customer | test | CLIENT | 57 |
| customer | benchmark | CLIENT | 116 |
| business | train | ADMIN | 870 |
| business | train | MANAGER | 810 |
| business | validation | ADMIN | 23 |
| business | validation | MANAGER | 17 |
| business | test | ADMIN | 35 |
| business | test | MANAGER | 15 |
| business | benchmark | ADMIN | 43 |
| business | benchmark | MANAGER | 56 |
| business | benchmark | STAFF | 7 |
| **Tổng** | | | **3.078** |

Các nhóm held-out RC6 giữ split test/validation. Kiểm tra `test_static_paraphrase`, `test_template_dates`, `test_business_time` và toàn bộ `make lint test` là cổng cho commit Data. Không push theo chỉ dẫn mới của người dùng.
