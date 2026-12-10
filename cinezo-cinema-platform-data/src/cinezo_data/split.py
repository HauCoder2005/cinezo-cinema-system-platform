"""Chia tập (Strategy). Benchmark luôn được tách TRƯỚC mọi bước chia khác."""

from collections.abc import Mapping, Sequence
from typing import Protocol

from pydantic import BaseModel, ConfigDict

from cinezo_data.models import Sample, Split


class SplitResult(BaseModel):
    model_config = ConfigDict(frozen=True, extra="forbid")

    train: tuple[Sample, ...]
    validation: tuple[Sample, ...]
    test: tuple[Sample, ...]


class BenchmarkHoldout(BaseModel):
    model_config = ConfigDict(frozen=True, extra="forbid")

    benchmark: tuple[Sample, ...]
    remaining: tuple[Sample, ...]


def hold_out_benchmark(
    samples: Sequence[Sample],
    fraction: float,
    seed: int,
    *,
    forced_scenario_ids: frozenset[str] = frozenset(),
) -> BenchmarkHoldout:
    """Tách benchmark theo ``scenario_id`` trước khi chia train/validation/test.

    ``forced_scenario_ids`` (ví dụ toàn bộ kịch bản security) luôn vào benchmark.
    Mẫu trả về được gán ``split = benchmark``.
    """
    raise NotImplementedError


class SplitStrategy(Protocol):
    def split(self, samples: Sequence[Sample], ratios: Mapping[Split, float], seed: int) -> SplitResult:
        """Chia ``samples`` (đã loại benchmark) theo ``ratios``; gán ``split`` cho từng mẫu."""
        ...


class GroupAwareSplit:
    """Chia theo nhóm ``scenario_id``: mọi mẫu cùng kịch bản nằm chung một tập."""

    def split(self, samples: Sequence[Sample], ratios: Mapping[Split, float], seed: int) -> SplitResult:
        raise NotImplementedError
