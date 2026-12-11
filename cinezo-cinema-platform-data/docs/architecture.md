# Kiến trúc `cinezo-cinema-platform-data` — LLM Dataset

Trạng thái: **khung** (chỉ có Protocol, Pydantic model và chữ ký hàm; thân hàm `raise NotImplementedError`).

Module này **sản xuất** dataset function calling cho hai Agent dùng chung Qwen:
Cinezo Assistant (khách hàng, read-only) và Business Copilot (quản lý, theo branch scope).
Module `cinezo-cinema-platform-ai` chỉ **tiêu thụ** release. Ranh giới xem
[ADR 0001](adr/0001-module-boundaries.md); lý do chọn từng pattern xem
[ADR 0002](adr/0002-design-patterns.md).

Tham chiếu Draw.io `Architecture-Cinezo-Plaform.drawio`: trang 8 (Data Source), 10 (Dataset Engineering),
14 (Tool Catalogue), 15 (LLM Dataset Engineering), 16 (Evaluation).

## 1. Cây thư mục

```text
cinezo-cinema-platform-data/
├── demo/postgresql/            # seed demo hiện có, không thuộc pipeline này
├── contracts/
│   ├── sample.schema.json      # hợp đồng một mẫu (x-schema-version 1.0.0)
│   └── tools.yaml              # tool catalogue của 2 agent (hiện có search_movies)
├── scenarios/
│   ├── customer/example.yaml   # 1 kịch bản ví dụ
│   ├── business/
│   └── security/
├── datasets/                   # DVC quản lý, không vào git
│   ├── raw/  processed/  releases/
├── src/cinezo_data/
│   ├── config.py   models.py   sources.py   adapters.py
│   ├── quality.py  analysis.py split.py     release.py   viz.py
│   ├── xlam_types.py           # chuyển kiểu Python-like → JSON Schema (ADR 0004)
│   ├── categorize.py           # FunctionCategorizer: api_like / compute_like (ADR 0007)
│   ├── processing.py  cli.py   # pipeline xLAM raw → processed (+ xlam_summary.json)
│   ├── eda_pages.py  eda_report.py  # tính toán cho notebook, sinh reports/eda_summary.md
├── notebooks/                  # 01_overview, 02_quality_outliers, 03_findings
├── reports/                    # eda_summary.md, phase2_summary.md, review_phase2_3.md, figures/
├── tests/
├── docs/                       # tài liệu này + ADR
├── pyproject.toml  Makefile  .env.example  .gitignore
```

## 2. Các lớp

```mermaid
flowchart TD
    CFG[config.Settings]

    subgraph Contracts
        SCHEMA[sample.schema.json]
        TOOLS[tools.yaml]
        SCN[scenarios/*.yaml]
    end

    subgraph Ingest
        SRC[sources: DatasetSource]
        ADP[adapters: SampleAdapter]
    end

    subgraph Domain
        MOD[models: Sample, ToolSpec, ToolCall]
    end

    subgraph Process
        QUA[quality: QualityRule]
        ANA[analysis: features + OutlierDetector]
        SPL[split: hold_out_benchmark + SplitStrategy]
    end

    subgraph Output
        REL[release: jsonl + manifest]
        VIZ[viz: Figure]
    end

    CFG --> SRC
    CFG --> SPL
    CFG --> ANA
    SRC --> ADP
    SCN --> ADP
    TOOLS --> ADP
    ADP --> MOD
    MOD --> QUA
    MOD --> ANA
    QUA --> SPL
    ANA --> SPL
    SPL --> REL
    SCHEMA --> REL
    ANA --> VIZ
    QUA --> VIZ
```

Phụ thuộc chỉ đi một chiều: Ingest → Domain → Process → Output. `models.py` không import module nào khác
trong package. `viz.py` chỉ nhận dữ liệu đã tính, không tự tính feature.

## 3. Class diagram

```mermaid
classDiagram
    class DatasetSource {
        <<Protocol>>
        +name str
        +revision str
        +records() Iterator~RawRecord~
    }
    class HuggingFaceSource
    class LocalSource
    class CachedSource {
        -inner DatasetSource
        -cache_dir Path
        +cache_path() Path
    }
    DatasetSource <|.. HuggingFaceSource
    DatasetSource <|.. LocalSource
    DatasetSource <|.. CachedSource
    CachedSource o-- DatasetSource : inner

    class SampleAdapter {
        <<Protocol>>
        +adapt(record) Iterator~Sample~
    }
    class XlamAdapter
    class ScenarioAdapter
    SampleAdapter <|.. XlamAdapter
    SampleAdapter <|.. ScenarioAdapter

    class Sample {
        <<frozen>>
        +sample_id
        +scenario_id
        +agent
        +data_origin
        +split
        +messages
        +tools
        +expected_calls
    }
    class ToolSpec {
        <<frozen>>
        +parameter_list() tuple~ToolParameter~
    }
    class ToolCall {
        <<frozen>>
    }
    class ToolParameter {
        <<frozen>>
    }
    Sample *-- ToolSpec
    Sample *-- ToolCall
    ToolSpec ..> ToolParameter

    class QualityRule {
        <<Protocol>>
        +check(sample) RuleResult
    }
    class OutlierDetector {
        <<Protocol>>
        +detect(values) list~bool~
    }
    class SplitStrategy {
        <<Protocol>>
        +split(samples, ratios, seed) SplitResult
    }
    QualityRule <|.. ExpectedToolsAvailable
    QualityRule <|.. RequiredArgumentsPresent
    QualityRule <|.. LastMessageIsUser
    OutlierDetector <|.. IQRDetector
    OutlierDetector <|.. MADDetector
    OutlierDetector <|.. TokenBudgetDetector
    SplitStrategy <|.. GroupAwareSplit
```

## 4. Luồng dữ liệu raw → processed → releases → ai

```mermaid
flowchart LR
    HF[HF Hub xlam-function-calling-60k] --> CACHE[CachedSource]
    CACHE --> RAW[(datasets/raw)]
    YAML[scenarios/*.yaml] --> SCA[ScenarioAdapter]
    RAW --> XA[XlamAdapter]
    XA --> PROC[(datasets/processed)]
    SCA --> PROC
    PROC --> QC[run_rules + outlier]
    QC --> BH[hold_out_benchmark]
    BH -->|benchmark| REL[(datasets/releases/vX)]
    BH -->|remaining| GS[GroupAwareSplit]
    GS -->|train validation test| REL
    REL --> MAN[manifest.json sha256]
    MAN --> AI[cinezo-cinema-platform-ai]
```

1. `CachedSource` bọc `HuggingFaceSource` để chỉ tải một lần cho mỗi `revision`.
2. Mỗi adapter đưa bản ghi về `Sample` (chưa có `split`) và ghi vào `processed/`.
3. Quality rule và outlier detector đánh dấu mẫu cần loại; kết quả là dữ liệu cho notebook `02`.
4. `hold_out_benchmark` chạy **trước** `GroupAwareSplit`. Kịch bản security luôn vào benchmark.
5. `GroupAwareSplit` chia theo `scenario_id`, nên mọi biến thể của một kịch bản nằm chung một tập.
6. `build_release` ghi JSONL theo agent/split cùng `manifest.json` (version, nguồn, số mẫu, sha256,
   schema version, tools version). Release đã ghi là bất biến.

## 5. Chống rò rỉ

| Điều kiện | Nơi đảm bảo | Test |
|---|---|---|
| Benchmark tách trước mọi bước chia | `split.hold_out_benchmark` | `tests/test_leakage.py` (skip) |
| Không `scenario_id` nào ở hai tập | `split.GroupAwareSplit` | `tests/test_leakage.py` (skip) |
| ai không dùng benchmark để training | `cinezo_ai.data.ensure_not_benchmark` | `cinezo-cinema-platform-ai/tests/test_leakage.py` (skip) |

## 6. Lệnh

| Lệnh | Trạng thái |
|---|---|
| `make setup` | `uv sync --all-groups` |
| `make lint` | ruff check + ruff format --check + mypy strict cho `src/` |
| `make test` | pytest |
| `HF_HUB_OFFLINE=1 make eda` | xử lý xLAM từ Parquet cục bộ, chạy notebook và tạo báo cáo |
| `HF_HUB_OFFLINE=1 make build-release` | sinh RC2 từ catalogue và các nguồn YAML rồi tạo báo cáo duyệt |

### Release kịch bản tiếng Việt

`scenarios.py` kiểm hợp đồng và toàn bộ lời gọi sau khi điền slot. `ScenarioAdapter` sinh biến thể tiếng Việt, rồi pipeline kiểm token Qwen trước khi tách benchmark. `GroupAwareSplit` chia phần còn lại theo `scenario_id`. Bộ ghi release kiểm JSON Schema và SHA-256. Một lượt dựng lại cùng đầu vào xác nhận nội dung trùng khớp với release đã có. [ADR 0008](adr/0008-scenario-benchmark.md) · [Báo cáo duyệt RC1](../reports/scenario_review.md)

### Paraphrase và bộ viết tay

`uv run python -m cinezo_data.cli paraphrase --scenario all --dry-run` đọc phân tập của release đã dựng.
Lệnh `make paraphrase` dành cho lượt do người dùng chủ động chạy. Lệnh nạp OpenAI SDK trong môi trường
riêng và lấy khóa từ biến môi trường hoặc tệp cấu hình cục bộ. Cache đã duyệt được giữ nguyên.
Khi có cache mới, đặt `CINEZO_DATA_RELEASE_VERSION` cho bản ứng viên kế tiếp để giữ nguyên RC2.

`uv run python -m cinezo_data.cli handwritten new --agent customer` in mẫu và dữ liệu tra cứu.
`handwritten import --csv scenarios/handwritten/TEMPLATE.csv` kiểm hợp đồng rồi xuất YAML để duyệt.

### Tái lập EDA trên WSL

Trên máy thứ hai (WSL Ubuntu), pipeline xLAM chạy offline với cùng Parquet 60.000 dòng và tokenizer đầy đủ `Qwen/Qwen3.5-4B`. Lượt đối chiếu tái lập baseline của máy chính với 56.187 mẫu hợp lệ, 558 lỗi `required_arguments_present`, 233 mẫu `out_of_scope` và 1.404 cờ nhạy cảm trước allowlist. Khi áp dụng allowlist, số cờ giảm còn 1.320. Xem [báo cáo EDA](../reports/eda_summary.md).
