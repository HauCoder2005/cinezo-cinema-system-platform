# Kiểm tra tải trang và API phim — 2026-12-06

## Phạm vi và bằng chứng

- Đo tại môi trường local: Next.js dev trên cổng 3000, backend Docker trên cổng 18080. Backend Docker có thể đang dùng image cũ hơn source hiện tại; số đo này không đại diện cho production.
- Lần đầu mở `/movies` qua dev server có TTFB khoảng 3,64 giây; lần mở lại khoảng 40 ms. Dev server biên dịch route ở lần truy cập đầu và trả `Cache-Control: no-cache`.
- Với production build chạy local, TTFB trang `/` khoảng 2,5 ms và `/movies` khoảng 1,7 ms. Đây là thời gian nhận HTML, chưa bao gồm tải ảnh, JavaScript và render trong trình duyệt.
- API local: `/api/public/movies/status` khoảng 17 ms, `/api/public/movies?page=1&perPage=10` khoảng 12 ms, `/api/public/movie-detail/24` khoảng 2,5 ms. Số đo từ Prometheus trong cửa sổ 5 phút cho các API phim công khai cũng nằm khoảng 7–9 ms trung bình. Chưa có bằng chứng để quy chậm trang công khai cho JPA/JDBC.
- Production HTML sau thay đổi tham chiếu khoảng 834 KB JavaScript thô ở `/`, 888 KB ở `/movies`, và 1.325 KB ở `/admin/movies`. Đây là tổng kích thước file trước nén và trước cache, không phải lượng tải thực tế mỗi lần chuyển trang.

## Thay đổi

- Giữ trạng thái sáng/tối ở `AppThemeProvider`, chuyển MUI `ThemeProvider` và `CssBaseline` ra khỏi layout gốc. Trang admin nhận MUI ở layout admin; các trang booking, vé, hồ sơ và trang báo lỗi quyền nhận MUI theo tuyến.
- `QuickBookingModal` tại trang chủ và danh sách phim được tách thành chunk động, chỉ render khi mở modal.
- Không thay đổi API hay business logic backend vì số đo local chưa chỉ ra nút thắt ở các API phim công khai.

## Kiểm chứng

- `npm run build`: thành công, 45 trang được tạo.
- `npx tsc --noEmit --incremental false`: thành công.
- ESLint trên sáu file frontend liên quan: thành công.

## Giới hạn và bước đo tiếp

Chưa đo Core Web Vitals, waterfall và thời gian render trên thiết bị người dùng; chưa có trace của các API admin hoặc môi trường production. Nếu các tuyến đó còn chậm, cần ghi lại tuyến cụ thể, TTFB, thời gian tải JS/ảnh, thời gian API, và query count/plan ở backend tương ứng trước khi chỉnh JPA, pool hoặc chỉ mục.
