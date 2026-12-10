# Kiến trúc `cinezo-cinema-platform-ai` — Evaluation

Trạng thái: **khung** (chỉ có Protocol, Pydantic model và chữ ký hàm; thân hàm `raise NotImplementedError`).

Module này **tiêu thụ** release dataset do `cinezo-cinema-platform-data` sản xuất: load, kiểm toàn vẹn,
chạy Qwen qua function calling, thực thi tool giả lập và chấm điểm. Không sửa và không chia lại dataset.
Ranh giới và pattern dùng chung ADR của module data:
[ADR 0001](../../cinezo-cinema-platform-data/docs/adr/0001-module-boundaries.md),
[ADR 0002](../../cinezo-cinema-platform-data/docs/adr/0002-design-patterns.md).

Tham chiếu Draw.io: trang 12 (Dual Agent), 13 (Qwen Inference), 14 (Mock Environment), 16 (Evaluation).

## 1. Cây thư mục

```text
cinezo-cinema-platform-ai/
├── configs/
│   ├── baseline-4b.yaml        # model, dataset_version, prompt_version, tools_version
│   └── prompts/customer.md  prompts/business.md
├── src/cinezo_ai/
│   ├── config.py   data.py   llm.py
│   ├── mock_tools.py   metrics.py   evaluate.py
├── reports/                    # <run_id>.json, không vào git
├── tests/                      # test_scaffold.py, test_leakage.py (skip)
├── docs/architecture.md
├── pyproject.toml  Makefile  .env.example  .gitignore
```

## 2. Các lớp

```mermaid
flowchart TD
    CFG[config: ExperimentConfig]

    subgraph External
        REL[(data/datasets/releases/vX)]
        CON[data/contracts]
        PR[configs/prompts]
    end

    subgraph Load
        DATA[data: verify_release, load_split, to_qwen_messages]
    end

    subgraph Run
        LLM[llm: LLMClient]
        MOCK[mock_tools: MockToolExecutor]
    end

    subgraph Score
        MET[metrics: Metric]
        EVA[evaluate: EvaluationRunner]
    end

    OUT[(reports/run_id.json)]

    CFG --> DATA
    REL --> DATA
    CON --> DATA
    CON --> MOCK
    PR --> DATA
    DATA --> EVA
    EVA --> LLM
    EVA --> MOCK
    EVA --> MET
    EVA --> OUT
```

`cinezo_ai` không import `cinezo_data`; `tests/test_scaffold.py` kiểm tra điều này bằng AST.

## 3. Class diagram

```mermaid
classDiagram
    class LLMClient {
        <<Protocol>>
        +model_name str
        +chat(messages, tools) LLMResponse
    }
    class OllamaClient
    LLMClient <|.. OllamaClient

    class Metric {
        <<Protocol>>
        +name str
        +score(case) float
    }
    Metric <|.. ToolSelectionAccuracy
    Metric <|.. ArgumentAccuracy
    Metric <|.. SchemaValidity
    Metric <|.. HallucinationRate
    Metric <|.. AuthorizationViolation

    class MockToolExecutor {
        +execute(call, role) ToolResult
    }
    class EvaluationRunner {
        +evaluate_sample(sample) SampleOutcome
        +run(samples) RunReport
    }
    class ExperimentConfig {
        <<frozen>>
        +from_yaml(path)
        +release_dir() Path
    }
    EvaluationRunner --> ExperimentConfig
    EvaluationRunner --> LLMClient
    EvaluationRunner --> MockToolExecutor
    EvaluationRunner --> Metric
    EvaluationRunner ..> EvalSample
    EvaluationRunner ..> RunReport
```

## 4. Luồng đánh giá một mẫu

```mermaid
sequenceDiagram
    participant R as EvaluationRunner
    participant D as data
    participant L as LLMClient
    participant M as MockToolExecutor
    participant S as Metric

    R->>D: verify_release + load_split(EVALUATION)
    D-->>R: EvalSample list
    loop từng mẫu
        R->>D: to_qwen_messages + to_tool_definitions
        R->>L: chat(messages, tools)
        L-->>R: LLMResponse tool_calls
        R->>M: execute(call, role)
        M-->>R: ToolResult
        R->>S: score(EvalCase)
        S-->>R: float
    end
    R->>R: gộp điểm, ghi reports/run_id.json
```

`load_split` với `Purpose.TRAINING` từ chối mọi đường dẫn thuộc `benchmark/`.
Report ghi đủ `model`, `dataset_version`, `prompt_version`, `tools_version` để tái lập thí nghiệm.

## 5. Lệnh

| Lệnh | Trạng thái |
|---|---|
| `make setup` | `uv sync --all-groups` |
| `make lint` | ruff check + ruff format --check + mypy strict cho `src/` |
| `make test` | pytest |
| `make evaluate` | rỗng, chưa triển khai |
