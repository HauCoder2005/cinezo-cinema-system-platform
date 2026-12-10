# Kiểm tra kết nối frontend và dashboard giám sát

Ngày kiểm tra: 2026-12-06. Phạm vi: backend Docker local, dashboard Grafana, kết nối API frontend và nhóm quản lý người dùng.

## Kết quả

- Backend Docker bind `127.0.0.1:18080 -> 8080`; `GET http://localhost:18080/api/auth/csrf` trả HTTP 200. Request với `Origin: http://localhost:3000` nhận `Access-Control-Allow-Origin` cùng `Access-Control-Allow-Credentials: true`.
- Prometheus trả tập rỗng cho truy vấn 5xx khi chưa có lỗi. Dashboard Grafana đã dùng `or vector(0)` để biểu diễn 0 thay vì `No data`; Grafana đã restart và file provision trong container đã được kiểm tra.
- Frontend `.env` trước đó trỏ API và ảnh vào `localhost:8080`; đã đổi thành `localhost:18080`. `EditStaffPopup` dùng nhầm `NEXT_PUBLIC_API_URL` khi dựng URL avatar; đã chuyển sang tiện ích `resolveMediaUrl` chung.
- Các bảng user/staff, popup thêm/sửa nhân viên đã chuyển interface props/form sang file `*.types.ts`. Một số màn dùng URL ảnh hardcode được chuyển sang tiện ích chung.
- `npx tsc --noEmit --pretty false` đạt. Lint còn lỗi tồn tại trước thay đổi tại `Dashboard.tsx` và `ShowtimeSchedulerScreen.tsx` do cập nhật state trong effect. Đây là phần cần refactor riêng cùng luồng trạng thái của hai màn.

## Trạng thái runtime

Next.js 16 lưu bundle dev trong `.next/dev`; bundle đang phục vụ tại `localhost:3000` dùng `localhost:18080/api`. Các file cũ trong `.next/static` và `.next/server` thuộc build production trước đó, vẫn chứa `localhost:8080/api`. Nếu chạy bằng `next start`, cần build lại frontend. Tiến trình `next dev` đã được khởi động lại và kiểm tra HTTP 200.

Backend Docker trả HTTP 200 nhưng danh sách phim, banner và bài viết công khai hiện là mảng rỗng trong PostgreSQL local. Trang chủ có thể trông như không lấy được dữ liệu dù request đã thành công.

Backend bind vào `127.0.0.1:18080`, nên không truy cập được qua `192.168.1.40:18080`. Nếu mở frontend từ thiết bị khác hoặc bằng IP LAN, cấu hình API `localhost:18080` sẽ trỏ sai máy; cần cùng hostname trên máy phát triển hoặc một proxy/gateway phù hợp. Với frontend tại `http://localhost:3000`, API và CORS đã kiểm tra thành công.

## Phạm vi tiếp theo

Đợt này tập trung vào kết nối backend và nhóm màn liên quan; các interface trong component khác chưa được tách hàng loạt. Cần xử lý theo từng feature với kiểm tra TypeScript và lint để tránh thay đổi contract không chủ đích.
