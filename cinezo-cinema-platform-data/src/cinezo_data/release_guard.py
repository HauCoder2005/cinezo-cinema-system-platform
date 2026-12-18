"""Cross-partition provenance and mixture gates for agent releases."""

from collections import Counter
from collections.abc import Sequence
from datetime import date

from cinezo_data.models import Agent, DataOrigin, Sample, Split
from cinezo_data.train_mix import BUSINESS_SCENARIO_CAP

HISTORICAL_TOOLS = frozenset(
    {
        "get_revenue_report",
        "get_occupancy_report",
        "get_branch_performance",
        "get_movie_performance",
        "get_promotion_performance",
        "compare_revenue_periods",
    }
)


def validate_business_dates(rows: Sequence[Sample], reference: date) -> None:
    for row in rows:
        for call in (*row.expected_calls, *(call for group in row.alternative_calls for call in group)):
            if call.name in HISTORICAL_TOOLS:
                for key, value in call.arguments.items():
                    if key.endswith("end_date") and date.fromisoformat(str(value)) > reference:
                        raise ValueError(f"future historical report: {row.sample_id} {call.name}.{key}")
            elif call.name == "predict_occupancy":
                if date.fromisoformat(str(call.arguments["date"])) <= reference:
                    raise ValueError(f"non-future forecast: {row.sample_id} {call.name}.date")
            elif call.name == "forecast_revenue" and call.arguments["horizon_days"] < 1:
                raise ValueError(f"non-future forecast: {row.sample_id} {call.name}.horizon_days")


def validate_reply_coverage(rows: Sequence[Sample], minimum: int = 5) -> None:
    """Every held-out slot/reason needs examples in the same agent's train split."""

    def labels(row: Sample, field: str) -> tuple[str, ...]:
        value = getattr(row, field)
        return tuple(value or ()) if field == "missing_slots" else (value,) if value else ()

    for agent in (Agent.CUSTOMER, Agent.BUSINESS):
        train = [row for row in rows if row.agent == agent and row.split == Split.TRAIN]
        held_out = [row for row in rows if row.agent == agent and row.split != Split.TRAIN]
        for field in ("missing_slots", "refuse_reason"):
            required = {label for row in held_out for label in labels(row, field)}
            counts = Counter(label for row in train for label in labels(row, field))
            missing = {label: counts[label] for label in sorted(required) if counts[label] < minimum}
            if missing:
                raise ValueError(f"insufficient {agent.value} {field} train coverage: {missing}")


def validate_business_train_cap(rows: Sequence[Sample]) -> None:
    counts = Counter(
        row.scenario_id for row in rows if row.agent == Agent.BUSINESS and row.split == Split.TRAIN
    )
    if oversized := {name: count for name, count in counts.items() if count > BUSINESS_SCENARIO_CAP}:
        raise ValueError(f"business train scenario exceeds {BUSINESS_SCENARIO_CAP}: {oversized}")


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
