# Tích hợp CSRF và dọn type frontend

| Thuộc tính | Giá trị |
|---|---|
| Agent | Codex, theo yêu cầu trực tiếp của người dùng |
| Ngày | 2026-12-05 |
| Phạm vi | API client, AuthContext, SectionWindow, MovieDetail và DTO lịch chiếu phim |

## Thay đổi

- API client lấy token từ `GET /api/auth/csrf` trước request ghi và gửi `X-XSRF-TOKEN`; nhiều request đồng thời dùng chung promise. Refresh token trực tiếp cũng dùng cùng token.
- Tách interface của API, AuthContext, SectionWindow và MovieDetail ra file `.ts` riêng. Giữ re-export ở chỗ có consumer cũ.
- Sửa DTO lịch chiếu dùng `showtimes` theo response backend, thêm `roomName` tùy chọn theo cách trang phim hiển thị. Trước sửa TypeScript có ba lỗi tại `MovieDetail.tsx`.

## Kiểm chứng

`tsc --noEmit --incremental false` và ESLint trên các file liên quan: exit 0.

## Giới hạn

Chưa kiểm thử E2E trình duyệt trên domain production. Các interface riêng của những tính năng frontend ngoài phạm vi này chưa được di chuyển hàng loạt; cần tách khi chỉnh chính các tính năng đó để tránh thay đổi cơ học rộng và khó review.
