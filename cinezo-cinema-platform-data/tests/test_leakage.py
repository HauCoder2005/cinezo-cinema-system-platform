"""Chống rò rỉ dữ liệu giữa benchmark/train/validation/test. Bật khi split.py được triển khai."""

import pytest

SKIP = pytest.mark.skip(reason="chưa triển khai")


@SKIP
def test_benchmark_is_held_out_before_any_split() -> None:
    """``hold_out_benchmark`` chạy trên toàn bộ mẫu trước ``GroupAwareSplit``.

    Điều kiện: không ``sample_id`` hay ``scenario_id`` nào của benchmark xuất hiện trong
    đầu vào của ``SplitStrategy.split``; mọi mẫu benchmark có ``split = benchmark``.
    """


@SKIP
def test_forced_scenarios_always_go_to_benchmark() -> None:
    """Mọi ``scenario_id`` trong ``forced_scenario_ids`` (ví dụ kịch bản security) nằm trong benchmark."""


@SKIP
def test_no_scenario_id_in_two_splits() -> None:
    """Với mọi cặp tập trong {train, validation, test, benchmark}, giao các ``scenario_id`` là rỗng."""


@SKIP
def test_group_aware_split_is_deterministic_for_seed() -> None:
    """Cùng đầu vào và cùng ``seed`` cho ra cùng phân bố ``scenario_id`` vào các tập."""
