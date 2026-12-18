# Cinezo AI

Module huấn luyện một LoRA Qwen3.5-4B dùng chung cho Customer Assistant và Business Copilot. Dữ liệu RC7 dạy model dự đoán lượt đầu tiên gồm lời gọi tool, câu hỏi làm rõ hoặc lời từ chối. Hai model được chấm trên cùng tập test, system prompt và tool schema. Khi hiển thị cho người dùng, `reply_renderer.py` chuyển nhãn JSON clarify/refuse thành câu tiếng Việt.

| Đường dẫn | Nội dung |
|---|---|
| `configs/2026-12-13-qwen35-4b-first-turn-lora.yaml` | Đường dẫn dữ liệu, output adapter và siêu tham số |
| `configs/reply_templates.yaml` | Câu tiếng Việt theo tổ hợp slot và lý do từ chối |
| `src/cinezo_ai/train_sft.py` | Kiểm tra dữ liệu, mask loss và huấn luyện LoRA |
| `src/cinezo_ai/eval_first_turn.py` | Chấm điểm base và LoRA trên test |
| `notebooks/2026-12-12-train-kaggle.ipynb` | Quy trình Kaggle/Colab GPU T4 |
| `reports/` | JSON huấn luyện và Markdown đánh giá sinh khi chạy |

## Linux x86_64 với GeForce RTX 5050 8 GB

Từ gốc repo, dùng Python 3.12 qua `uv`. Đặt thư mục `2026-12-13-rc7-first-turn` gồm manifest và tám JSONL dưới `cinezo-cinema-platform-data/datasets/training/`, hoặc truyền `--dataset-dir` cho cả bốn lệnh. Cấu hình dùng QLoRA NF4 và micro batch 1 cho RTX 5050. Lock chọn PyTorch `2.10.0+cu128` và bitsandbytes `0.51.0`. Wheel Linux x86_64 CUDA 12.8 hỗ trợ Blackwell `sm_120`. CUDA 13.2 hiển thị bởi `nvidia-smi` là mức driver hỗ trợ. PyTorch trong môi trường này dùng runtime CUDA 12.8. [PyTorch cu128](https://pytorch.org/get-started/previous-versions/), [hỗ trợ RTX 5050](https://discuss.pytorch.org/t/rtx-5050-sm-120-support-timeline-when-in-stable-pytorch/224288), [ma trận bitsandbytes](https://huggingface.co/docs/bitsandbytes/installation).

```bash
cd cinezo-cinema-platform-ai
nvidia-smi
export HF_HOME="$HOME/.cache/huggingface"
uv sync --locked --group train
uv run --locked --group train python -c 'import torch; print(torch.cuda.get_device_name(), torch.version.cuda, torch.cuda.get_arch_list()); assert "sm_120" in torch.cuda.get_arch_list()'

uv run --locked --group train python -m cinezo_ai.train_sft --dry-run
uv run --locked --group train python -m cinezo_ai.train_sft --precision qlora --smoke
uv run --locked --group train python -m cinezo_ai.train_sft --precision qlora
uv run --locked --group train python -m cinezo_ai.eval_first_turn --precision qlora --models both --agents all --save-predictions ~/Documents/cinezo-log/2026-12-13-predictions.jsonl
```

Smoke dùng 32 mẫu train và 8 mẫu validation dài nhất, lấy đều từ hai agent. Nó chạy 10 bước optimizer, tích lũy 4 micro batch, và ghi VRAM đỉnh vào `reports/2026-12-13-train-run-smoke.json`. Adapter smoke mặc định có hậu tố `-smoke`. Dùng `--max-steps N` để giới hạn một lượt train trên tập đầy đủ. Với lượt chuẩn, adapter lưu tại `~/cinezo-models/2026-12-13-qwen35-4b-first-turn-lora/` và báo cáo sinh tại `reports/2026-12-13-train-run.json` và `reports/2026-12-13-first-turn-eval.md`. Nếu đổi `--output-dir` khi train, truyền cùng đường dẫn qua `--adapter` khi eval.

### Fast path tùy chọn

Nếu Transformers báo thiếu fast path cho Gated DeltaNet, Qwen dùng kernel PyTorch dự phòng. Muốn bật fast path, cài thêm `flash-linear-attention` và `causal-conv1d` sau khi đồng bộ nhóm `train`. Bản `causal-conv1d` cần khớp PyTorch 2.10, Python 3.12 và ABI CUDA. Khi build từ source, dùng toolkit CUDA 12.8 có `nvcc` và C++ compiler. Sau khi cài, chạy lại smoke để đo VRAM. [Flash Linear Attention](https://github.com/fla-org/flash-linear-attention#installation), [causal-conv1d](https://github.com/Dao-AILab/causal-conv1d).

```bash
uv pip install flash-linear-attention ninja setuptools wheel packaging
CUDA_HOME=/usr/local/cuda-12.8 uv pip install --no-build-isolation causal-conv1d
```

Để chạy dry-run và test trên CPU, chỉ cài nhóm tokenizer.

```bash
export HF_HOME="$HOME/.cache/huggingface"
uv sync --locked --group tokenizer
uv run --locked --group tokenizer python -m cinezo_ai.train_sft --dry-run
HF_HUB_OFFLINE=1 make lint test
```

Để chạy thêm test so khớp loss và gradient LoRA trên CPU, cài wheel CPU vào môi trường kiểm thử.

```bash
uv pip install --index-url https://download.pytorch.org/whl/cpu 'torch==2.10.0+cpu'
uv pip install 'peft==0.22.0' 'accelerate==1.16.0'
HF_HUB_OFFLINE=1 UV_NO_SYNC=1 make lint test
```

## Kaggle hoặc Google Colab với T4

Mở [notebook huấn luyện](notebooks/2026-12-12-train-kaggle.ipynb), chọn GPU T4 và bật Internet để cài thư viện và tải checkpoint. Đính kèm ZIP chứa thư mục dữ liệu lượt đầu. Trên Kaggle, đặt `DATASET_INPUT` tới ZIP hoặc thư mục đã giải nén dưới `/kaggle/input`. Trên Colab, chạy ô chọn dữ liệu để tải lên ZIP. Notebook xác minh SHA-256 cả tám file, chạy dry-run, train QLoRA và chạy đánh giá base/LoRA. Ô cuối tạo ZIP chứa adapter và hai báo cáo.

Sau khi chỉnh notebook, dùng `uv run nbstripout notebooks/2026-12-12-train-kaggle.ipynb` trước khi commit.

## Xem report dạng biểu đồ

Dashboard chính là app React trong `dashboard/` (hướng dẫn chi tiết ở `dashboard/README.md`). Trang `#/overview` tổng hợp các RC; trang `#/rc/YYYY-MM-DD` hiển thị báo cáo chi tiết với lựa chọn test hoặc benchmark:

```bash
cd dashboard && npm install && npm run build && cd ..   # build một lần, build lại khi đổi code
uv run python -m cinezo_ai.report_html --watch 60        # mở http://127.0.0.1:8765/app/
```

Lệnh Python đọc `reports/` và log train (`~/Documents/cinezo-log/<ngày>-train.log`, đổi bằng `--log-dir`),
ghi `reports/html/dashboard.json` cho app React và một trang HTML tự chứa `reports/html/index.html` làm bản
dự phòng (mở bằng `--classic`, gửi người khác không cần Node). `--watch 60` dựng lại mỗi 60 giây; `--open` mở
trang một lần. Trang mở qua localhost thay vì `file://` vì Firefox cài bằng Snap/Flatpak không đọc được
`/data`. `reports/` nằm trong `.gitignore`, trang và bản build không vào Git.

## Serving RC9: Modal và GPU local

Snapshot không chứa mẫu train: `configs/serving/2026-12-18-rc9-serving-contract.json`.
Xem [hướng dẫn triển khai và chuyển môi trường](docs/2026-12-18-modal-deploy.md) và [bản kê phát hành](docs/2026-12-18-release-rc9.md).
Modal và Docker/GPU mới được chuẩn bị, chưa xác minh triển khai thật. `/health` và `/warmup` yêu cầu internal token.
