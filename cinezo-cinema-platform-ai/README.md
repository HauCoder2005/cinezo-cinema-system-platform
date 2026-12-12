# Cinezo AI

Module huấn luyện một LoRA Qwen3.5-4B dùng chung cho Customer Assistant và Business Copilot. Dữ liệu RC6 dạy model dự đoán lượt đầu tiên gồm lời gọi tool, câu hỏi làm rõ hoặc lời từ chối. Hai model được chấm trên cùng tập test, system prompt và tool schema. Khi hiển thị cho người dùng, `reply_renderer.py` chuyển nhãn JSON clarify/refuse thành câu tiếng Việt.

| Đường dẫn | Nội dung |
|---|---|
| `configs/2026-12-12-qwen35-4b-first-turn-lora.yaml` | Đường dẫn dữ liệu, output adapter và siêu tham số |
| `configs/reply_templates.yaml` | Câu tiếng Việt theo intent, slot và lý do từ chối |
| `src/cinezo_ai/train_sft.py` | Kiểm tra dữ liệu, mask loss và huấn luyện LoRA |
| `src/cinezo_ai/eval_first_turn.py` | Chấm điểm base và LoRA trên test |
| `notebooks/2026-12-12-train-kaggle.ipynb` | Quy trình Kaggle/Colab GPU T4 |
| `reports/` | JSON huấn luyện và Markdown đánh giá sinh khi chạy |

## Linux x86_64 có GPU NVIDIA

Từ thư mục gốc của repo, dùng Python 3.12 qua `uv`. Đặt thư mục `2026-12-12-rc6-first-turn` gồm manifest và tám JSONL dưới `cinezo-cinema-platform-data/datasets/training/` hoặc truyền đường dẫn bằng `--dataset-dir` cho cả ba lệnh. PyTorch trong lock dùng wheel CUDA 12.6. Hai shard trọng số Qwen3.5-4B có tổng dung lượng khoảng 9,32 GB. Script nạp các lớp văn bản bằng `Qwen3_5ForCausalLM` từ checkpoint đa phương thức. [Cấu hình Qwen3.5-4B](https://huggingface.co/Qwen/Qwen3.5-4B/blob/main/config.json), [lớp model Transformers](https://huggingface.co/docs/transformers/model_doc/qwen3_5#transformers.Qwen3_5ForCausalLM), [chỉ mục trọng số](https://huggingface.co/Qwen/Qwen3.5-4B/blob/main/model.safetensors.index.json).

```bash
cd cinezo-cinema-platform-ai
nvidia-smi
export HF_HOME="$HOME/.cache/huggingface"
uv sync --locked --group train
uv run --locked --group train python -c 'import torch; assert torch.cuda.is_available(); print(torch.cuda.get_device_name(), torch.version.cuda)'

uv run --locked --group train python -m cinezo_ai.train_sft --dry-run
uv run --locked --group train python -m cinezo_ai.train_sft
uv run --locked --group train python -m cinezo_ai.eval_first_turn
```

Chế độ `auto` dùng QLoRA NF4 dưới 16 GiB VRAM và LoRA bf16 từ 16 GiB khi GPU hỗ trợ bf16. Dùng `--precision qlora` cho cả lệnh train và eval khi cần 4-bit trên GPU 16 GiB thiếu hỗ trợ bf16, ví dụ T4. Nếu dùng `--output-dir` khi train, truyền cùng đường dẫn bằng `--adapter` khi eval. Mặc định adapter lưu tại `~/cinezo-models/2026-12-12-qwen35-4b-first-turn-lora/`. Báo cáo sinh tại `reports/2026-12-12-train-run.json` và `reports/2026-12-12-first-turn-eval.md`.

Để chạy dry-run và test trên CPU, chỉ cài nhóm tokenizer.

```bash
export HF_HOME="$HOME/.cache/huggingface"
uv sync --locked --group tokenizer
uv run --locked --group tokenizer python -m cinezo_ai.train_sft --dry-run
HF_HUB_OFFLINE=1 make lint test
```

## Kaggle hoặc Google Colab với T4

Mở [notebook huấn luyện](notebooks/2026-12-12-train-kaggle.ipynb), chọn GPU T4 và bật Internet để cài thư viện và tải checkpoint. Đính kèm ZIP chứa thư mục dữ liệu lượt đầu. Trên Kaggle, đặt `DATASET_INPUT` tới ZIP hoặc thư mục đã giải nén dưới `/kaggle/input`. Trên Colab, chạy ô chọn dữ liệu để tải lên ZIP. Notebook xác minh SHA-256 cả tám file, chạy dry-run, train QLoRA và chạy đánh giá base/LoRA. Ô cuối tạo ZIP chứa adapter và hai báo cáo.

Sau khi chỉnh notebook, dùng `uv run nbstripout notebooks/2026-12-12-train-kaggle.ipynb` trước khi commit.
