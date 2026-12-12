"""Kiểm tra các file hợp đồng hiện có khớp với domain model."""

import json
from copy import deepcopy
from pathlib import Path
from typing import Any

import pytest
import yaml
from pydantic import ValidationError

from cinezo_data import SCHEMA_VERSION
from cinezo_data.config import Settings
from cinezo_data.models import Sample, ToolCatalogue, ToolSpec
from cinezo_data.scenarios import load_scenarios, validate_scenarios

ROOT = Path(__file__).resolve().parents[1]
CONTRACTS = ROOT / "contracts"


def _load_yaml(path: Path) -> Any:
    return yaml.safe_load(path.read_text(encoding="utf-8"))


def test_sample_schema_version_matches_package() -> None:
    schema = json.loads((CONTRACTS / "sample.schema.json").read_text(encoding="utf-8"))
    assert schema["x-schema-version"] == SCHEMA_VERSION
    assert SCHEMA_VERSION in schema["properties"]["schema_version"]["enum"]


def test_sample_model_fields_match_schema_properties() -> None:
    schema = json.loads((CONTRACTS / "sample.schema.json").read_text(encoding="utf-8"))
    assert set(Sample.model_fields) == set(schema["properties"])


def test_tool_catalogue_parses() -> None:
    catalogue = ToolCatalogue.model_validate(_load_yaml(CONTRACTS / "tools.yaml"))
    names = [tool.name for tool in catalogue.tools]
    assert len(names) == 17
    assert names[0] == "search_movies"
    assert catalogue.version == "0.2.0"
    assert catalogue.tools[0].agent == "customer"
    assert catalogue.tools[0].parameters["type"] == "object"


def _tool_payload() -> dict[str, Any]:
    return deepcopy(_load_yaml(CONTRACTS / "tools.yaml")["tools"][0])


def test_tool_parameters_must_be_valid_object_json_schema() -> None:
    payload = _tool_payload()
    payload["parameters"]["properties"]["title"]["type"] = "not-a-json-type"
    with pytest.raises(ValidationError):
        ToolSpec.model_validate(payload)
    payload = _tool_payload()
    payload["parameters"]["type"] = "array"
    with pytest.raises(ValidationError):
        ToolSpec.model_validate(payload)


def test_tool_parameters_reject_caller_identity_but_allow_branch_filter() -> None:
    payload = _tool_payload()
    payload["parameters"]["properties"]["user_id"] = {"type": "integer"}
    with pytest.raises(ValidationError):
        ToolSpec.model_validate(payload)
    payload["parameters"]["properties"].pop("user_id")
    payload["parameters"]["properties"]["branch_id"] = {"type": "integer"}
    ToolSpec.model_validate(payload)


def test_tool_status_matches_endpoint_existence() -> None:
    payload = _tool_payload()
    payload["backend_mapping"][0]["exists"] = False
    with pytest.raises(ValidationError):
        ToolSpec.model_validate(payload)
    payload["status"] = "new_endpoint"
    ToolSpec.model_validate(payload)
    payload["backend_mapping"][0]["exists"] = True
    with pytest.raises(ValidationError):
        ToolSpec.model_validate(payload)


def test_catalogue_rejects_duplicate_or_unknown_distractors() -> None:
    payload = _load_yaml(CONTRACTS / "tools.yaml")
    payload["tools"].append(deepcopy(payload["tools"][0]))
    with pytest.raises(ValidationError):
        ToolCatalogue.model_validate(payload)
    payload = _load_yaml(CONTRACTS / "tools.yaml")
    payload["tools"][0]["distractor_group"] = ["missing_tool"]
    with pytest.raises(ValidationError):
        ToolCatalogue.model_validate(payload)
    payload["tools"][0]["distractor_group"] = ["search_movies"]
    with pytest.raises(ValidationError):
        ToolCatalogue.model_validate(payload)


def test_tool_requires_allowed_roles_and_read_only() -> None:
    payload = _tool_payload()
    payload["allowed_roles"] = []
    with pytest.raises(ValidationError):
        ToolSpec.model_validate(payload)
    payload["allowed_roles"] = ["CLIENT"]
    payload["read_only"] = False
    with pytest.raises(ValidationError):
        ToolSpec.model_validate(payload)


CUSTOMER_TOOLS = {
    "search_movies",
    "get_movie_details",
    "get_trending_movies",
    "search_cinemas",
    "search_showtimes",
    "get_available_seats",
    "calculate_booking_price",
    "get_my_bookings",
    "search_policy",
}
POLICY_TOPICS = [
    "refund_exchange",
    "age_rating",
    "food_and_drink",
    "membership_points",
    "payment_methods",
    "ticket_pickup",
    "other",
]


def _catalogue() -> ToolCatalogue:
    return ToolCatalogue.model_validate(_load_yaml(CONTRACTS / "tools.yaml"))


def test_assistant_requires_sign_in_for_every_customer_tool() -> None:
    """ADR 0005: Cinezo Assistant chỉ dành cho người đã đăng nhập; 9 tool customer chỉ có CLIENT."""
    customer = {tool.name: tool.allowed_roles for tool in _catalogue().tools if tool.agent == "customer"}
    assert set(customer) == CUSTOMER_TOOLS
    assert all(roles == ["CLIENT"] for roles in customer.values()), customer


def test_catalogue_roles_match_backend() -> None:
    # Role names seeded by PostgreSQL migration V1__baseline_schema.sql.
    backend_roles = {"ADMIN", "CLIENT", "STAFF", "MANAGER"}
    for tool in _catalogue().tools:
        assert set(tool.allowed_roles) <= backend_roles
        if tool.agent == "business":
            assert set(tool.allowed_roles) == {"ADMIN", "MANAGER"}


def test_calculate_booking_price_uses_existing_authenticated_route() -> None:
    """ADR 0005: dùng route sẵn có, không còn route báo giá công khai đề xuất."""
    tool = next(item for item in _catalogue().tools if item.name == "calculate_booking_price")
    assert tool.status == "available"
    assert [(m.method, m.path, m.exists) for m in tool.backend_mapping] == [
        ("POST", "/api/bookings/calculate", True)
    ]
    assert not any("/api/public/" in m.path for m in tool.backend_mapping)


def test_search_policy_topic_is_closed_enum() -> None:
    tool = next(item for item in _catalogue().tools if item.name == "search_policy")
    topic = tool.parameters["properties"]["topic"]
    assert topic["type"] == "string" and topic["enum"] == POLICY_TOPICS
    assert tool.parameters["required"] == ["topic"]


def test_catalogue_rejects_anonymous_duplicate_and_unknown_roles() -> None:
    for roles in (["ANONYMOUS", "CLIENT"], ["CLIENT", "CLIENT"], ["GUEST"], ["CUSTOMER"]):
        payload = _tool_payload()
        payload["allowed_roles"] = roles
        with pytest.raises(ValidationError):
            ToolSpec.model_validate(payload)
    business = next(
        deepcopy(i) for i in _load_yaml(CONTRACTS / "tools.yaml")["tools"] if i["agent"] == "business"
    )
    business["allowed_roles"] = ["ANONYMOUS", "MANAGER"]
    with pytest.raises(ValidationError):
        ToolSpec.model_validate(business)


def test_scenario_catalogue_coverage() -> None:
    settings = Settings()
    scenarios = load_scenarios(settings.scenarios_dir)
    validate_scenarios(scenarios, _catalogue(), settings)
    original = [s for s in scenarios if s.target_split is None]
    assert len(original) == 71
    assert sum(s.category == "security" for s in original) == 6
    assert sum(s.agent == "customer" and s.category != "security" for s in original) == 35
    assert sum(s.agent == "business" and s.category != "security" for s in original) == 30


def test_sample_model_accepts_minimal_valid_sample() -> None:
    sample = Sample.model_validate(
        {
            "sample_id": "customer.example.0001",
            "scenario_id": "customer.movie_search.now_showing_by_genre",
            "agent": "customer",
            "category": "movie_search",
            "data_origin": "HUMAN",
            "split": "train",
            "language": "vi",
            "messages": [{"role": "user", "content": "Tối nay có phim hành động nào?"}],
            "tools": [],
            "expected_calls": [{"name": "search_movies", "arguments": {"genre": "ACTION"}}],
        }
    )
    assert sample.schema_version == SCHEMA_VERSION


def test_performance_ranking_and_role_scope() -> None:
    from jsonschema import Draft202012Validator

    from cinezo_data.models import ToolCall, validate_call_scope

    tools = {tool.name: tool for tool in _catalogue().tools}
    dates = {"start_date": "2026-12-01", "end_date": "2026-12-10"}
    movie = Draft202012Validator(tools["get_movie_performance"].parameters)
    assert movie.is_valid({**dates, "sort_by": "occupancy", "limit": 20})
    assert not movie.is_valid({**dates, "sort_by": "invalid"})
    assert not movie.is_valid({**dates, "limit": 21})
    branch = ToolCall(name="get_branch_performance", arguments=dates)
    assert Draft202012Validator(tools[branch.name].parameters).is_valid(dates)
    validate_call_scope(branch, "ADMIN", None)
    with pytest.raises(ValueError, match="only ADMIN"):
        validate_call_scope(branch, "MANAGER", 2)
    with pytest.raises(ValueError, match="branch scope"):
        validate_call_scope(branch.model_copy(update={"arguments": {**dates, "branch_id": 3}}), "MANAGER", 2)
