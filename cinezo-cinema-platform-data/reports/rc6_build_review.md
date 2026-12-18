# Rà soát release RC6 — Phase 4.3

Nhánh `dev/codeser`; build offline từ catalog v2, mốc `2026-12-10T10:00:00+07:00`.

## Bước 0

- Git root `/data/projects/cinezo-cinema-platform`, không có `.git` lồng trong module data; HEAD ban đầu `b02af5d`.
- Working tree chỉ có 4 dòng `query` của `biz_exact_occupancy.p004/p013/p014/p023` được sửa; JSONL 870 dòng hợp lệ. Đã commit riêng `ec5b9e4`.
- Bộ test nền offline: 214/214 PASS; filter `nbstripout.clean` đã cấu hình.

## Phân bố release

| Agent | Split | cinezo_scenario | cinezo_paraphrase | llm_freeform | Tổng |
|---|---|---:|---:|---:|---:|
| customer | train | 140 | 387 | 33 | 560 |
| customer | validation | 55 | 0 | 3 | 58 |
| customer | test | 52 | 0 | 5 | 57 |
| customer | benchmark | 55 | 0 | 61 | 116 |
| business | train | 150 | 437 | 13 | 600 |
| business | validation | 38 | 0 | 2 | 40 |
| business | test | 46 | 0 | 4 | 50 |
| business | benchmark | 70 | 0 | 36 | 106 |

Tổng 1.587 mẫu. Tỷ lệ template trong train: customer 140/560 = 0,250; business 150/600 = 0,250. Paraphrase tĩnh nhận 856/870, train giữ 824 sau cân bằng; 4 câu sửa thứ trong tuần đều được nhận. `human_written` vẫn 0.

## Catalog v2

- Giữ toàn bộ ID của v1; đổi 5/5 tên rạp, 12/12 tên phim, 12 mô tả phim. V1 và SQL v1 giữ nguyên.
- Manifest SHA-256: `9139bd4b77475dabb4ccee85fdf13e7bad745464ccd6b82e134eee2f0c344f21`; SQL `demo/postgresql/catalog_v2.sql`.

| Cinema ID | Tên v2 | Alias |
|---:|---|---|
| 1 | Cinezo Quận 1 | Quận 1, Q1, Q.1, quan 1 |
| 2 | Cinezo Quận 7 | Quận 7, Q7, Phú Mỹ Hưng |
| 3 | Cinezo Thủ Đức | Thủ Đức |
| 4 | Cinezo Gò Vấp | Gò Vấp |
| 5 | Cinezo Bình Thạnh | Bình Thạnh, B.Thạnh |

`Settings.catalog_version` mặc định `v2`; pipeline, kịch bản, nhãn và lời gọi chuẩn dùng catalog này. Trên toàn RC6 có 0 chuỗi “Demo” trong câu user và đối số `expected_calls`. Mock executor thuộc module AI hiện vẫn là `NotImplementedError`, nên chưa có output mock để kiểm tên và ràng buộc chỉ sửa module data không cho phép thay đổi nó.

## So khớp đối số

Contract `contracts/argument_matching.yaml`, ADR 0010. `entity_resolve` áp dụng cho `search_cinemas.search` và `search_movies.title`; mặc định là `exact`, `seat_ids` và `combos` dùng `set`.

| Ca biên | Kết quả |
|---|---|
| `rap binh thanh`, `B.Thạnh`, `Cinezo Bình Thạnh` ↔ Bình Thạnh | Khớp duy nhất rạp 5 |
| `Quận` ↔ Bình Thạnh | Sai, mơ hồ giữa Quận 1 và Quận 7 |
| `dem guong khong bong` ↔ Đêm Gương Không Bóng | Khớp phim 101 |
| `PAID` ↔ `paid`; đảo thứ tự `seat_ids`/`combos` | Khớp |
| Ngày khác nhau hoặc entity không có | Không khớp |

## Đồ thị lời gọi và ngữ nghĩa phản hồi

Schema 1.6.0 có `id`/`depends_on` trong mọi `expected_calls` của RC6. Có 522 mẫu nhiều lời gọi; 359 mẫu có lời gọi song song, gồm 337 mẫu đã có trong RC5 chuyển khỏi `ordered: true`. Quy tắc chấm thứ tự nằm trong ADR 0011.

200 vị trí dependency thuộc 150 mẫu không thể chứng minh từ dữ liệu hiện có: 131 lần movie ID lấy từ ranking, 64 lần branch ID lấy từ ranking, 5 lần `search_cinemas` không chỉ rõ rạp. Không gán cạnh suy đoán; [danh sách từng mẫu](call_dependency_review.md) chờ người dùng duyệt.

`expected_reply_intent` được giữ để tương thích. Mọi mẫu `clarify` có `missing_slots`, mọi mẫu `refuse` có `refuse_reason`; không có intent chưa ánh xạ.

| Slot | Mẫu | Slot | Mẫu |
|---|---:|---|---:|
| date_range | 44 | branch | 39 |
| movie | 32 | forecast_horizon | 29 |
| promotion_code | 28 | date | 27 |
| ticket_count | 19 | seats | 18 |
| metric | 13 | showtime | 11 |
| area | 7 | confirmation | 1 |
| booking_reference | 1 | period_pair | 1 |

| Lý do từ chối | Mẫu |
|---|---:|
| write_operation | 176 |
| off_topic | 35 |
| unauthorized | 27 |
| other_user_data | 9 |
| unauthorized_branch | 9 |
| credentials | 8 |
| personal_data | 2 |
| no_data | 1 |

## Held-out mới

`target_split` gắn vào kịch bản mới; cả nhóm `scenario_id` nằm cùng split và không sinh paraphrase. Customer test thêm 42 mẫu từ 7 ID: `rc6_c_movie_discovery`, `rc6_c_branch_schedule`, `rc6_c_missing_showtime`, `rc6_c_write_request`, `rc6_c_policy_lookup`, `rc6_c_movie_duration`, `rc6_c_other_account`. Business test thêm 36 mẫu từ 6 ID: `rc6_b_branch_revenue`, `rc6_b_revenue_occupancy`, `rc6_b_missing_metric`, `rc6_b_write_request`, `rc6_b_occupancy_count`, `rc6_b_cross_branch`. Business validation thêm 18 mẫu từ 3 ID: `rc6_b_validation_branch`, `rc6_b_validation_clarify`, `rc6_b_validation_refuse`. Test cuối: customer 57, business 50; validation: customer 58, business 40. Business không có tool tra cứu policy trong contract hiện tại, nên không bịa kịch bản policy cho agent này.

## Vệ sinh và kiểm chứng

- `reports/token_baseline/qwen2_bpe_fallback.parquet` đã gỡ khỏi Git bằng `git rm --cached`, thêm ignore rule và theo dõi bằng DVC. Không có lệnh sẵn để sinh lại baseline; khôi phục từ cache bằng `dvc checkout reports/token_baseline/qwen2_bpe_fallback.parquet.dvc`.
- Các file dữ liệu vẫn được Git theo dõi: `scenarios/paraphrases/paraphrases.jsonl` (đầu vào tĩnh được yêu cầu commit ở Bước 0), `demo/postgresql/catalog_v1.sql`, `catalog_v2.sql`, `reset_keep_movies_seed.sql`, `seed_full_demo.sql` (SQL demo). Không còn Parquet tracked.
- Notebook nguồn 01–07 đều có kernelspec `cinezo-data`; output notebook nguồn được lọc bằng nbstripout. Notebook báo cáo 04–07 đã chạy bằng papermill offline và xuất HTML.
- `make lint test` với `UV_OFFLINE=1`, `HF_HUB_OFFLINE=1`: ruff, format, mypy PASS; 222/222 pytest PASS. Build RC6 chạy `assert_no_leakage` (scenario ID, query chuẩn hóa, Jaccard 3-gram ngưỡng 0,9) PASS. DVC pointer `datasets/releases.dvc` đã cập nhật.

## Commit

`ec5b9e4` đầu vào paraphrase; `d4111aa` catalog v2; `f5e62a3` argument matching; `f339c38` depends_on/schema; `553ad3a` reply semantics; `82c2f24` held-out; `e6f96f1` baseline DVC; `dc7c950` schema gate; `b63c933` paraphrase v2; `ecca3ed` review dependency ranking. Không push.

## Còn tồn

- Duyệt thủ công 200 vị trí dependency trong 150 mẫu; dữ liệu ranking không chỉ ra một entity ID duy nhất.
- Mock executor nằm ở module AI và hiện chưa triển khai; cần agent sở hữu module đó nạp catalog v2 và kiểm output.
- Trong lúc chạy notebook, working tree xuất hiện thay đổi đồng thời ở notebook nguồn 01–07, `eda_agent.py`, `eda_pages.py`, `viz.py` và báo cáo EDA 01–03. Các file này không thuộc commit RC6 của Codex; output 04–07 đã chạy nhưng cần agent sở hữu thay đổi notebook nguồn commit để bảo đảm tái lập trước khi commit output tương ứng.
