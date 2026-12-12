"""Release gates for origin isolation and train composition."""

import pytest

from cinezo_data.models import Agent, DataOrigin, Message, Sample, Split
from cinezo_data.release_guard import validate_origin_and_mix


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
