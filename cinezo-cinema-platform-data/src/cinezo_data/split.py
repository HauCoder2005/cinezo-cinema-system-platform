"""Chia tập theo scenario, với benchmark được giữ lại trước."""

import math
import re
import unicodedata
from collections import defaultdict
from collections.abc import Mapping, Sequence
from random import Random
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


def _allocate(weights: Sequence[float], count: int) -> list[int]:
    expected = [count * weight / sum(weights) for weight in weights]
    result = [math.floor(value) for value in expected]
    priority = sorted(range(len(weights)), key=lambda i: expected[i] - result[i], reverse=True)
    for i in priority[: count - sum(result)]:
        result[i] += 1
    return result


def hold_out_benchmark(
    samples: Sequence[Sample],
    fraction: float,
    seed: int,
    *,
    forced_scenario_ids: frozenset[str] = frozenset(),
) -> BenchmarkHoldout:
    representatives = {sample.scenario_id: sample for sample in samples}
    selected = set(forced_scenario_ids) & representatives.keys()
    strata: dict[tuple[str, str], list[str]] = defaultdict(list)
    for scenario_id, sample in sorted(representatives.items()):
        if scenario_id not in selected:
            strata[sample.agent.value, sample.category].append(scenario_id)
    target = min(len(representatives), max(0, round(len(representatives) * fraction)))
    if strata:
        rng = Random(seed)
        sizes = _allocate([len(group) for group in strata.values()], max(0, target - len(selected)))
        for group, size in zip(strata.values(), sizes, strict=True):
            selected.update(rng.sample(group, size))
    return BenchmarkHoldout(
        benchmark=tuple(
            sample.model_copy(update={"split": Split.BENCHMARK})
            for sample in samples
            if sample.scenario_id in selected
        ),
        remaining=tuple(sample for sample in samples if sample.scenario_id not in selected),
    )


class SplitStrategy(Protocol):
    def split(self, samples: Sequence[Sample], ratios: Mapping[Split, float], seed: int) -> SplitResult: ...


class GroupAwareSplit:
    def split(self, samples: Sequence[Sample], ratios: Mapping[Split, float], seed: int) -> SplitResult:
        partitions = (Split.TRAIN, Split.VALIDATION, Split.TEST)
        if (
            set(ratios) != set(partitions)
            or any(v <= 0 for v in ratios.values())
            or not math.isclose(sum(ratios.values()), 1)
        ):
            raise ValueError("train/validation/test ratios must be positive and sum to 1")
        if any(sample.split == Split.BENCHMARK for sample in samples):
            raise ValueError("benchmark must be held out before splitting")
        agents = {sample.scenario_id: sample.agent for sample in samples}
        rng = Random(seed)
        assignment: dict[str, Split] = {}
        for agent in sorted(set(agents.values())):
            group = sorted(scenario_id for scenario_id, owner in agents.items() if owner == agent)
            rng.shuffle(group)
            sizes = _allocate([ratios[split] for split in partitions], len(group))
            start = 0
            for split, size in zip(partitions, sizes, strict=True):
                assignment.update(dict.fromkeys(group[start : start + size], split))
                start += size
        grouped: dict[Split, list[Sample]] = {split: [] for split in partitions}
        for sample in samples:
            split = assignment[sample.scenario_id]
            grouped[split].append(sample.model_copy(update={"split": split}))
        return SplitResult(
            train=tuple(grouped[Split.TRAIN]),
            validation=tuple(grouped[Split.VALIDATION]),
            test=tuple(grouped[Split.TEST]),
        )


def normalize_query(query: str) -> str:
    text = unicodedata.normalize("NFD", query.lower().replace("đ", "d"))
    return re.sub(r"\s+", " ", "".join(c for c in text if not unicodedata.combining(c))).strip()


def char_trigrams(text: str) -> set[str]:
    return {text[i : i + 3] for i in range(max(1, len(text) - 2))}


def assert_no_leakage(holdout: BenchmarkHoldout, splits: SplitResult, threshold: float) -> None:
    seen_groups: set[str] = set()
    for partition in (holdout.benchmark, splits.train, splits.validation, splits.test):
        groups = {sample.scenario_id for sample in partition}
        if overlap := groups & seen_groups:
            raise ValueError(f"scenario overlaps between splits: {sorted(overlap)}")
        seen_groups.update(groups)

    benchmark = {
        normalize_query(sample.messages[-1].content): sample.sample_id for sample in holdout.benchmark
    }
    for sample in (*splits.train, *splits.validation, *splits.test):
        query = normalize_query(sample.messages[-1].content)
        if query in benchmark:
            raise ValueError(f"exact duplicate: {sample.sample_id} and {benchmark[query]}")
    benchmark_grams = [(char_trigrams(query), sample_id) for query, sample_id in benchmark.items()]
    for sample in splits.train:
        grams = char_trigrams(normalize_query(sample.messages[-1].content))
        for candidate, sample_id in benchmark_grams:
            if len(grams & candidate) >= threshold * len(grams | candidate):
                raise ValueError(f"near duplicate: {sample.sample_id} and {sample_id}")
