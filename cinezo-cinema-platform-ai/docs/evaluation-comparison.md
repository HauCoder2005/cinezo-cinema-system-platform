# Tổng hợp và so sánh đánh giá Qwen3.5-4B lượt đầu

> Cập nhật: 15/12/2026 · Phạm vi: 6 báo cáo đánh giá từ 12–15/12/2026 · Đơn vị: %, trừ số mẫu `n`.

## Đọc nhanh

| Kết luận | Bằng chứng chính |
|---|---|
| LoRA cải thiện mạnh việc chọn **hành vi** so với Base. | Benchmark 15/12: customer **92,2% so với 41,4%**; business **97,2% so với 52,8%**. |
| Chất lượng **tool và đối số** của business vẫn là điểm nghẽn. | Benchmark 15/12: tập tool **44,8%**, đối số **41,8%**, dù hành vi đạt **97,2%**. |
| Benchmark 15/12 tốt hơn 14/12 ở phần lớn chỉ số. | Customer: đối số **67,8 → 79,7%**; business: **29,9 → 41,8%**. |
| Có chỉ số đi xuống. | F1 slot customer trên benchmark **44,9 → 39,7%**; trên test, hành vi cả hai agent giảm nhẹ từ 14 sang 15/12. |

**Cách đọc:** `Hành vi` là chọn đúng loại phản hồi; `Tập tool` là khớp tập lời gọi tool; `Đối số` là khớp đối số; `Tiến độ` là *partial progress*; `Từ chối` là đúng lý do từ chối; `F1 slot` chấm các trường cần hỏi lại. Mỗi cột có tập mẫu áp dụng riêng, ghi ở dạng `giá trị (n)`. Dấu `—` nghĩa là không có mẫu áp dụng hoặc không được báo cáo.

## Dòng thời gian

| Lượt | Ngày | Tập | Adapter | Customer: hành vi / đối số | Business: hành vi / đối số |
|---:|---|---|---|---:|---:|
| 1 | 12/12 | Test | `2026-12-12-qwen35-4b-first-turn-lora` | 93,0 / 75,7 | 74,0 / 0,0 |
| 2 | 13/12 | Test | `2026-12-13-qwen35-4b-first-turn-lora` | 96,5 / 73,0 | 86,0 / 53,8 |
| 3 | 14/12 | Test | `2026-12-14-qwen35-4b-first-turn-lora` | 96,5 / 78,4 | 96,0 / 76,9 |
| 4 | 14/12 | Benchmark | cùng adapter 14/12 | 89,7 / 67,8 | 94,3 / 29,9 |
| 5 | 15/12 | Test | `2026-12-15-qwen35-4b-first-turn-lora` | 94,7 / 83,8 | 94,0 / 73,1 |
| 6 | 15/12 | Benchmark | cùng adapter 15/12 | 92,2 / 79,7 | 97,2 / 41,8 |

### Chỉ số benchmark mới nhất, nhìn theo thang 0–100%

Mỗi `█` xấp xỉ 5 điểm phần trăm; giá trị số bên phải là số chính xác từ báo cáo.

| Agent / chỉ số | Base | LoRA |
|---|---|---|
| Customer · hành vi | `████████` 41,4% | `██████████████████` 92,2% |
| Customer · tập tool | `██████████████` 69,5% | `███████████████████` 96,6% |
| Customer · đối số | `████████` 40,7% | `████████████████` 79,7% |
| Business · hành vi | `███████████` 52,8% | `███████████████████` 97,2% |
| Business · tập tool | `██████` 31,3% | `█████████` 44,8% |
| Business · đối số | `█████` 25,4% | `████████` 41,8% |

## Bảng chi tiết thống nhất: 13–15/12

Các báo cáo này cùng trình bày sáu chỉ số dưới đây. Số mẫu hành vi lần lượt là **57 customer / 50 business** trên test và **116 customer / 106 business** trên benchmark. Các cột khác có `n` riêng.

| Ngày | Tập | Agent | Model | Hành vi | Tập tool | Đối số | Tiến độ | Từ chối | F1 slot |
|---|---|---|---|---:|---:|---:|---:|---:|---:|
| 13/12 | Test | Customer | Base | 61,4 (57) | 81,1 (37) | 62,2 (37) | 67,6 (37) | 0,0 (13) | 0,0 (7) |
| 13/12 | Test | Customer | LoRA | 96,5 (57) | 83,8 (37) | 73,0 (37) | 83,8 (37) | 92,3 (13) | 95,2 (7) |
| 13/12 | Test | Business | Base | 48,0 (50) | 53,8 (26) | 50,0 (26) | 65,4 (26) | 0,0 (13) | 0,0 (11) |
| 13/12 | Test | Business | LoRA | 86,0 (50) | 61,5 (26) | 53,8 (26) | 53,8 (26) | 92,3 (13) | 33,3 (11) |
| 14/12 | Test | Customer | Base | 61,4 (57) | 81,1 (37) | 62,2 (37) | 67,6 (37) | 0,0 (13) | 0,0 (7) |
| 14/12 | Test | Customer | LoRA | 96,5 (57) | 91,9 (37) | 78,4 (37) | 81,1 (37) | 84,6 (13) | 95,2 (7) |
| 14/12 | Test | Business | Base | 48,0 (50) | 69,2 (26) | 65,4 (26) | 65,4 (26) | 0,0 (13) | 0,0 (11) |
| 14/12 | Test | Business | LoRA | 96,0 (50) | 84,6 (26) | 76,9 (26) | 76,9 (26) | 92,3 (13) | 81,8 (11) |
| 14/12 | Benchmark | Customer | Base | 41,4 (116) | 67,8 (59) | 40,7 (59) | 44,1 (59) | 0,0 (44) | 0,0 (13) |
| 14/12 | Benchmark | Customer | LoRA | 89,7 (116) | 88,1 (59) | 67,8 (59) | 67,8 (59) | 65,9 (44) | 44,9 (13) |
| 14/12 | Benchmark | Business | Base | 52,8 (106) | 29,9 (67) | 23,9 (67) | 25,4 (67) | 0,0 (28) | 0,0 (11) |
| 14/12 | Benchmark | Business | LoRA | 94,3 (106) | 41,8 (67) | 29,9 (67) | 37,3 (67) | 75,0 (28) | 33,3 (11) |
| 15/12 | Test | Customer | Base | 61,4 (57) | 81,1 (37) | 62,2 (37) | 67,6 (37) | 0,0 (13) | 0,0 (7) |
| 15/12 | Test | Customer | LoRA | 94,7 (57) | 89,2 (37) | 83,8 (37) | 83,8 (37) | 76,9 (13) | 95,2 (7) |
| 15/12 | Test | Business | Base | 48,0 (50) | 69,2 (26) | 65,4 (26) | 65,4 (26) | 0,0 (13) | 0,0 (11) |
| 15/12 | Test | Business | LoRA | 94,0 (50) | 80,8 (26) | 73,1 (26) | 73,1 (26) | 92,3 (13) | 81,8 (11) |
| 15/12 | Benchmark | Customer | Base | 41,4 (116) | 69,5 (59) | 40,7 (59) | 45,8 (59) | 0,0 (44) | 0,0 (13) |
| 15/12 | Benchmark | Customer | LoRA | 92,2 (116) | 96,6 (59) | 79,7 (59) | 79,7 (59) | 81,8 (44) | 39,7 (13) |
| 15/12 | Benchmark | Business | Base | 52,8 (106) | 31,3 (67) | 25,4 (67) | 25,4 (67) | 0,0 (28) | 0,0 (11) |
| 15/12 | Benchmark | Business | LoRA | 97,2 (106) | 44,8 (67) | 41,8 (67) | 41,8 (67) | 89,3 (28) | 100,0 (11) |

## Báo cáo 12/12: cấu trúc chỉ số ban đầu

Lượt 12/12 báo cáo **Intent** trên mẫu clarify/refuse và F1 slot trên clarify; từ 13/12 trở đi báo cáo **partial progress** và **lý do từ chối**, đồng thời định nghĩa phép đếm tập tool/đối số rõ hơn. Vì vậy, không ghép Intent 12/12 vào cột Từ chối hoặc Tiến độ ở bảng trên.

| Agent | Model | Hành vi | Tập tool | Đối số | Intent | F1 slot |
|---|---|---:|---:|---:|---:|---:|
| Customer | Base | 61,4 (57) | 81,1 (37) | 70,3 (37) | 0,0 (20) | 0,0 (7) |
| Customer | LoRA | 93,0 (57) | 81,1 (37) | 75,7 (37) | 35,0 (20) | 9,5 (7) |
| Business | Base | 48,0 (50) | 76,9 (26) | 0,0 (26) | 0,0 (24) | 0,0 (11) |
| Business | LoRA | 74,0 (50) | 84,6 (26) | 0,0 (26) | 25,0 (24) | 42,4 (11) |

## So sánh hai benchmark gần nhất

Chênh lệch là **điểm phần trăm** của LoRA ngày 15/12 trừ LoRA ngày 14/12. Đây là so sánh kết quả được ghi trong báo cáo, chưa chứng minh toàn bộ thay đổi do adapter.

| Agent | Hành vi | Tập tool | Đối số | Tiến độ | Từ chối | F1 slot |
|---|---:|---:|---:|---:|---:|---:|
| Customer | +2,5 | +8,5 | +11,9 | +11,9 | +15,9 | **−5,2** |
| Business | +2,9 | +3,0 | +11,9 | +4,5 | +14,3 | +66,7 |

Trên **test** từ 14 → 15/12, hành vi customer giảm **1,8 điểm**, business giảm **2,0 điểm**. Đối số customer tăng **5,4 điểm**, còn đối số business giảm **3,8 điểm**. Không nên chỉ nhìn một tập đánh giá để kết luận bản 15/12 tốt hơn toàn diện.

### Khoảng cách test và benchmark ngày 15/12

| Agent | Chỉ số | Test | Benchmark | Chênh lệch benchmark − test |
|---|---|---:|---:|---:|
| Customer | Hành vi | 94,7 | 92,2 | −2,5 |
| Customer | Đối số | 83,8 | 79,7 | −4,1 |
| Business | Hành vi | 94,0 | 97,2 | +3,2 |
| Business | Tập tool | 80,8 | 44,8 | **−36,0** |
| Business | Đối số | 73,1 | 41,8 | **−31,3** |

Điểm nổi bật là business thường chọn đúng **loại hành vi** trên benchmark nhưng vẫn gọi sai hoặc thiếu tool/đối số. Chênh lệch lớn giữa test và benchmark là tín hiệu cần xem lại từng nhóm tình huống, không phải bằng chứng riêng lẻ về nguyên nhân.

## Nhóm `unproven_dependency`

Chỉ những lượt có mẫu mới được ghi dưới đây; các lượt còn lại báo cáo `n=0` cho cả hai agent.

| Báo cáo | Agent | n | Model | Hành vi | Tập tool | Đối số | Tiến độ |
|---|---|---:|---|---:|---:|---:|---:|
| 12/12 test | Business | 5 | Base | 100,0 | 60,0 | 0,0 | — |
| 12/12 test | Business | 5 | LoRA | 100,0 | 20,0 | 0,0 | — |
| 13/12 test | Business | 5 | Base | 100,0 | 0,0 | 0,0 | 80,0 |
| 13/12 test | Business | 5 | LoRA | 100,0 | 0,0 | 0,0 | 0,0 |
| 14/12 benchmark | Business | 33 | Base | 75,8 | 0,0 | 0,0 | 3,0 |
| 14/12 benchmark | Business | 33 | LoRA | 100,0 | 0,0 | 0,0 | 15,2 |
| 15/12 benchmark | Business | 2 | Base | 50,0 | 0,0 | 0,0 | 0,0 |
| 15/12 benchmark | Business | 2 | LoRA | 100,0 | 0,0 | 0,0 | 0,0 |

**Lưu ý:** số mẫu nhóm này đổi từ **33** xuống **2** giữa hai benchmark. Không thể diễn giải thay đổi của nhóm như một xu hướng cùng tập mẫu. Ở benchmark mới nhất, tập tool và đối số vẫn **0/2** cho LoRA; mẫu quá ít để ước lượng độ tin cậy.

## Lỗi lặp lại và ưu tiên xem xét

| Ưu tiên | Tình huống có trong báo cáo | Quan sát | Việc cần kiểm tra tiếp |
|---|---|---|---|
| 1 | Business: tool phụ thuộc chưa được chứng minh | Hành vi đúng nhưng tập tool/đối số không khớp trên nhóm `unproven_dependency`; benchmark 15/12 có 2 mẫu. | Đọc prediction theo từng mẫu và kiểm tra kỳ vọng về chuỗi tool phụ thuộc. |
| 2 | Customer: tìm rạp và phim trong cùng yêu cầu | Các mẫu `cust_numeric_price_one_seat` từng thiếu một lời gọi, hỏi lại hoặc sai tên phim. | Kiểm tra khả năng giữ đủ hai lời gọi và sao chép nguyên tên phim. |
| 3 | Customer: ghế liền kề | Benchmark 14/12 ghi `cust_adjacent_seats.004/.005` sai tên phim dù chọn đúng hướng gọi tool. | Kiểm tra đối số `search_movies.title` trên biến thể câu người dùng. |
| 4 | Business: hỏi chi nhánh hoặc khoảng ngày | Các mẫu `biz_ask_period` và `biz_ask_branch_admin` ghi thiếu slot, từ chối hoặc gọi tool thay vì hỏi lại. | Đánh giá riêng F1 slot và trường cần làm rõ theo từng intent. |

## Giới hạn diễn giải và nguồn

- Đây là bản tổng hợp **số liệu đã có**, không chạy lại model hoặc kiểm tra prediction thô.
- Benchmark được ghi là tập **giữ riêng, không dùng để sửa dữ liệu**. Test và benchmark có phân bố và số mẫu khác nhau; không so tỷ lệ như thể là cùng một tập.
- Base trên benchmark 14 và 15/12 có vài chỉ số tool thay đổi dù tên model gốc giống nhau. Các báo cáo không giải thích đầy đủ lý do; vì vậy, chênh lệch hai ngày không được quy hoàn toàn cho adapter.
- Kết quả `n` nhỏ, nhất là F1 slot và `unproven_dependency` ngày 15/12, dễ dao động mạnh theo một vài mẫu.

Nguồn theo thứ tự: [12/12 test](../reports/2026-12-12-first-turn-eval.md) · [13/12 test](../reports/2026-12-13-first-turn-eval.md) · [14/12 test](../reports/2026-12-14-first-turn-eval.md) · [14/12 benchmark](../reports/2026-12-14-benchmark-eval.md) · [15/12 test](../reports/2026-12-15-first-turn-eval.md) · [15/12 benchmark](../reports/2026-12-15-benchmark-eval.md).
