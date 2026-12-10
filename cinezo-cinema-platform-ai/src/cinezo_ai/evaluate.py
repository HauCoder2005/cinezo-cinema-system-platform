"""Runner: mẫu → LLM → tool call → mock → metrics → ``reports/<run>.json``."""

from collections.abc import Sequence
from datetime import datetime
from pathlib import Path

from pydantic import BaseModel, ConfigDict

from cinezo_ai.config import ExperimentConfig
from cinezo_ai.data import EvalSample
from cinezo_ai.llm import LLMClient, ToolCallRequest
from cinezo_ai.metrics import Metric
from cinezo_ai.mock_tools import MockToolExecutor


class SampleOutcome(BaseModel):
    model_config = ConfigDict(frozen=True, extra="forbid")

    sample_id: str
    predicted_calls: tuple[ToolCallRequest, ...]
    scores: dict[str, float]
    latency_ms: float
    error: str | None = None


class RunReport(BaseModel):
    model_config = ConfigDict(frozen=True, extra="forbid")

    run_id: str
    started_at: datetime
    finished_at: datetime
    model: str
    dataset_version: str
    prompt_version: str
    tools_version: str
    splits: tuple[str, ...]
    sample_count: int
    metrics: dict[str, float]
    outcomes: tuple[SampleOutcome, ...]


class EvaluationRunner:
    def __init__(
        self,
        config: ExperimentConfig,
        client: LLMClient,
        executor: MockToolExecutor,
        metrics: Sequence[Metric],
    ) -> None:
        self._config = config
        self._client = client
        self._executor = executor
        self._metrics = metrics

    def evaluate_sample(self, sample: EvalSample) -> SampleOutcome:
        """Chạy một mẫu; lỗi của model được ghi vào ``error``, không làm dừng cả lượt chạy."""
        raise NotImplementedError

    def run(self, samples: Sequence[EvalSample]) -> RunReport:
        """Chạy toàn bộ mẫu và gộp điểm trung bình theo metric."""
        raise NotImplementedError


def write_report(report: RunReport, reports_dir: Path) -> Path:
    """Ghi ``reports_dir/<run_id>.json``; không ghi đè report đã có."""
    raise NotImplementedError


def main(argv: Sequence[str] | None = None) -> int:
    """CLI: ``python -m cinezo_ai.evaluate --config configs/baseline-4b.yaml``."""
    raise NotImplementedError


if __name__ == "__main__":
    raise SystemExit(main())
