"""Cross-partition provenance and mixture gates for agent releases."""

from collections import Counter
from collections.abc import Sequence

from cinezo_data.models import Agent, DataOrigin, Sample, Split


def validate_origin_and_mix(rows: Sequence[Sample], target: float, tolerance: float) -> None:
    for row in rows:
        if row.data_origin == DataOrigin.CINEZO_PARAPHRASE and row.split != Split.TRAIN:
            raise ValueError(f"paraphrase outside train: {row.sample_id}")
        if row.data_origin == DataOrigin.HUMAN_WRITTEN and row.split != Split.BENCHMARK:
            raise ValueError(f"human written outside benchmark: {row.sample_id}")
    for agent in (Agent.CUSTOMER, Agent.BUSINESS):
        train = [row for row in rows if row.agent == agent and row.split == Split.TRAIN]
        if not train:
            raise ValueError(f"empty train partition: {agent}")
        counts = Counter(row.data_origin for row in train)
        share = counts[DataOrigin.CINEZO_SCENARIO] / len(train)
        if abs(share - target) > tolerance:
            raise ValueError(f"train template share outside tolerance: {agent}={share:.4f}")
