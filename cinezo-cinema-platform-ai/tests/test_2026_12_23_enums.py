"""Shared enum values, wire compatibility and the two existing access policies."""

import ast
import json
from itertools import product
from pathlib import Path
from types import SimpleNamespace

import pytest
from fastapi.testclient import TestClient
from pydantic import ValidationError

from cinezo_ai.assistant import enums, prompt
from cinezo_ai.assistant.app import create_app
from cinezo_ai.assistant.enums import (
    Agent,
    Behavior,
    Channel,
    DraftSource,
    MovieStatus,
    PolicyStatus,
    Role,
    TextEnum,
    TimeSlot,
    Tone,
    ToolError,
    ToolName,
    parse_enum,
)
from cinezo_ai.assistant.marketing import DraftRequest
from cinezo_ai.assistant.orchestrator import Answer
from cinezo_ai.assistant.permissions import (
    EMPLOYEES,
    MANAGEMENT,
    can_chat,
    can_use_model_tools,
    is_employee,
    is_management,
)
from cinezo_ai.assistant.settings import CONFIG, DATA, Settings
from cinezo_ai.assistant.tools.core.context import Context
from cinezo_ai.assistant.tools.insights.schemas import Window
from cinezo_ai.assistant.tools.policies.schemas import Policy
from cinezo_ai.llm import ToolCallRequest
from cinezo_ai.mock_tools import MockToolExecutor, load_catalogue

ENUM_TYPES = (
    Role,
    Agent,
    ToolName,
    ToolError,
    Behavior,
    Channel,
    Tone,
    DraftSource,
    MovieStatus,
    TimeSlot,
    PolicyStatus,
)


def test_tool_names_cover_both_serving_contracts_exactly():
    names = set()
    for path in (
        CONFIG / "serving/2026-12-18-rc9-serving-contract.json",
        CONFIG / "serving/2026-12-23-rc10-serving-contract.json",
    ):
        contract = json.loads(path.read_text())
        names |= {tool["name"] for tools in contract["tools"].values() for tool in tools}
    # These local shortcuts are deliberately absent from both model serving contracts.
    assert set(ToolName) == names | {"lookup_booking", "get_active_vouchers", "get_concession_menu"}


@pytest.mark.parametrize("enum_type", ENUM_TYPES)
def test_parse_and_wire_values(enum_type):
    assert issubclass(enum_type, TextEnum)
    for member in enum_type:
        assert parse_enum(enum_type, member.value) is member
        assert parse_enum(enum_type, member) is member
        assert json.dumps(member) == json.dumps(member.value)
        assert f"{member}" == member.value
        assert json.loads(json.dumps({member: member})) == {member.value: member.value}


@pytest.mark.parametrize("value", ["private-invalid-role", "manager", "", None, 1, True, [], {}])
def test_parse_invalid_values_and_safe_error(value):
    assert parse_enum(Role, value, Role.CLIENT) is Role.CLIENT
    with pytest.raises(ValueError) as raised:
        parse_enum(Role, value)
    assert str(raised.value) == "Role"
    if str(value):
        assert str(value) not in str(raised.value)


@pytest.mark.parametrize(("role", "agent"), list(product(Role, Agent)))
def test_all_role_agent_pairs_preserve_both_policies(role, agent):
    # Original app.py admission table includes staff business chat.
    chat_pairs = {
        ("customer", "CLIENT"),
        ("business", "ADMIN"),
        ("business", "MANAGER"),
        ("business", "STAFF"),
    }
    # Original core/validation.py table excludes staff business model tools.
    tool_pairs = {("customer", "CLIENT"), ("business", "ADMIN"), ("business", "MANAGER")}
    assert can_chat(agent, role) == ((agent.value, role.value) in chat_pairs)
    assert can_use_model_tools(agent, role) == ((agent.value, role.value) in tool_pairs)
    assert is_management(role) == (role.value in {"ADMIN", "MANAGER"})
    assert is_employee(role) == (role.value in {"ADMIN", "MANAGER", "STAFF"})


def test_context_and_role_groups():
    assert frozenset({Role.ADMIN, Role.MANAGER}) == MANAGEMENT
    assert frozenset({Role.ADMIN, Role.MANAGER, Role.STAFF}) == EMPLOYEES
    context = Context(parse_enum(Role, "CLIENT"), False)
    assert context.role is Role.CLIENT
    assert context.agent is Agent.CUSTOMER


@pytest.mark.parametrize(
    ("name", "error"),
    [
        ("unknown-tool", "unknown_tool"),
        ("get_my_bookings", "customer_only"),
        ("search_movies", "unauthorized"),
        ("get_revenue_report", "unknown_tool"),
    ],
)
def test_mock_unknown_role_keeps_existing_error_precedence(name, error):
    executor = MockToolExecutor(load_catalogue(DATA / "contracts/tools.yaml"))
    result = executor.execute(ToolCallRequest(name=name, arguments={}), "private-invalid-role")
    assert not result.ok
    assert result.error == error


@pytest.mark.parametrize(
    ("agent", "role"),
    [("customer", "private-invalid-role"), ("unknown-agent", "CLIENT"), ("customer", "STAFF")],
)
def test_chat_unsupported_identity_stays_501(agent, role):
    service = SimpleNamespace(settings=Settings(internal_token="test-internal-enum"))
    with TestClient(create_app(service)) as client:
        response = client.post(
            "/v1/chat",
            headers={"X-Cinezo-Internal-Token": "test-internal-enum"},
            json={
                "agent": agent,
                "role": role,
                "user_id_present": False,
                "messages": [{"role": "user", "content": "Xin chào"}],
            },
        )
    assert response.status_code == 501
    assert response.json() == {"detail": "chưa bật"}


@pytest.mark.parametrize(("role", "agent"), list(product(Role, Agent)))
def test_chat_parses_supported_context_at_the_boundary(role, agent):
    contexts = []

    def chat(question, context, **kwargs):
        contexts.append(context)
        return Answer(reply="Giữ nguyên", behavior="chat", tool_calls=[], steps=0, trace_id="test")

    service = SimpleNamespace(settings=Settings(internal_token="test-internal-enum"), chat=chat)
    with TestClient(create_app(service)) as client:
        response = client.post(
            "/v1/chat",
            headers={"X-Cinezo-Internal-Token": "test-internal-enum"},
            json={
                "agent": agent.value,
                "role": role.value,
                "branch_id": 1,
                "user_id_present": False,
                "messages": [{"role": "user", "content": "Xin chào"}],
            },
        )
    if can_chat(agent, role):
        assert response.status_code == 200
        assert response.json()["reply"] == "Giữ nguyên"
        assert len(contexts) == 1
        assert contexts[0].role is role
        assert contexts[0].agent is agent
    else:
        assert response.status_code == 501
        assert contexts == []


@pytest.fixture
def brief_data():
    return dict(
        cinemaId=None,
        startDate="2026-12-01",
        endDate="2026-12-14",
        movie=dict(
            movieId=1,
            title="Phim",
            genres=None,
            duration=90,
            rating=None,
            synopsis=None,
            releaseDate=None,
            status="NOW_SHOWING",
        ),
        tickets=0,
        netRevenue=0.0,
        bestWindows=[],
        activePromotions=[],
        upcomingShowtimes=0,
    )


@pytest.mark.parametrize(("channel", "tone"), list(product(Channel, Tone)))
def test_strict_draft_models_still_accept_json_strings(brief_data, channel, tone):
    data = dict(brief=brief_data, channel=channel.value, tone=tone.value)
    for body in (DraftRequest.model_validate(data), DraftRequest.model_validate_json(json.dumps(data))):
        assert body.channel is channel
        assert body.tone is tone
        assert json.loads(body.model_dump_json())["channel"] == channel.value
    assert DraftRequest.model_validate(dict(brief=brief_data, channel=channel.value)).tone is Tone.FRIENDLY
    with pytest.raises(ValidationError):
        DraftRequest.model_validate(data | {"channel": "POSTER"})
    with pytest.raises(ValidationError):
        DraftRequest.model_validate(data | {"tone": "unknown"})
    with pytest.raises(ValidationError):
        DraftRequest.model_validate(data | {"channel": channel.value.encode()})
    with pytest.raises(ValidationError):
        DraftRequest.model_validate(data | {"tone": tone.value.encode()})
    with pytest.raises(ValidationError):
        DraftRequest.model_validate(data | {"brief": brief_data | {"tickets": "0"}})


@pytest.mark.parametrize("status", PolicyStatus)
def test_strict_policy_still_accepts_json_status(status):
    data = dict(version="v1", topic="refund", status=status.value, text="Chính sách")
    for policy in (Policy.model_validate(data), Policy.model_validate_json(json.dumps(data))):
        assert policy.status is status
        assert policy.text == (data["text"] if status is PolicyStatus.APPROVED else None)
    with pytest.raises(ValidationError):
        Policy.model_validate(data | {"status": "unknown"})
    with pytest.raises(ValidationError):
        Policy.model_validate(data | {"status": status.value.encode()})
    with pytest.raises(ValidationError):
        Policy.model_validate(data | {"version": 1})
    with pytest.raises(ValidationError):
        Policy.model_validate(data | {"status": "APPROVED", "text": ""})


@pytest.mark.parametrize("slot", TimeSlot)
def test_strict_window_still_accepts_json_slot(slot):
    data = dict(
        movieId=1,
        title="Phim",
        weekday=1,
        timeSlot=slot.value,
        showtimes=0,
        capacity=0,
        tickets=0,
        avgOccupancy=0.0,
        lowSamples=0,
        highSamples=0,
    )
    assert Window.model_validate(data).timeSlot is slot
    assert Window.model_validate_json(json.dumps(data)).timeSlot is slot
    with pytest.raises(ValidationError):
        Window.model_validate(data | {"timeSlot": "unknown"})
    with pytest.raises(ValidationError):
        Window.model_validate(data | {"timeSlot": slot.value.encode()})


def test_system_prompts_keep_contract_bytes():
    from datetime import datetime
    from zoneinfo import ZoneInfo

    timezone = "Asia/Ho_Chi_Minh"
    now = datetime(2026, 12, 23, 12, tzinfo=ZoneInfo(timezone))
    for path in (CONFIG / "serving").glob("*.json"):
        contract = json.loads(path.read_text())
        for signed_in in (False, True):
            expected = contract["templates"]["customer"].format(
                now=now.isoformat(timespec="seconds"),
                timezone=timezone,
                role="CLIENT",
                user_id_present=str(signed_in).lower(),
            )
            assert prompt.system(now, timezone, signed_in, path).content.encode() == expected.encode()
        for role in Role:
            for branch_id in (None, 1):
                visible = {branch_id} if role.value == "MANAGER" and branch_id is not None else set()
                directory = "- 1: Cinezo (alias: Rạp)" if role.value == "ADMIN" or 1 in visible else ""
                branches = (
                    str(branch_id) if visible else ("toàn chuỗi" if role.value == "ADMIN" else "không có")
                )
                expected = contract["templates"]["business"].format(
                    now=now.isoformat(),
                    timezone=timezone,
                    role=role.value,
                    branches=branches,
                    branch_directory=directory,
                )
                actual = prompt.business_system(
                    now, timezone, role, branch_id, ((1, "Cinezo", ("Rạp",)),), path
                )
                assert actual.content.encode() == expected.encode()


def test_enum_package_imports_only_itself_or_standard_library():
    root = Path(enums.__file__).parent
    for path in root.glob("*.py"):
        for node in ast.walk(ast.parse(path.read_text())):
            if isinstance(node, ast.ImportFrom):
                if node.level:
                    assert node.level == 1, path
                    assert (root / f"{node.module}.py").is_file(), path
                elif node.module and node.module.startswith("cinezo_ai"):
                    assert node.module.startswith("cinezo_ai.assistant.enums"), path
            elif isinstance(node, ast.Import):
                for alias in node.names:
                    if alias.name.startswith("cinezo_ai"):
                        assert alias.name.startswith("cinezo_ai.assistant.enums"), path
