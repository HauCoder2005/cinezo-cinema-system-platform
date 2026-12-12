from collections.abc import Iterable

from cinezo_data.models import Agent, DataOrigin, Message, Sample, Split
from cinezo_data.split import GroupAwareSplit, hold_out_benchmark


def rows() -> Iterable[Sample]:
    for agent in (Agent.CUSTOMER, Agent.BUSINESS):
        for category in ("single_tool", "multi_tool", "clarify"):
            for index in range(5):
                key = f"{agent}_{category}_{index}"
                yield Sample(
                    sample_id=f"{key}.001",
                    scenario_id=key,
                    agent=agent,
                    category=category,
                    data_origin=DataOrigin.CINEZO_SCENARIO,
                    language="vi",
                    messages=(Message(role="user", content=key),),
                    tools=(),
                    expected_calls=(),
                )


def test_benchmark_covers_every_stratum() -> None:
    samples = tuple(rows())
    holdout = hold_out_benchmark(samples, 0.1, 42, cover_strata=True)
    assert {(s.agent, s.category) for s in holdout.benchmark} == {(s.agent, s.category) for s in samples}


def test_stratified_splits_cover_categories() -> None:
    holdout = hold_out_benchmark(tuple(rows()), 0.25, 42, cover_strata=True)
    ratios = {Split.TRAIN: 0.8, Split.VALIDATION: 0.1, Split.TEST: 0.1}
    result = GroupAwareSplit(stratified=True).split(holdout.remaining, ratios, 42)
    for split in (result.validation, result.test):
        for agent in (Agent.CUSTOMER, Agent.BUSINESS):
            assert len({sample.category for sample in split if sample.agent == agent}) == 3


def test_two_groups_prioritize_test() -> None:
    samples = tuple(rows())[:2]
    ratios = {Split.TRAIN: 0.8, Split.VALIDATION: 0.1, Split.TEST: 0.1}
    result = GroupAwareSplit(stratified=True).split(samples, ratios, 42)
    assert len(result.test) == len(result.train) == 1
    assert not result.validation
