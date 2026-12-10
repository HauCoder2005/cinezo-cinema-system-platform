# Cinezo Frontend

Frontend Next.js của Cinezo. Chạy backend trước khi dùng các màn hình gọi API.

## Phát triển local

1. Sao chép `.env.example` thành `.env` nếu chưa có.
2. Đặt `NEXT_PUBLIC_API_BASE_URL` thành `http://localhost:<BACKEND_HOST_PORT>/api` và `NEXT_PUBLIC_IMAGE_URL` thành `http://localhost:<BACKEND_HOST_PORT>`. Cổng này phải khớp `BACKEND_HOST_PORT` trong `cinezo-cinema-platform-devops/.env`; mặc định Docker Compose dùng `8080`.
3. Chạy `npm install` và `npm run dev`, rồi mở `http://localhost:3000`.

Next.js nạp các biến `NEXT_PUBLIC_*` lúc khởi động hoặc build. Sau khi đổi cổng backend, cần khởi động lại frontend; bản build production cần build lại.

## Kiểm tra

```bash
npx tsc --noEmit
npm run lint
```

API client dùng `src/config/app.config.ts`; URL ảnh dùng `src/utils/media.ts`. Kiểu dữ liệu API nằm trong `src/types/data`, còn props của component đặt trong file `*.types.ts` cạnh component hoặc nhóm component liên quan.
