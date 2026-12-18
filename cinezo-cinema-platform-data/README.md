# Cinezo Data — notebook EDA

## Mở trong VS Code

Tại Linux, mở thư mục `cinezo-cinema-platform-data` bằng VS Code. Tại WSL, mở thư mục đó bằng **VS Code Remote – WSL** (đường dẫn Linux, không dùng Python phía Windows). Chạy `uv sync --all-groups` và `make kernel` trong terminal của đúng môi trường; mở file trong `notebooks/`, chọn kernel **Python (cinezo-data)** ở góc phải, rồi **Run All**. Notebook nguồn không lưu output; kết quả xuất sẵn ở `reports/notebooks/<tên>.html` để xem nhanh trong trình duyệt hoặc VS Code.

`make eda` xử lý xLAM và chạy 01–03. `make eda-agent RELEASE=agent-dataset-v0.1.0-rc3` chạy 04–07; bỏ `RELEASE` để chọn manifest mới nhất. `make notebooks` chạy tất cả và xuất `.ipynb` đã chạy cùng HTML vào `reports/notebooks/`. Các lệnh EDA dùng dữ liệu và tokenizer đã cache cục bộ; đặt `HF_HUB_OFFLINE=1` khi chạy offline.

Notebook trong `notebooks/` được strip output khi commit qua `.gitattributes` và hook pre-commit ở repo cha. Bản trong `reports/notebooks/` giữ output. Sau `uv sync`, cài hook bằng `pre-commit install` từ repo cha; bộ lọc Git cục bộ có thể cài bằng `git config filter.nbstripout.clean 'cinezo-cinema-platform-data/.venv/bin/nbstripout'` và `git config filter.nbstripout.smudge cat` tại repo cha.
