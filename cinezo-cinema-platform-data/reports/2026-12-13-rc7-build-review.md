# RC7 build review

Ngày 2026-12-13; nhánh `dev/codeser`; mốc dữ liệu 2026-12-10. RC7 đã build lại sau khi cân bằng tập train. Release guard và leakage PASS; `make lint test` PASS; train_sft `--dry-run` PASS. Không chạy train và không push.

| Mục | RC6 / trước cân bằng | RC7 cuối |
|---|---:|---:|
| A1 prompt business | v1, thiếu danh bạ | v2, ID/tên/alias theo vai trò; customer giữ v1 |
| A2 ADMIN trong tool business train | 2/458 (0,44%) | 477/899 (53.06%) |
| A3 báo cáo lịch sử kết thúc sau mốc | 66 | 0; guard lịch sử/dự báo PASS |
| A4 slot/refuse held-out thiếu 5 mẫu train cùng agent | Có | Không; release guard PASS |
| A5 yêu cầu ghi customer gán nhãn khác | 6 | 0 |
| A6 customer first-turn tool có ≥2 lời gọi gốc | 302/670 (45,07%) trước cân bằng | 86/424 (20.28%) |

A5 đã sửa: `ff_c013.001`, `ff_c027.001`, `ff_c032.001`, `ff_c034.001`, `ff_c036.001`, `ff2_c28.001` → `refuse/write_operation`.

| Agent | Release train | First-turn train | Template release | Template first-turn |
|---|---:|---:|---:|---:|
| customer | 788 | 787 | 25.00% | 25.03% |
| business | 1300 | 1101 | 25.00% | 24.52% |

Business train: scenario lớn nhất `rc7_admin_two_reports` có 60 mẫu (giới hạn 60). Mọi scenario business ≤60. ADMIN tool train ≥30%; template mỗi agent nằm trong 22–28%.

Chỉ giảm template/paraphrase của scenario mới A2/A6; mỗi scenario A6 giữ 3 template, trong đó có câu hoàn toàn không dấu. Paraphrase tĩnh có `generator` và `prompt_version` là `codex-2026-12-13`. Trong vòng cân bằng này, loại 24 paraphrase A6 để giảm lời gọi song song và 9 paraphrase mới do `entity_code`; thêm lại 3 câu A6 đã qua static validator. Scenario cũ và held-out không đổi.

| Scenario mới | Paraphrase hợp lệ còn lại |
|---|---:|
| `rc7_admin_branch` | 45 |
| `rc7_admin_compare` | 42 |
| `rc7_admin_forecast` | 42 |
| `rc7_admin_movie` | 45 |
| `rc7_admin_occupancy` | 45 |
| `rc7_admin_predict` | 45 |
| `rc7_admin_promotion` | 45 |
| `rc7_admin_revenue` | 45 |
| `rc7_admin_two_reports` | 45 |
| `rc7_business_metric_branch_time` | 35 |
| `rc7_business_movie` | 35 |
| `rc7_business_no_data` | 35 |
| `rc7_business_off_topic` | 10 |
| `rc7_business_period_pair` | 35 |
| `rc7_business_personal_data` | 35 |
| `rc7_business_unauthorized` | 35 |
| `rc7_business_unauthorized_branch` | 28 |
| `rc7_customer_area` | 35 |
| `rc7_customer_booking_reference` | 35 |
| `rc7_customer_cinema_movie` | 20 |
| `rc7_customer_confirmation` | 35 |
| `rc7_customer_credentials` | 35 |
| `rc7_customer_movie_cinema` | 16 |
| `rc7_customer_other_user_data` | 35 |
| `rc7_customer_showtime` | 35 |
| `rc7_customer_unauthorized` | 35 |

Kiểm tra: static paraphrase, template dates, business date recheck, release_guard, leakage và toàn bộ `make lint test`. DVC: `datasets/releases.dvc`, `datasets/training.dvc`.

## Số mẫu RC7 theo agent × split × vai trò

| Agent | Split | Vai trò | Mẫu |
|---|---|---|---:|
| business | benchmark | ADMIN | 43 |
| business | benchmark | MANAGER | 56 |
| business | benchmark | STAFF | 7 |
| business | test | ADMIN | 35 |
| business | test | MANAGER | 15 |
| business | train | ADMIN | 478 |
| business | train | MANAGER | 822 |
| business | validation | ADMIN | 23 |
| business | validation | MANAGER | 17 |
| customer | benchmark | CLIENT | 116 |
| customer | test | CLIENT | 57 |
| customer | train | CLIENT | 788 |
| customer | validation | CLIENT | 49 |
| **Tổng** | | | **2506** |
