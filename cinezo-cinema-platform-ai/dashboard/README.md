# Dashboard RC và huấn luyện Cinezo AI

App React đọc `dashboard.json` để xem tổng quan các RC và báo cáo chi tiết quá trình fine-tune Qwen3.5-4B (LoRA) cho hai trợ lý Cinezo (`customer`, `business`).
Stack: React 19, TypeScript strict, Tailwind 4, Recharts, `lucide-react`; build bằng Vite.

## Luồng dữ liệu

```
reports/*.json, *.md  ─┐
~/Documents/cinezo-log ─┴─▶ uv run python -m cinezo_ai.report_html ─▶ reports/html/dashboard.json ─▶ app React
```

App chỉ đọc JSON và tự đọc lại mỗi 30 giây (giữ số liệu cũ khi một lần đọc thất bại). Python đọc cả `*-first-turn-eval.md` và `*-benchmark-eval.md`, giữ hai tập riêng trong mỗi RC. Mọi tính toán gốc (gom theo release, phát hiện log dừng, đọc GPU trực tiếp) nằm ở Python trong `dashboard_data()`. Kiểu dữ liệu tương ứng ở `src/types.ts`; khi đổi cấu trúc JSON, tăng `DASHBOARD_SCHEMA_VERSION` (Python) và `SCHEMA_VERSION` (TypeScript) cùng lúc.

## Chạy

Cần Node 20.19 trở lên.

```bash
cd cinezo-cinema-platform-ai/dashboard
npm install

# Cách 1: phát triển giao diện (sửa code thấy ngay)
uv run python -m cinezo_ai.report_html --watch 60   # terminal 1: cập nhật dashboard.json
npm run dev                                         # terminal 2: http://localhost:5174

# Cách 2: dùng hằng ngày
npm run build                                       # build vào reports/html/app/
uv run python -m cinezo_ai.report_html --watch 60   # mở http://127.0.0.1:8765/app/
```

Khi chưa build app, lệnh Python mở trang HTML dự phòng (`reports/html/index.html`). Muốn mở trang dự phòng dù đã build thì thêm `--classic`.

Kiểm tra trước khi commit: `npm run typecheck && npm run lint && npm run build`.

## Cấu trúc

App có giao diện sáng với thanh điều hướng RC bên trái và hai trang trong cùng bản build HTML:

- `#/overview`: chọn một tập test hoặc benchmark, xem Customer/Business mới nhất rồi so sánh từng trợ lý qua các RC trong cùng tập.
- `#/rc/YYYY-MM-DD`: báo cáo từng RC, chuyển giữa test và benchmark, xem Base/LoRA, lỗi tiêu biểu và huấn luyện. Có thể mở trực tiếp đường dẫn này để chia sẻ trong cùng máy chủ.

Trang HTML cổ điển vẫn ở `reports/html/index.html` và hiện kết quả test.

```
src/
  types.ts                 kiểu dữ liệu của dashboard.json
  App.tsx                  điều hướng hai trang, chọn RC và tập đánh giá
  lib/                     format.ts, colors.ts, errors.ts, insights.ts,
                           useDashboardData.ts, usePersistentState.ts
  components/              không phụ thuộc nghiệp vụ Cinezo, chỉ nhận props thuần
    layout/Header.tsx
    ui/                    Section, Segmented, CopyCommand, DataBar, DeltaBadge,
                           ProgressBar, Legend, Tag
    charts/                LossChart, TrendChart, ChartTooltip
  features/overview/       trang tổng hợp, scorecard test/benchmark các RC
  features/home/           trang chi tiết của một RC
    DashboardHeader.tsx    component đầu trang cũ, chưa dùng trong bố cục mới
    StatusSection.tsx      tiến độ đang train, cảnh báo treo log, lệnh eval / tóm tắt kết quả
    ProgressionSection.tsx tiến bộ LoRA qua các release (Hành vi, Tập tool, Đối số)
    ResultsSection.tsx     bảng metric Model gốc / LoRA / thay đổi / release trước / n (ít mẫu < 15)
    TrainingSection.tsx    loss theo epoch, checkpoint giữ lại, VRAM, thời gian, nhận xét
    ErrorsSection.tsx      lỗi tiêu biểu gom theo nhãn, bấm mở mới xem chi tiết
```

Quy ước:

- `components/` không biết gì về Cinezo, chỉ nhận props thuần; `features/` ghép với dữ liệu thật.
- Màu theo thực thể cố định trong `lib/colors.ts`: LoRA `#257DE0`, model gốc `#F47230`, release trước `#8E6CEF`. Mọi mã màu luôn đi kèm nhãn chữ, ký hiệu hoặc kiểu nét.
- Định dạng số qua `lib/format.ts` (dấu phẩy thập phân, "điểm" cho chênh lệch phần trăm).
- Câu nhận xét sinh tự động từ số liệu trong `lib/insights.ts`; không viết cứng trong component.
- Giao diện sáng cố định, thanh điều hướng chuyển thành hàng ngang trên màn hình hẹp; focus bàn phím rõ ràng, tôn trọng `prefers-reduced-motion`, chỉ bật chuyển động ở thanh tiến độ đang chạy.

## Thêm một biểu đồ

1. Nếu cần số liệu mới: thêm vào `dashboard_data()` trong `src/cinezo_ai/report_html.py`, cập nhật `src/types.ts` (tăng đồng thời `DASHBOARD_SCHEMA_VERSION` và `SCHEMA_VERSION` nếu đổi schema), viết test trong `tests/test_2026_12_13_report_html.py`.
2. Tạo component thuần trong `components/` rồi dùng trong `features/home/`.

## Biến môi trường

| Biến | Dùng khi | Mặc định |
|---|---|---|
| `CINEZO_DASHBOARD_JSON` | `npm run dev` đọc JSON ở chỗ khác | `../reports/html/dashboard.json` |
| `VITE_DATA_URL` | build app đọc JSON từ URL khác | `../dashboard.json` (build), `/dashboard.json` (dev) |
