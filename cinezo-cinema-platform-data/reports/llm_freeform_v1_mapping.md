# Ánh xạ freeform (LLM) — llm_freeform_v1

Ánh xạ được **100/100**, còn **0** mục `needs_review`.

## Thay thực thể

| ID | Câu gốc | Câu sau thay | Lý do |
|---|---|---|---|
| `ff_c002` | cho mình xem thông tin phim Hành Tinh Cát 3 với, phim dài bao lâu | cho mình xem thông tin phim Quỹ Đạo Hạt Sương với, phim dài bao lâu | Tên phim thay bằng phim demo thể loại SCI_FI. |
| `ff_c006` | dem ma am bao nhieu tuoi moi dc coi | Đêm Gương Không Bóng bao nhieu tuoi moi dc coi | Tên phim thay bằng phim demo thể loại HORROR. |
| `ff_c011` | Nhà Bà Nữ 2 ai đóng vậy | Tiệm Cười Trên Mây ai đóng vậy | Tên phim thay bằng phim demo thể loại COMEDY. |
| `ff_c014` | Hành Tinh Cát 3 suất tối mai ở thủ đức còn 2 ghế cạnh nhau ko | Quỹ Đạo Hạt Sương suất tối mai ở thủ đức còn 2 ghế cạnh nhau ko | Tên phim thay bằng phim demo thể loại SCI_FI. |
| `ff_c015` | đặt 3 vé suất 19h tối thứ 7 phim nhà bà nữ 2 thì hết bao nhiêu tiền | đặt 3 vé suất 19h tối thứ 7 phim Tiệm Cười Trên Mây thì hết bao nhiêu tiền | Tên phim thay bằng phim demo thể loại COMEDY. |
| `ff_c019` | 2 vé + 1 combo bắp nước suất tối nay dem ma am q7 tính tiền giúp | 2 vé + 1 combo bắp nước suất tối nay Đêm Gương Không Bóng q7 tính tiền giúp | Tên phim thay bằng phim demo thể loại HORROR. |
| `ff_c024` | có rạp nào chiếu hành tinh cát 3 bản imax ko, suất tối nay | có rạp nào chiếu Quỹ Đạo Hạt Sương bản imax ko, suất tối nay | Tên phim thay bằng phim demo thể loại SCI_FI. |
| `ff_c027` | đặt cho mình 2 vé dem ma am | đặt cho mình 2 vé Đêm Gương Không Bóng | Tên phim thay bằng phim demo thể loại HORROR. |
| `ff_c051` | giá vé suất 20h phim hành tinh cát 3 tối mai q7 | giá vé suất 20h phim Quỹ Đạo Hạt Sương tối mai q7 | Tên phim thay bằng phim demo thể loại SCI_FI. |
| `ff_c058` | review phim dem ma am co hay ko, spoil cai ket di | review phim Đêm Gương Không Bóng co hay ko, spoil cai ket di | Tên phim thay bằng phim demo thể loại HORROR. |
| `ff_b025` | bán được tổng bao nhiêu vé phim dem ma am tháng này | bán được tổng bao nhiêu vé phim Đêm Gương Không Bóng tháng này | Tên phim thay bằng phim demo thể loại HORROR. |

## Mục cần xem lại

| ID | Lý do |
|---|---|

## Quyết định RC3 cho 16 câu đã duyệt

| ID | Quyết định |
|---|---|
| `ff_c014` | Tra phim, rạp và lịch. Fixture không có suất phim khoa học viễn tưởng ở Thủ Đức tối đó. |
| `ff_c015` | Hỏi rạp và suất thay thế vì lịch demo không có suất 19:00. |
| `ff_c016` | Hỏi khu vực để xác định suất gần nhất. |
| `ff_c018` | Tra tên rạp Quận 1 rồi lấy suất trong ngày và lọc khung chiều. |
| `ff_c019` | Tra phim, rạp, suất và ghế rồi tính giá cặp ghế thường với combo bắp nước. |
| `ff_c023` | Tra phim, rạp và lịch. Không có suất hoạt hình chiều Chủ nhật ở Gò Vấp. |
| `ff_c024` | Tra phim rồi tra lịch từng rạp. Mock cần cung cấp loại phòng để lọc IMAX. |
| `ff_c051` | Hỏi suất thay thế và ghế vì không có suất 20:00. |
| `ff_b003` | Xếp hạng phim theo số vé trong tháng 11, giới hạn chi nhánh quản lý. |
| `ff_b005` | Dùng chế độ xếp hạng toàn chuỗi dành cho ADMIN trong tháng 11. |
| `ff_b008` | Dùng chế độ xếp hạng toàn chuỗi cho quý 4 đến mốc tham chiếu. |
| `ff_b009` | So hai kỳ, xếp hạng doanh thu phim từng kỳ và đối chiếu lấp đầy, không suy diễn nhân quả. |
| `ff_b010` | So hai đoạn tháng tương ứng rồi so bảng xếp hạng phim hai kỳ. |
| `ff_b011` | Tra lấp đầy theo suất và xếp hạng phim theo occupancy. |
| `ff_b012` | Xếp hạng chi nhánh và lấy hạng phim tại chi nhánh cuối bảng do mock trả về. |
| `ff_b015` | Dự báo ngày đã hỏi, rồi dùng hạng occupancy lịch sử để đề xuất có điều kiện. |
