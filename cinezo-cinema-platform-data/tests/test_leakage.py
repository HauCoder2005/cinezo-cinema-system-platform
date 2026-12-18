"""Chống rò rỉ trên toàn bộ kịch bản RC1 và dữ liệu đối chứng."""

import pytest
import yaml

from cinezo_data.adapters import ScenarioAdapter
from cinezo_data.config import Settings
from cinezo_data.models import Message, Split, ToolCatalogue
from cinezo_data.scenarios import load_scenarios
from cinezo_data.split import (
    BenchmarkHoldout,
    GroupAwareSplit,
    SplitResult,
    assert_no_leakage,
    hold_out_benchmark,
)


@pytest.fixture(scope="module")
def partitions() -> tuple[BenchmarkHoldout, SplitResult]:
    settings = Settings()
    catalogue = ToolCatalogue.model_validate(
        yaml.safe_load((settings.contracts_dir / "tools.yaml").read_text(encoding="utf-8"))
    )
    adapter = ScenarioAdapter(tuple(catalogue.tools), settings)
    specs = sorted(load_scenarios(settings.scenarios_dir), key=lambda spec: spec.scenario_id)
    rows = tuple(sample for spec in specs for sample in adapter.expand(spec))
    forced = frozenset(spec.scenario_id for spec in specs if spec.category == "security")
    holdout = hold_out_benchmark(
        rows, settings.benchmark_fraction, settings.seed, forced_scenario_ids=forced, cover_strata=True
    )
    ratios = {
        Split.TRAIN: settings.train_ratio,
        Split.VALIDATION: settings.validation_ratio,
        Split.TEST: settings.test_ratio,
    }
    splits = GroupAwareSplit(stratified=True).split(holdout.remaining, ratios, settings.seed)
    assert splits == GroupAwareSplit(stratified=True).split(holdout.remaining, ratios, settings.seed)
    assert forced <= {sample.scenario_id for sample in holdout.benchmark}
    assert {(sample.agent, sample.category) for sample in holdout.benchmark} == {
        (sample.agent, sample.category) for sample in rows
    }
    return holdout, splits


def test_no_scenario_id_in_two_splits(partitions: tuple[BenchmarkHoldout, SplitResult]) -> None:
    holdout, splits = partitions
    assert_no_leakage(holdout, splits, Settings().near_duplicate_threshold)
    moved = holdout.benchmark[0].model_copy(update={"split": Split.TRAIN})
    with pytest.raises(ValueError, match="scenario overlaps"):
        assert_no_leakage(holdout, splits.model_copy(update={"train": (*splits.train, moved)}), 0.9)


def test_exact_query_leakage_after_normalization(partitions: tuple[BenchmarkHoldout, SplitResult]) -> None:
    holdout, splits = partitions
    assert_no_leakage(holdout, splits, Settings().near_duplicate_threshold)
    first = holdout.benchmark[0].model_copy(update={"messages": (Message(role="user", content="ĐẶT   VÉ"),)})
    test_sample = splits.test[0].model_copy(update={"messages": (Message(role="user", content="dat ve"),)})
    with pytest.raises(ValueError, match="exact duplicate"):
        assert_no_leakage(
            holdout.model_copy(update={"benchmark": (first,)}),
            splits.model_copy(update={"test": (test_sample,)}),
            Settings().near_duplicate_threshold,
        )


def test_near_duplicate_benchmark_and_train(partitions: tuple[BenchmarkHoldout, SplitResult]) -> None:
    holdout, splits = partitions
    assert_no_leakage(holdout, splits, Settings().near_duplicate_threshold)
    text = "Tìm một suất chiếu phim hành động cho hai người vào tối thứ sáu tại chi nhánh Quận Bảy"
    first = holdout.benchmark[0].model_copy(update={"messages": (Message(role="user", content=text),)})
    train = splits.train[0].model_copy(update={"messages": (Message(role="user", content=text + "?"),)})
    with pytest.raises(ValueError, match="near duplicate"):
        assert_no_leakage(
            holdout.model_copy(update={"benchmark": (first,)}),
            splits.model_copy(update={"train": (train,)}),
            Settings().near_duplicate_threshold,
        )
