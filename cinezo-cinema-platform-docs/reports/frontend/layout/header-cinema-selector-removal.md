# Gỡ nút chọn cụm rạp khỏi header

**Cập nhật:** 2026-12-05 · **Agent:** Codex · **Nhánh:** `main` · **Trạng thái:** `READY_FOR_REVIEW`

Theo yêu cầu từ ảnh giao diện, đã bỏ nút “Cụm rạp Cinezo” khỏi header khách hàng. `Header.tsx` không còn render `CinemaQuickSelector`; component này không có caller khác nên đã xóa. Link “RẠP CHIẾU” trong điều hướng chính vẫn dẫn đến `/cinemas`.

Không thay đổi API, dữ liệu rạp hay logic backend. Kiểm tra `rg` không còn tham chiếu `CinemaQuickSelector` và chuỗi “Cụm rạp Cinezo” trong frontend source. ESLint trên `Header.tsx` PASS; TypeScript `tsc --noEmit` PASS. Chưa kiểm tra trực quan bằng trình duyệt.
