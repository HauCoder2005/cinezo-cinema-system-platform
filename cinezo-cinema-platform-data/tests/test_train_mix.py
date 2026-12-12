from collections import Counter

from cinezo_data.config import Settings
from cinezo_data.models import Agent, DataOrigin, Message, Sample, Split
from cinezo_data.train_mix import _cap_business_candidates, mix_train


def row(index: int, origin: DataOrigin, category: str) -> Sample:
    return Sample(
        sample_id=f"sample_mix_{index}",
        scenario_id=f"sample_mix_{index}",
        agent=Agent.CUSTOMER,
        category=category,
        data_origin=origin,
        language="vi",
        split=Split.TRAIN,
        messages=(Message(role="user", content=f"query {index}"),),
        tools=(),
        expected_calls=(),
    )


def test_train_mix_uses_ratio_and_category_cap() -> None:
    template = [row(i, DataOrigin.CINEZO_SCENARIO, "clarify") for i in range(4)]
    additional = [
        row(i, DataOrigin.LLM_FREEFORM, ("clarify", "single_tool", "out_of_scope")[i % 3])
        for i in range(4, 28)
    ]
    result = mix_train((*template, *additional), Settings())
    assert result.template_share == {"customer": 0.25}
    assert len(result.rows) == 16
    assert result == mix_train(tuple(reversed([*template, *additional])), Settings())
    counts = Counter(row.category for row in result.rows if row.data_origin == DataOrigin.LLM_FREEFORM)
    assert max(counts.values()) / counts.total() <= 0.4
    assert not result.warnings


def test_train_mix_does_not_duplicate_when_alternative_pool_is_empty() -> None:
    templates = tuple(row(i, DataOrigin.CINEZO_SCENARIO, "clarify") for i in range(4))
    result = mix_train(templates, Settings())
    assert result.rows == templates
    assert result.template_share == {"customer": 1.0}
    assert result.warnings


def test_business_train_scenario_is_capped_at_sixty() -> None:
    templates = [
        row(i, DataOrigin.CINEZO_SCENARIO, "single_tool").model_copy(
            update={"agent": Agent.BUSINESS, "scenario_id": "admin_report"}
        )
        for i in range(15)
    ]
    alternatives = [
        row(i, DataOrigin.CINEZO_PARAPHRASE, "single_tool").model_copy(
            update={"agent": Agent.BUSINESS, "scenario_id": "admin_report"}
        )
        for i in range(15, 115)
    ]
    selected = _cap_business_candidates(templates, alternatives, 42)
    assert len(templates) + len(selected) == 60
    assert selected == _cap_business_candidates(templates, tuple(reversed(alternatives)), 42)
