from copy import deepcopy
from typing import Any

import pytest
import yaml

from cinezo_data.config import Settings
from cinezo_data.models import ToolCatalogue
from cinezo_data.scenarios import ScenarioSpec, validate_scenarios


@pytest.fixture
def spec() -> dict[str, Any]:
    return {
        "scenario_id": "find_cinema",
        "agent": "customer",
        "category": "single_tool",
        "difficulty": "easy",
        "description": "Tìm rạp",
        "auth_context": {"role": "CLIENT"},
        "expected_behavior": "tool_calls",
        "templates": ["Tìm rạp {area}", "Có rạp nào ở {area} không?", "rap o {area}"],
        "slots": {"area": [{"text": "quận 7", "value": "Quận 7"}]},
        "expected_calls": {
            "calls": [{"name": "search_cinemas", "arguments": {"search": "{area.value}"}}],
        },
    }


@pytest.fixture
def catalogue() -> ToolCatalogue:
    source = Settings().contracts_dir / "tools.yaml"
    return ToolCatalogue.model_validate(yaml.safe_load(source.read_text(encoding="utf-8")))


@pytest.mark.parametrize(
    ("key", "value", "error"),
    [
        ("forbidden_tools", ["unknown"], "unknown tool"),
        ("templates", ["Tìm rạp", "Rạp nào", "Rạp ở đâu"], "chat template"),
        ("templates", ["Tìm rạp {oops}", "Rạp nào", "rap gan do"], "placeholder"),
        ("templates", ["rap gan do"], "at least 3"),
        ("auth_context", {"role": "CLIENT", "cinema_id": 1}, "CLIENT"),
        ("auth_context", {"role": "MANAGER"}, "MANAGER"),
        ("auth_context", {"role": "STAFF"}, "authorization"),
        ("expected_calls", {"calls": [{"name": "search_cinemas", "arguments": {"bad": 1}}]}, "arguments"),
        ("expected_calls", {"calls": [{"name": "unknown"}]}, "unknown tool"),
        ("alternative_calls", [[{"name": "unknown"}]], "unknown tool"),
    ],
)
def test_scenario_rules(
    spec: dict[str, Any], catalogue: ToolCatalogue, key: str, value: Any, error: str
) -> None:
    invalid = deepcopy(spec)
    invalid[key] = value
    with pytest.raises(ValueError, match=error):
        validate_scenarios([ScenarioSpec.model_validate(invalid)], catalogue, Settings())


def test_duplicate_ids(spec: dict[str, Any], catalogue: ToolCatalogue) -> None:
    scenario = ScenarioSpec.model_validate(spec)
    with pytest.raises(ValueError, match="duplicate scenario_id"):
        validate_scenarios([scenario, scenario], catalogue, Settings())


def test_needs_ml_requires_hard_and_notes(spec: dict[str, Any], catalogue: ToolCatalogue) -> None:
    spec.update(
        agent="business",
        category="multi_tool",
        auth_context={"role": "MANAGER", "cinema_id": 1},
        expected_calls={"calls": [{"name": "forecast_revenue", "arguments": {"horizon_days": 7}}]},
    )
    with pytest.raises(ValueError, match="needs_ml"):
        validate_scenarios([ScenarioSpec.model_validate(spec)], catalogue, Settings())
    spec.update(difficulty="hard", notes="Cần mô hình ML.")
    validate_scenarios([ScenarioSpec.model_validate(spec)], catalogue, Settings())
