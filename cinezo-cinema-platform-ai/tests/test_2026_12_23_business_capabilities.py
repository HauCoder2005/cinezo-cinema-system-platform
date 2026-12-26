import json
from datetime import datetime
from types import SimpleNamespace
from unittest.mock import Mock
from zoneinfo import ZoneInfo

import httpx
import pytest
from fastapi.testclient import TestClient
from pydantic import SecretStr, ValidationError
from test_2026_12_15_assistant_service import CAT, Fake

from cinezo_ai.assistant.app import create_app
from cinezo_ai.assistant.business_mock import payload
from cinezo_ai.assistant.business_routes import execute
from cinezo_ai.assistant.marketing import DraftRequest, checked, fallback, generate
from cinezo_ai.assistant.orchestrator import Assistant
from cinezo_ai.assistant.settings import CONFIG, Settings
from cinezo_ai.assistant.tools import EXTENDED_PATHS, BackendToolExecutor, Context
from cinezo_ai.assistant.tools.marketing.schemas import Brief
from cinezo_ai.llm import ToolCallRequest
from cinezo_ai.reply_renderer import ReplyTemplates

TEMPLATES = ReplyTemplates.load(CONFIG / "reply_templates.yaml").tool_results
NOW = datetime(2026, 12, 23, 10, tzinfo=ZoneInfo("Asia/Ho_Chi_Minh"))
MANAGER = Context("MANAGER", True, "test-token", "business", 1)
DATES = dict(start_date="2026-12-01", end_date="2026-12-14")


def brief():
    return dict(
        cinemaId=1,
        startDate="2026-12-01",
        endDate="2026-12-14",
        movie=dict(
            movieId=10,
            title="Phim A",
            genres="Drama",
            duration=90,
            rating="T13",
            synopsis="Câu chuyện gia đình.",
            releaseDate=None,
            status="NOW_SHOWING",
        ),
        tickets=12,
        netRevenue=100000.0,
        bestWindows=[],
        activePromotions=[],
        upcomingShowtimes=3,
    )


def args(name):
    if name == "get_staff_on_shift":
        return {"date": "2026-12-23"}
    if name == "forecast_revenue":
        return {"horizon_days": 7}
    if name == "predict_occupancy":
        return {"date": "2026-12-24"}
    if name == "get_marketing_brief":
        return {"movie_id": 10}
    if name == "draft_marketing_copy":
        return {"movie_id": 10, "channel": "sms"}
    if name in {"recommend_showtime_changes", "suggest_promotions"}:
        return {"weeks": 8}
    return DATES


@pytest.mark.parametrize("name", EXTENDED_PATHS)
def test_all_business_endpoints_and_manager_scope(name):
    seen = []

    def handle(request):
        seen.append(request)
        assert request.url.path == EXTENDED_PATHS[name]
        assert request.headers["Authorization"] == "Bearer test-token"
        assert "cookie" not in request.headers
        if name == "draft_marketing_copy":
            assert json.loads(request.content) == dict(movieId=10, channel="sms", cinemaId=1)
            return httpx.Response(
                200, json={"data": {"brief": brief(), "drafts": {"text": "Phim A"}, "source": "template"}}
            )
        assert request.url.params["cinemaId"] == "1"
        data = brief() if name == "get_marketing_brief" else payload(name, args(name) | {"branch_id": 1})
        data["customerEmail"] = "should-not-pass@example.test"
        return httpx.Response(200, json={"data": data})

    with httpx.Client(base_url="http://backend", transport=httpx.MockTransport(handle)) as http:
        result = BackendToolExecutor(CAT, http).execute(
            ToolCallRequest(name=name, arguments=args(name)), MANAGER
        )
    assert result.ok and len(seen) == 1
    assert "should-not-pass" not in json.dumps(result.payload)


@pytest.mark.parametrize("name", EXTENDED_PATHS)
@pytest.mark.parametrize("role", ["STAFF", "CLIENT"])
def test_business_tools_never_call_backend_for_wrong_role(name, role):
    with httpx.Client(transport=httpx.MockTransport(lambda _: pytest.fail("network"))) as http:
        result = BackendToolExecutor(CAT, http).execute(
            ToolCallRequest(name=name, arguments=args(name)), Context(role, True, "x", "business", 1)
        )
    assert not result.ok


@pytest.mark.parametrize(
    "status,error",
    [(400, "invalid_arguments"), (403, "unauthorized_branch"), (500, "backend_error"), (401, "unauthorized")],
)
def test_error_mapping(status, error):
    with httpx.Client(
        base_url="http://backend", transport=httpx.MockTransport(lambda _: httpx.Response(status))
    ) as http:
        result = BackendToolExecutor(CAT, http).execute(
            ToolCallRequest(name="get_concession_performance", arguments=DATES), MANAGER
        )
    assert result.error == error


@pytest.mark.parametrize(
    "name,arguments,data,path",
    [
        (
            "get_trending_movies",
            {},
            [
                {
                    "rank": 1,
                    "movieId": 10,
                    "title": "Phim A",
                    "poster": None,
                    "status": "NOW_SHOWING",
                    "sold": 99,
                    "email": "private",
                }
            ],
            "/api/public/movies/trending",
        ),
        (
            "search_policy",
            {"topic": "other"},
            {"version": "v1", "topic": "other", "status": "DRAFT", "text": "DRAFT"},
            "/api/public/policies",
        ),
    ],
)
def test_public_tools_send_no_token_and_drop_private_fields(name, arguments, data, path):
    def handle(req):
        assert req.url.path == path and "Authorization" not in req.headers
        return httpx.Response(200, json={"data": data})

    with httpx.Client(base_url="http://backend", transport=httpx.MockTransport(handle)) as http:
        result = BackendToolExecutor(CAT, http).execute(
            ToolCallRequest(name=name, arguments=arguments), Context("CLIENT", True, "private")
        )
    assert (
        result.ok and "sold" not in json.dumps(result.payload) and "private" not in json.dumps(result.payload)
    )


@pytest.mark.parametrize(
    "question,name",
    [
        ("Suat vang", "get_low_occupancy_showtimes"),
        ("Tối ưu lịch chiếu", "recommend_showtime_changes"),
        ("Gợi ý khuyến mãi", "suggest_promotions"),
        ("Doanh thu bắp nước", "get_concession_performance"),
        ("Brief phim Phim A", "get_marketing_brief"),
        ("Viết quảng cáo sms Phim A", "draft_marketing_copy"),
    ],
)
def test_deterministic_routes_no_model(tmp_path, question, name):
    seen = []

    def handle(req):
        if req.url.path == "/api/public/cinemas":
            return httpx.Response(200, json={"data": [{"id": 1, "name": "Cinezo Nguyễn Huệ"}]})
        if req.url.path == "/api/public/movies":
            return httpx.Response(
                200, json={"data": [{"id": 10, "title": "Phim A", "status": "NOW_SHOWING"}]}
            )
        seen.append(req)
        params = dict(req.url.params)
        a = {"branch_id": 1, "start_date": params.get("startDate"), "end_date": params.get("endDate")}
        data = (
            brief()
            if name == "get_marketing_brief"
            else payload(name, a if params.get("startDate") else {"branch_id": 1})
        )
        if name == "get_marketing_brief":
            data.update(startDate=params["startDate"], endDate=params["endDate"])
        if name == "draft_marketing_copy":
            data = dict(brief=brief(), drafts={"text": "Phim A"}, source="template")
        return httpx.Response(200, json={"data": data})

    with httpx.Client(base_url="http://backend", transport=httpx.MockTransport(handle)) as http:
        assistant = Assistant(
            Settings(internal_token=SecretStr("internal"), trace_dir=tmp_path),
            Fake([]),
            BackendToolExecutor(CAT, http),
        )
        answer = assistant.chat(question, MANAGER)
    assert not assistant.model.history and answer.tool_calls[0].name == name
    assert answer.behavior == "tool" and len(seen) == 1


def test_scope_refusal_and_live_movie_clarify():
    executor = SimpleNamespace(
        branch_catalogue=lambda: ((1, "Nguyễn Huệ", ()), (2, "Hai Bà Trưng", ())),
        movie_catalogue=lambda: ((10, "Phim A"),),
        execute=Mock(),
    )
    reply, behavior, calls, _ = execute(
        "get_marketing_brief", "Brief phim", MANAGER, executor, NOW, TEMPLATES
    )
    assert behavior == "clarify" and "Phim A" in reply and not calls
    for question, ctx in [
        ("Tối ưu lịch chiếu rạp 2", MANAGER),
        ("Tối ưu lịch chiếu", Context("STAFF", True, "x", "business", 1)),
    ]:
        _, behavior, calls, _ = execute("recommend_showtime_changes", question, ctx, executor, NOW, TEMPLATES)
        assert behavior == "refuse" and not calls
    executor.execute.assert_not_called()


@pytest.mark.parametrize("channel", ["poster", "facebook", "sms"])
def test_marketing_json_grounding_and_repair(channel):
    body = DraftRequest(brief=Brief.model_validate(brief()), channel=channel)
    result = generate(body, SimpleNamespace(marketing=lambda _: '{"text":"Giảm 90% hôm nay!"}'))
    assert result == {"drafts": fallback(body), "source": "template"}
    assert "90%" not in json.dumps(result)
    if channel == "sms":
        assert len(result["drafts"]["text"]) <= 160
    with pytest.raises((ValueError, ValidationError)):
        checked('{"text":"Phim hay nhất thế giới"}', body)


def test_marketing_endpoint_requires_internal_token_and_mock_needs_no_model():
    service = SimpleNamespace(
        settings=Settings(internal_token=SecretStr("internal"), executor="mock"), model=None
    )
    client = TestClient(create_app(service))
    data = dict(brief=brief(), channel="sms")
    assert client.post("/v1/marketing/draft", json=data).status_code == 401
    response = client.post("/v1/marketing/draft", json=data, headers={"X-Cinezo-Internal-Token": "internal"})
    assert response.status_code == 200 and len(response.json()["drafts"]["text"]) <= 160
    data["brief"]["movie"]["synopsis"] = "Liên hệ private@example.test"
    assert (
        client.post(
            "/v1/marketing/draft", json=data, headers={"X-Cinezo-Internal-Token": "internal"}
        ).status_code
        == 422
    )


def test_rc9_immutable_and_rc10_adapter_gate():
    rc9 = json.loads((CONFIG / "serving/2026-12-18-rc9-serving-contract.json").read_text())
    rc10 = json.loads((CONFIG / "serving/2026-12-23-rc10-serving-contract.json").read_text())
    assert rc10["tools"]["business"][:8] == rc9["tools"]["business"]
    assert rc10["tools"]["customer"] == rc9["tools"]["customer"]
    with pytest.raises(ValidationError, match="RC10 adapter"):
        Settings(
            internal_token=SecretStr("internal"),
            serving_contract=CONFIG / "serving/2026-12-23-rc10-serving-contract.json",
        )


def test_base_model_generation_disables_adapter_and_bounds_tokens():
    from contextlib import contextmanager
    from threading import Lock

    import torch

    from cinezo_ai.assistant.model import LocalQwenClient

    state = {"disabled": False}

    @contextmanager
    def disabled():
        state["disabled"] = True
        try:
            yield
        finally:
            state["disabled"] = False

    def infer(**kwargs):
        assert state["disabled"] and kwargs["do_sample"] and kwargs["temperature"] == 0.4
        assert kwargs["top_p"] == 0.9 and kwargs["max_new_tokens"] == 512
        return torch.tensor([[1, 2, 3]])

    class Inputs(dict):
        input_ids = torch.tensor([[1, 2]])

        def to(self, _):
            return self

    class Tokenizer:
        eos_token_id = 1
        pad_token_id = 1

        def apply_chat_template(self, messages, **k):
            # Qwen's template raises "No user query found" without a user turn.
            assert any(m["role"] == "user" for m in messages)
            return "prompt"

        def __call__(self, *a, **k):
            return Inputs()

        def decode(self, *a, **k):
            return '{"text":"Phim A"}'

    model = LocalQwenClient.__new__(LocalQwenClient)
    model.lock = Lock()
    model.model = SimpleNamespace(disable_adapter=disabled, generate=infer, device="cpu")
    model.tokenizer = Tokenizer()
    assert model.marketing("facts") == '{"text":"Phim A"}' and not state["disabled"]


@pytest.mark.parametrize("name", EXTENDED_PATHS)
def test_other_branch_and_invalid_date_ranges_never_reach_http(name):
    with httpx.Client(transport=httpx.MockTransport(lambda _: pytest.fail("network"))) as http:
        executor = BackendToolExecutor(CAT, http)
        wrong = executor.execute(ToolCallRequest(name=name, arguments=args(name) | {"branch_id": 2}), MANAGER)
        assert wrong.error == "unauthorized_branch"
        if "start_date" in args(name):
            invalid = executor.execute(
                ToolCallRequest(name=name, arguments=dict(start_date="2026-12-15", end_date="2026-12-01")),
                MANAGER,
            )
            assert invalid.error == "invalid_arguments"


@pytest.mark.parametrize(
    "question,span",
    [
        ("từ 1/12 đến 20/12", ("2026-12-01", "2026-12-20")),
        ("tháng này", ("2026-12-01", "2026-12-23")),
        ("7 ngày qua", ("2026-12-17", "2026-12-23")),
        ("hôm qua", ("2026-12-22", "2026-12-22")),
    ],
)
def test_deterministic_date_windows(question, span):
    from cinezo_ai.assistant.routing import date_window

    assert date_window(question, NOW.date()) == span


def test_inverted_dates_clarify_without_network():
    executor = SimpleNamespace(branch_catalogue=lambda: (), execute=Mock())
    _, behavior, calls, _ = execute(
        "get_low_occupancy_showtimes", "Suất vắng từ 20/12 đến 1/12", MANAGER, executor, NOW, TEMPLATES
    )
    assert behavior == "clarify" and not calls
    executor.execute.assert_not_called()


@pytest.mark.parametrize("text", ["90%", "90/90", "90₫", "90 USD", "Phim A: 90%"])
def test_copy_cannot_reuse_duration_digits_as_price_discount_or_date(text):
    body = DraftRequest(brief=Brief.model_validate(brief()), channel="sms")
    with pytest.raises(ValueError, match="invented"):
        checked(json.dumps({"text": text}), body)
    assert checked('{"text":"Phim A: 90 phút."}', body)["text"] == "Phim A: 90 phút."


@pytest.mark.parametrize("role", ["MANAGER", "ADMIN", "STAFF"])
@pytest.mark.parametrize("tool", ["search_policy", "get_trending_movies"])
def test_routed_business_users_public_tools_never_forward_bearer(role, tool):
    def handle(request):
        assert "authorization" not in request.headers and "cookie" not in request.headers
        data = (
            []
            if tool == "get_trending_movies"
            else dict(topic="other", version="v1", status="DRAFT", text="DRAFT")
        )
        return httpx.Response(200, json={"data": data})

    with httpx.Client(
        base_url="http://backend",
        headers={"Authorization": "Bearer default"},
        transport=httpx.MockTransport(handle),
    ) as http:
        ctx = Context(role, True, "private", "customer", 1, routed_customer=True)
        result = BackendToolExecutor(CAT, http).execute(
            ToolCallRequest(name=tool, arguments={"topic": "other"} if tool == "search_policy" else {}), ctx
        )
    assert result.ok
