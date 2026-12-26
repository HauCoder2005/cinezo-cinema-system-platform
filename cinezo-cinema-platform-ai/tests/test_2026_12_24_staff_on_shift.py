import json
from datetime import date, datetime
from unittest.mock import Mock
from zoneinfo import ZoneInfo

import httpx
import pytest
from fastapi.testclient import TestClient
from test_2026_12_15_assistant_service import CAT

from cinezo_ai.assistant import routing, staff_roster
from cinezo_ai.assistant.app import create_app
from cinezo_ai.assistant.business_routes import execute
from cinezo_ai.assistant.enums import Agent, Behavior, Role, ToolName
from cinezo_ai.assistant.orchestrator import Assistant
from cinezo_ai.assistant.settings import CONFIG, Settings
from cinezo_ai.assistant.tools import BackendToolExecutor, Context
from cinezo_ai.assistant.tools.core.definitions import definitions
from cinezo_ai.assistant.tools.staff.paths import STAFF_PATHS
from cinezo_ai.llm import ToolCallRequest
from cinezo_ai.mock_tools import MockToolExecutor, ToolResult
from cinezo_ai.reply_renderer import ReplyTemplates

NOW = datetime(2026, 12, 24, 1, tzinfo=ZoneInfo("Asia/Ho_Chi_Minh"))
TOOL = ToolName.GET_STAFF_ON_SHIFT
TEMPLATES = ReplyTemplates.load(CONFIG / "reply_templates.yaml").tool_results
QUESTIONS = [
    "chi nhánh này có những nhân viên nào đang làm",
    "hôm nay ai trực",
    "ca tối nay có ai",
    "ngày mai ai làm",
    "nhân viên nào đang trong ca",
]


def data(day="2026-12-24", *, active=True):
    yesterday = day == "2026-12-23"
    return dict(
        cinemaId=1,
        date=day,
        totalStaff=3,
        shifts=[
            dict(
                shiftName="Ca đêm" if yesterday else "Ca ngày",
                startTime="20:00:00" if yesterday else "08:00:00",
                endTime="02:00:00" if yesterday else "16:00:00",
                onNow=yesterday and active,
                staff=[
                    dict(
                        fullName="An" if yesterday else "Bình",
                        position="TICKET_SELLER" if yesterday else "CLEANER",
                    )
                ],
            )
        ],
    )


class RosterExecutor:
    def __init__(self, active=True):
        self.calls = []
        self.active = active

    def branch_catalogue(self):
        return ((1, "Cinezo Nguyễn Huệ", ("nguyen hue",)), (2, "Cinezo Gò Vấp", ("go vap",)))

    def execute(self, call, context):
        self.calls.append(call)
        assert call.name == TOOL
        assert call.arguments["branch_id"] == 1
        return ToolResult(name=call.name, ok=True, payload=data(call.arguments["date"], active=self.active))


@pytest.mark.parametrize(
    "question", [*QUESTIONS, "bây giờ nhân viên nào trong ca", "ai trực ngày 25/12/2026"]
)
def test_positive_staff_questions_have_deterministic_route(question):
    assert routing.business_route(question) == TOOL


@pytest.mark.parametrize(
    "question",
    [
        "doanh số nhân viên hôm nay thế nào",
        "doanh thu nhân viên đang làm",
        "lương nhân viên đang trong ca",
        "tuyển dụng nhân viên làm ca tối",
        "tuyển nhân viên làm ca tối",
        "số điện thoại nhân viên đang làm",
        "nhân viên nào đang làm cho xin sđt",
        "thu nhập nhân viên làm ca tối",
        "doanh thu ca tối nay có ai",
        "nhân viên nào đang làm, cho tôi email",
        "điện thoại nhân viên đang làm",
        "ai đang làm, cho số dt",
        "tìm ứng viên làm ca tối",
        "làm thế nào để mua vé",
        "phim nào đang làm mưa làm gió",
        "ai làm đạo diễn phim Mai",
        "khung giờ nào nên khuyến mãi",
    ],
)
def test_other_staff_topics_are_not_mistaken_for_a_roster(question):
    assert routing.business_route(question) != TOOL


@pytest.mark.parametrize("role", list(Role))
def test_tool_handler_enforces_roles_and_projects_private_fields(role):
    calls = []

    def handle(request):
        calls.append(request)
        assert request.url.path == STAFF_PATHS[TOOL]
        assert dict(request.url.params) == {"cinemaId": "1", "date": "2026-12-24"}
        assert "cookie" not in request.headers
        raw = data()
        raw["email"] = "private@example.test"
        raw["shifts"][0]["staff"][0].update(
            phone="private-phone", email="private@example.test", avatar="private-avatar", id=99
        )
        return httpx.Response(200, json={"data": raw})

    with httpx.Client(base_url="http://backend", transport=httpx.MockTransport(handle)) as http:
        result = BackendToolExecutor(CAT, http).execute(
            ToolCallRequest(name=TOOL, arguments={"branch_id": 1, "date": "2026-12-24"}),
            Context(role, True, "test-token", Agent.BUSINESS, 1),
        )
    if role in {Role.ADMIN, Role.MANAGER}:
        assert result.ok and len(calls) == 1
        assert set(result.payload) == {"cinemaId", "date", "totalStaff", "shifts"}
        assert set(result.payload["shifts"][0]["staff"][0]) == {"fullName", "position"}
        assert "private" not in json.dumps(result.payload)
    else:
        assert result.error == "unauthorized"
        assert calls == []


def test_wrong_branch_is_blocked_without_http_and_backend_scope_is_verified():
    context = Context(Role.MANAGER, True, "test-token", Agent.BUSINESS, 1)
    with httpx.Client(transport=httpx.MockTransport(lambda _: pytest.fail("network"))) as http:
        result = BackendToolExecutor(CAT, http).execute(
            ToolCallRequest(name=TOOL, arguments={"branch_id": 2, "date": "2026-12-24"}),
            context,
        )
        assert result.error == "unauthorized_branch"
    for changed in ({"cinemaId": 2}, {"date": "2026-12-25"}):
        with httpx.Client(
            base_url="http://backend",
            transport=httpx.MockTransport(
                lambda _, changed=changed: httpx.Response(200, json={"data": data() | changed})
            ),
        ) as http:
            result = BackendToolExecutor(CAT, http).execute(
                ToolCallRequest(name=TOOL, arguments={"date": "2026-12-24"}),
                context,
            )
            assert result.error == "backend_error"


@pytest.mark.parametrize(
    "question,expected",
    [
        (QUESTIONS[0], (date(2026, 12, 23), date(2026, 12, 24))),
        ("hôm nay ai trực", (date(2026, 12, 24),)),
        ("ca tối nay có ai", (date(2026, 12, 24),)),
        ("ngày mai ai làm", (date(2026, 12, 25),)),
        ("ai trực hôm qua", (date(2026, 12, 23),)),
        ("ai trực ngày 25/12/2026", (date(2026, 12, 25),)),
    ],
)
def test_roster_dates_support_future_and_current_queries_include_previous_start_day(question, expected):
    assert staff_roster.request_dates(question, NOW.date()) == expected


@pytest.mark.parametrize("hour,active", [(1, True), (3, False)])
def test_current_query_shows_only_on_now_shifts_at_one_and_three(hour, active):
    executor = RosterExecutor(active=active)
    reply, behavior, calls, results = execute(
        TOOL,
        QUESTIONS[0],
        Context(Role.MANAGER, True, "x", Agent.BUSINESS, 1),
        executor,
        NOW.replace(hour=hour),
        TEMPLATES,
    )
    assert behavior == Behavior.TOOL and len(calls) == len(results) == 2
    assert [call.arguments["date"] for call in calls] == ["2026-12-23", "2026-12-24"]
    if active:
        assert "Ca đêm" in reply and "An (Nhân viên bán vé)" in reply and "23/12/2026" in reply
        assert "Bình" not in reply and "Ca ngày" not in reply
    else:
        assert reply == staff_roster.NOBODY_NOW


@pytest.mark.parametrize("question", ["hôm nay ai trực", "ca tối nay có ai", "ngày mai ai làm"])
def test_day_queries_show_assigned_shifts_even_when_not_on_now(question):
    executor = RosterExecutor()
    reply, behavior, calls, _ = execute(
        TOOL,
        question,
        Context(Role.MANAGER, True, "x", Agent.BUSINESS, 1),
        executor,
        NOW,
        TEMPLATES,
    )
    assert behavior == Behavior.TOOL and len(calls) == 1
    assert "Ca ngày" in reply and "Bình (Nhân viên vệ sinh)" in reply


def test_admin_needs_explicit_branch_manager_cannot_use_another_branch():
    executor = RosterExecutor()
    for role, question, expected in [
        (Role.ADMIN, "hôm nay ai trực", Behavior.CLARIFY),
        (Role.MANAGER, "hôm nay ai trực ở Gò Vấp", Behavior.REFUSE),
    ]:
        reply, behavior, calls, _ = execute(
            TOOL,
            question,
            Context(role, True, "x", Agent.BUSINESS, 1),
            executor,
            NOW,
            TEMPLATES,
        )
        assert reply and behavior == expected and calls == []
    assert executor.calls == []
    reply, behavior, calls, _ = execute(
        TOOL,
        "hôm nay ai trực ở Nguyễn Huệ",
        Context(Role.ADMIN, True, "x", Agent.BUSINESS),
        executor,
        NOW,
        TEMPLATES,
    )
    assert behavior == Behavior.TOOL and calls[0].arguments["branch_id"] == 1 and "Cinezo Nguyễn Huệ" in reply


@pytest.mark.parametrize("role", list(Role))
@pytest.mark.parametrize("question", QUESTIONS)
def test_assistant_routes_all_roles_without_a_model_turn(tmp_path, role, question):
    model = Mock()
    model.chat.side_effect = AssertionError("roster must never call Qwen")
    executor = RosterExecutor()
    assistant = Assistant(Settings(internal_token="internal-roster", trace_dir=tmp_path), model, executor)
    context = Context(role, True, "x", Agent.CUSTOMER if role == Role.CLIENT else Agent.BUSINESS, 1)
    answer = assistant.chat(question, context)
    assert answer.steps == 0
    model.chat.assert_not_called()
    if role in {Role.STAFF, Role.CLIENT}:
        assert answer.behavior == Behavior.REFUSE and answer.reply == "Báo cáo chỉ dành cho quản lý."
        assert executor.calls == []
    elif role == Role.ADMIN:
        assert answer.behavior == Behavior.CLARIFY and executor.calls == []
    else:
        assert answer.behavior == Behavior.TOOL and executor.calls


def test_admin_can_answer_branch_clarification_without_losing_roster_question(tmp_path):
    model = Mock()
    model.chat.side_effect = AssertionError("model")
    assistant = Assistant(
        Settings(internal_token="internal-roster", trace_dir=tmp_path), model, RosterExecutor()
    )
    messages = [{"role": "user", "content": "hôm nay ai trực"}]
    with TestClient(create_app(assistant)) as client:
        body = dict(agent="business", role="ADMIN", user_id_present=True, access_token="x", messages=messages)
        first = client.post("/v1/chat", headers={"X-Cinezo-Internal-Token": "internal-roster"}, json=body)
        assert first.status_code == 200 and first.json()["behavior"] == "clarify"
        messages += [
            {"role": "assistant", "content": first.json()["reply"]},
            {"role": "user", "content": "Nguyễn Huệ"},
        ]
        second = client.post("/v1/chat", headers={"X-Cinezo-Internal-Token": "internal-roster"}, json=body)
        assert second.status_code == 200 and second.json()["behavior"] == "tool"
        assert "Cinezo Nguyễn Huệ" in second.json()["reply"]
    model.chat.assert_not_called()


def test_tool_is_registered_as_management_extension_and_mock_is_explicitly_empty():
    assert TOOL in {tool.name for tool in definitions()}
    executor = MockToolExecutor(CAT)
    result = executor.execute(
        ToolCallRequest(name=TOOL, arguments={"date": "2026-12-24"}),
        Context(Role.MANAGER, True, "x", Agent.BUSINESS, 1),
    )
    assert result.ok and result.payload == dict(cinemaId=1, date="2026-12-24", totalStaff=0, shifts=[])
    assert staff_roster.render(result.payload) == staff_roster.EMPTY


@pytest.mark.parametrize(
    "question",
    [
        "lịch làm hôm nay",
        "danh sách nhân viên chi nhánh",
        "chi nhánh mình có những nhân viên nào",
        "mình muốn xem ai trực hôm nay",
        "hôm nay ai trực ở Bến Tre",
        "có ai đang trực không",
    ],
)
def test_more_ways_to_ask_for_the_roster(question):
    assert routing.business_route(question) == TOOL


@pytest.mark.parametrize(
    "question",
    [
        "AI này làm được gì",
        "AI có làm báo cáo được không",
        "Ai mua vé nhiều nhất trong tất cả khách hàng?",
        "Ai đặt vé trực tuyến nhiều nhất?",
        "cả nhà mình có ai được giảm giá không",
        "Phim nào do ai làm nhạc",
        "nhân viên nào bán nhiều vé nhất ca sáng",
        "nhân viên nào đi làm trễ",
        "nhân viên nào xin nghỉ ca tối nay",
        "xếp ca làm tuần sau cho nhân viên",
        "xoá ca làm của nhân viên Lan",
        "thêm nhân viên vào ca tối",
        "có đơn xin đổi ca nào của nhân viên không",
    ],
)
def test_short_words_without_accents_do_not_open_the_roster(question):
    """ "ai", "ca", "lam" also mean AI, cả and any other work; changing shifts is not a lookup."""
    assert routing.business_route(question) != TOOL


def test_headcount_question_gets_the_total_and_todays_shifts():
    context = Context(Role.MANAGER, True, "token", Agent.BUSINESS, 1)
    reply, behavior, calls, _ = execute(
        TOOL, "chi nhánh này có những nhân viên nào", context, RosterExecutor(), NOW, TEMPLATES
    )
    assert behavior == Behavior.TOOL and len(calls) == 1
    assert reply.startswith("Cinezo Nguyễn Huệ có 3 nhân viên đang hoạt động.\n") and "Bình" in reply
