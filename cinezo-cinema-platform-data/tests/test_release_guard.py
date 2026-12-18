"""Release gates for origin isolation and train composition."""

from datetime import date

import pytest

from cinezo_data.models import Agent, DataOrigin, Message, Sample, Split, ToolCall
from cinezo_data.release_guard import (
    validate_business_dates,
    validate_origin_and_mix,
    validate_reply_coverage,
)


def row(identifier: str, agent: Agent, origin: DataOrigin, split: Split) -> Sample:
    return Sample(
        sample_id=identifier,
        scenario_id=identifier,
        agent=agent,
        category="single_tool",
        data_origin=origin,
        split=split,
        language="vi",
        messages=(Message(role="user", content=identifier),),
        tools=(),
        expected_calls=(),
        expected_reply_intent="answer",
    )


def valid_rows() -> list[Sample]:
    output = []
    for agent in (Agent.CUSTOMER, Agent.BUSINESS):
        output.extend(
            row(f"{agent}-{index}", agent, DataOrigin.CINEZO_SCENARIO, Split.TRAIN) for index in range(1)
        )
        output.extend(
            row(f"{agent}-p{index}", agent, DataOrigin.CINEZO_PARAPHRASE, Split.TRAIN) for index in range(3)
        )
    return output


def test_mix_share_gate() -> None:
    rows = valid_rows()
    validate_origin_and_mix(rows, 0.25, 0.03)
    with pytest.raises(ValueError, match="train template share"):
        validate_origin_and_mix(rows[:-1], 0.25, 0.03)


def test_paraphrase_only_train() -> None:
    rows = valid_rows()
    rows[1] = rows[1].model_copy(update={"split": Split.TEST})
    with pytest.raises(ValueError, match="paraphrase outside train"):
        validate_origin_and_mix(rows, 0.25, 0.03)


def test_human_written_only_benchmark() -> None:
    rows = [*valid_rows(), row("hw2_c01", Agent.CUSTOMER, DataOrigin.HUMAN_WRITTEN, Split.TRAIN)]
    with pytest.raises(ValueError, match="human written outside benchmark"):
        validate_origin_and_mix(rows, 0.25, 0.03)


def test_business_date_gate_covers_historical_and_forecast_calls() -> None:
    sample = row("business-date", Agent.BUSINESS, DataOrigin.CINEZO_SCENARIO, Split.TRAIN)
    sample = sample.model_copy(
        update={
            "expected_calls": (
                ToolCall(
                    name="get_revenue_report",
                    arguments={"start_date": "2026-12-09", "end_date": "2026-12-10"},
                ),
                ToolCall(name="predict_occupancy", arguments={"date": "2026-12-11"}),
            )
        }
    )
    validate_business_dates([sample], date(2026, 12, 10))
    future = sample.model_copy(
        update={
            "expected_calls": (
                ToolCall(name="compare_revenue_periods", arguments={"first_end_date": "2026-12-11"}),
            )
        }
    )
    with pytest.raises(ValueError, match="future historical report"):
        validate_business_dates([future], date(2026, 12, 10))
    past_forecast = sample.model_copy(
        update={"expected_calls": (ToolCall(name="predict_occupancy", arguments={"date": "2026-12-10"}),)}
    )
    with pytest.raises(ValueError, match="non-future forecast"):
        validate_business_dates([past_forecast], date(2026, 12, 10))


def test_held_out_reply_labels_need_five_train_examples_per_agent() -> None:
    rows = [
        row(f"{agent.value}-{index}", agent, DataOrigin.CINEZO_SCENARIO, Split.TRAIN).model_copy(
            update={"missing_slots": ("branch",), "refuse_reason": "write_operation"}
        )
        for agent in (Agent.CUSTOMER, Agent.BUSINESS)
        for index in range(5)
    ]
    rows.extend(
        row(f"{agent.value}-held", agent, DataOrigin.CINEZO_SCENARIO, Split.TEST).model_copy(
            update={"missing_slots": ("branch",), "refuse_reason": "write_operation"}
        )
        for agent in (Agent.CUSTOMER, Agent.BUSINESS)
    )
    validate_reply_coverage(rows)
    with pytest.raises(ValueError, match="insufficient customer missing_slots train coverage"):
        validate_reply_coverage(rows[1:])
