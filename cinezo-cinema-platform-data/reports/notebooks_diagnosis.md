# Chẩn đoán notebook xLAM trước giai đoạn 4.4

Kiểm tra file trên cây làm việc của repo cha `dev/codeser` tại `83e7bc0`, với `HF_HUB_OFFLINE=1`. Working tree repo cha ban đầu sạch (`git status --short` không in dòng nào). Module Data có **repository Git lồng riêng**: lệnh `git` chạy từ thư mục Data dùng nhánh `develop` tại `3fb43d1`, không phải `dev/codeser`. Kiểm tra thêm từ repo cha cho kết quả `git check-attr filter -- cinezo-cinema-platform-data/notebooks/01_overview.ipynb` → `filter: unspecified`; `git config --get filter.nbstripout.clean` → không có giá trị.

## Bằng chứng

| Kiểm tra | Lệnh | Output rút gọn |
|---|---|---|
| Cấu trúc và output | `python3 -c 'import json,pathlib; ... json.loads(p.read_text()) ...'` trên `notebooks/*.ipynb` | `01_overview`: 2 ô, 1 code, gọi `overview()`, 0 ô có output; `02_quality_outliers`: 3 ô, 1 code, gọi `quality_outliers()`, 0 output; `03_findings`: 3 ô, 1 code, gọi `findings()`, 0 output. Cả ba có kernelspec `python3` / `Python 3`. |
| Bộ lọc Git | `rg -n 'nbstripout|ipynb' ../.gitattributes ../.pre-commit-config.yaml`; `git config --get filter.nbstripout.clean`; `git check-attr filter -- notebooks/01_overview.ipynb` | Hai file cấu hình không tồn tại; Git config không có giá trị (exit 1); `filter: unspecified`. Do đó hiện **không có bằng chứng nbstripout đang xóa output khi commit**. |
| Đích papermill | `rg -n 'eda|papermill|executed' Makefile`; `ls -la /tmp/cinezo-\*-executed.ipynb` | `make eda` ghi ba file `/tmp/cinezo-01-overview-executed.ipynb`, `/tmp/cinezo-02-quality-executed.ipynb`, `/tmp/cinezo-03-findings-executed.ipynb`; hiện không file nào tồn tại. |
| Giá trị trả về | `rg -n '^def |savefig|return ' src/cinezo_data/eda_pages.py src/cinezo_data/viz.py` và đọc thân ba hàm | `overview()`, `quality_outliers()`, `findings()` đều trả `dict`, gồm dữ liệu thống kê và các **đường dẫn chuỗi** trong khóa `figures`. `_save()` gọi `figure.savefig(..., dpi=150)` vào `reports/figures/`, rồi trả đường dẫn. Ô code cuối là `result`, nên Jupyter hiển thị biểu diễn văn bản của dict dài; không có lệnh `display(Figure)` để hiện hình inline. |
| Kernel | `uv run --offline jupyter kernelspec list` và `.venv/bin/jupyter kernelspec list` | Lệnh đầu bị lỗi cache uv tại `/home/codeser_dev/.cache/uv` chỉ đọc; lệnh thứ hai bị lỗi cấu hình Jupyter tại `/home/codeser_dev/.jupyter` chỉ đọc. Chạy lại với `JUPYTER_CONFIG_DIR=/tmp/cinezo-jupyter-config JUPYTER_DATA_DIR=/tmp/cinezo-jupyter-data .venv/bin/jupyter kernelspec list` cho thấy `cinezo-data` và `python3` đều được cài trong `.venv`. |
| Dataset agent | `rg --files notebooks` | Chỉ có ba notebook xLAM 01–03; chưa có notebook dataset agent (RC). |

## Kết luận

1. **Nguyên nhân chính:** notebook nguồn chỉ có một ô code trả dict và không có output lưu sẵn. Mở file nguồn thấy ít nội dung phân tích, không thấy bảng hay biểu đồ inline.
2. **Nguyên nhân tiếp theo:** bản papermill đã chạy đặt trong `/tmp` và hiện không còn, nên không có bản kết quả bền vững để mở lại.
3. **Nguyên nhân phụ:** metadata chọn `python3` dù `cinezo-data` đã cài; VS Code không được chỉ dẫn tự chọn môi trường đúng. Bộ `nbstripout` chưa được cấu hình, khác giả định ban đầu; cần cấu hình rõ cho notebook nguồn và loại trừ bản kết quả.
4. **Khoảng trống nội dung:** không có notebook cho dataset agent.
