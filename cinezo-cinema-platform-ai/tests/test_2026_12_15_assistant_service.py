import json
import re
from datetime import datetime
from itertools import islice
from pathlib import Path

import httpx
import pytest
from fastapi.testclient import TestClient
from pydantic import SecretStr

from cinezo_ai.assistant import prompt
from cinezo_ai.assistant.app import create_app
from cinezo_ai.assistant.model import wire
from cinezo_ai.assistant.orchestrator import Assistant
from cinezo_ai.assistant.settings import DATA, RC9, Settings
from cinezo_ai.assistant.tools import BackendToolExecutor, Context
from cinezo_ai.llm import LLMResponse, ToolCallRequest
from cinezo_ai.mock_tools import MockToolExecutor, load_catalogue

CAT = load_catalogue(DATA / "contracts/tools.yaml")
USER = Context("CLIENT", True, "private-access")
INTERNAL = "internal-credential"


def test_exact_rc9_prompt():
    if not (RC9 / "test.jsonl").is_file():
        pytest.skip("RC9 dataset is not installed")
    with (RC9 / "test.jsonl").open() as stream:
        samples = list(islice(stream, 5))
    assert len(samples) == 5
    for line in samples:
        sample = json.loads(line)
        expected = sample["messages"][0]
        now = re.search(r"hiện tại (.*?),", expected["content"])[1]
        system = prompt.system(
            datetime.fromisoformat(now), "Asia/Ho_Chi_Minh", "đăng nhập: true" in expected["content"]
        )
        assert json.dumps(wire(system), ensure_ascii=False) == json.dumps(expected, ensure_ascii=False)
        assert json.dumps(prompt.tools(), ensure_ascii=False) == json.dumps(
            sample["tools"], ensure_ascii=False
        )
        assert len(prompt.tools()) == 9


@pytest.mark.parametrize(
    ("name", "args", "path", "params", "body", "raw"),
    [
        (
            "search_movies",
            {"title": "Phim", "genre": "ACTION", "status": "COMING_SOON"},
            "/api/public/movies",
            {"page": "1", "perPage": "10", "title": "Phim", "genre": "ACTION", "status": "COMING_SOON"},
            None,
            {"data": []},
        ),
        (
            "get_movie_details",
            {"movie_id": "11"},
            "/api/public/movie-detail/11",
            {},
            None,
            {"data": dict(id=11, title="A", description="B", status="COMING_SOON", durationMinutes=90)},
        ),
        (
            "search_cinemas",
            {"search": "Q7", "per_page": "4"},
            "/api/public/cinemas",
            {"page": "1", "perPage": "4", "search": "Q7"},
            None,
            {"data": [dict(id=2, name="Cinezo Quận 7", address="112 đường Màn Bạc, Quận 7")]},
        ),
        (
            "search_showtimes",
            {"cinema_id": "2", "date": "2026-12-15", "movie_id": "11"},
            "/api/showtimes/public",
            {"cinemaId": "2", "date": "2026-12-15", "movieId": "11"},
            None,
            [],
        ),
        ("get_available_seats", {"showtime_id": "3"}, "/api/showtimes/3/seats", {}, None, {"rows": []}),
        (
            "calculate_booking_price",
            {"showtime_id": "3", "seat_ids": "[1,2]", "combos": '[{"comboId":2,"quantity":1}]'},
            "/api/bookings/calculate",
            {},
            {"showtimeId": 3, "seatIds": [1, 2], "combos": [{"comboId": 2, "quantity": 1}]},
            dict(basePrice=1, seatExtraPrice=2, comboPrice=3, totalPrice=6),
        ),
        (
            "get_my_bookings",
            {"status": "PAID"},
            "/api/users/me/bookings",
            {"page": "1", "perPage": "10", "status": "PAID"},
            None,
            {"data": []},
        ),
    ],
)
def test_http(name, args, path, params, body, raw):
    def handle(request):
        assert request.url.path == path and dict(request.url.params) == params
        assert request.method == ("POST" if body else "GET")
        if body:
            assert json.loads(request.content) == body
        assert request.headers.get("authorization") == (
            "Bearer private-access" if name in ("get_my_bookings", "calculate_booking_price") else None
        )
        return httpx.Response(200, json=raw)

    with httpx.Client(base_url="http://backend", transport=httpx.MockTransport(handle)) as client:
        assert BackendToolExecutor(CAT, client).execute(ToolCallRequest(name=name, arguments=args), USER).ok


@pytest.mark.parametrize(
    ("name", "args", "context", "error"),
    [
        ("unknown", {}, USER, "unknown_tool"),
        ("search_movies", {}, Context("ADMIN", True), "unauthorized"),
        ("get_my_bookings", {"status": "SUCCESS"}, USER, "invalid_arguments"),
        ("get_my_bookings", {}, Context("CLIENT", False), "unauthorized"),
        ("get_trending_movies", {"limit": 21}, USER, "invalid_arguments"),
        ("search_policy", {"topic": "bad"}, USER, "invalid_arguments"),
    ],
)
def test_no_http(name, args, context, error):
    with httpx.Client(transport=httpx.MockTransport(lambda _: pytest.fail("unexpected HTTP"))) as client:
        assert (
            BackendToolExecutor(CAT, client)
            .execute(ToolCallRequest(name=name, arguments=args), context)
            .error
            == error
        )


def call(name, params=None):
    args = "".join(f"<parameter={k}>\n{v}\n</parameter>\n" for k, v in (params or {}).items())
    return f"<tool_call><function={name}>\n{args}</function></tool_call>"


class Fake:
    model_name = "fake"

    def __init__(self, outputs):
        self.outputs = iter(outputs)
        self.history = []

    def chat(self, messages, tools):
        self.history.append(list(messages))
        raw = next(self.outputs)
        return LLMResponse(content=raw, raw=raw, tool_calls=(), latency_ms=1)


def service(tmp_path, outputs):
    return Assistant(
        Settings(internal_token=SecretStr(INTERNAL), executor="mock", trace_dir=tmp_path, max_steps=2),
        Fake(outputs),
        MockToolExecutor(CAT),
    )


@pytest.mark.parametrize(
    ("outputs", "behavior", "count", "fragment"),
    [
        (['{"behavior":"clarify","missing_slots":["movie"]}'], "clarify", 0, "phim nào"),
        (['{"behavior":"refuse","refuse_reason":"other_user_data"}'], "refuse", 0, "người dùng khác"),
        (
            [call("get_movie_details", {"movie_id": 101}), "model free text"],
            "tool",
            1,
            "Đêm Gương Không Bóng",
        ),
        (
            [call("get_movie_details", {"movie_id": 101}) + call("search_cinemas"), "model free text"],
            "tool",
            2,
            "Đêm Gương Không Bóng",
        ),
        ([call("get_trending_movies"), ""], "tool", 1, "chưa tìm thấy"),
        (["<tool_call>broken"], "invalid", 0, "bổ sung"),
        ([call("search_cinemas"), call("search_movies")], "tool", 2, "phút"),
    ],
)
def test_orchestrator(tmp_path: Path, outputs, behavior, count, fragment):
    app = service(tmp_path, outputs)
    answer = app.chat("tìm phim", USER)
    assert (answer.behavior, len(answer.tool_calls), answer.steps) == (behavior, count, len(outputs))
    assert fragment in answer.reply and "model free text" not in answer.reply
    trace = next(tmp_path.glob("*.jsonl")).read_text()
    assert USER.access_token not in trace and INTERNAL not in trace
    assert json.loads(trace)["trace_id"] == answer.trace_id
    if len(outputs) > 1:
        assert app.model.history[1][-1].role == "tool"


def test_api(tmp_path):
    assistant = service(tmp_path, ['{"behavior":"clarify","missing_slots":["movie"]}'])
    body = dict(
        agent="customer",
        role="CLIENT",
        user_id_present=False,
        messages=[dict(role="user", content="cũ"), dict(role="user", content="mới")],
    )
    with TestClient(create_app(assistant)) as client:
        assert client.get("/health").status_code == 401
        assert client.get("/health", headers={"X-Cinezo-Internal-Token": INTERNAL}).json() == dict(
            loaded=True, executor="mock"
        )
        for headers in ({}, {"X-Cinezo-Internal-Token": "bad"}):
            assert client.post("/v1/chat", json=body, headers=headers).status_code == 401
        headers = {"X-Cinezo-Internal-Token": INTERNAL}
        for override in (dict(agent="business"), dict(role="ADMIN")):
            assert client.post("/v1/chat", json=body | override, headers=headers).status_code == 501
        response = client.post("/v1/chat", json=body, headers=headers)
        assert set(response.json()) == {"reply", "behavior", "steps", "tool_calls", "trace_id"}
        assert [m.content for m in assistant.model.history[0] if m.role == "user"] == ["mới"]


@pytest.mark.parametrize(
    ("response", "error"),
    [
        (httpx.Response(200, json={"unexpected": "shape"}), "backend_error"),
        (httpx.Response(200, content=b"html"), "backend_error"),
        (httpx.Response(404), "not_found"),
        (httpx.Response(403), "unauthorized"),
        (None, "timeout"),
    ],
)
def test_backend_errors(response, error):
    def handle(request):
        if response is None:
            raise httpx.ReadTimeout("timed out")
        return response

    with httpx.Client(base_url="http://backend", transport=httpx.MockTransport(handle)) as http:
        result = BackendToolExecutor(CAT, http).execute(ToolCallRequest(name="search_movies"), USER)
        assert not result.ok and result.error == error and result.payload is None


def test_count_before_truncating_seats():
    seats = [dict(id=i, code=f"A{i}", status="AVAILABLE") for i in range(25)]

    def handle(request):
        return httpx.Response(200, json={"rows": [{"seats": seats}]})

    with httpx.Client(base_url="http://backend", transport=httpx.MockTransport(handle)) as http:
        result = BackendToolExecutor(CAT, http).execute(
            ToolCallRequest(name="get_available_seats", arguments={"showtime_id": 301}), USER
        )
        assert result.payload["availableCount"] == 25 and len(result.payload["availableSeats"]) == 20


def test_terminators_and_secret_in_trace(tmp_path):
    assistant = service(
        tmp_path, [call("get_movie_details", {"movie_id": 101}) + "<|im_end|>\n<|endoftext|>", "fin"]
    )
    response = assistant.chat(USER.access_token + " " + INTERNAL, USER)
    assert response.behavior == "tool"
    text = next(tmp_path.glob("*.jsonl")).read_text()
    assert INTERNAL not in text and USER.access_token not in text
    assert json.loads(text)["messages"][1]["content"] == "[redacted] [redacted]"


def test_demo_alias_showtime_seats_and_combo():
    mock = MockToolExecutor(CAT)

    def execute(name, **arguments):
        result = mock.execute(ToolCallRequest(name=name, arguments=arguments), USER)
        assert result.ok
        return result.payload

    assert execute("search_cinemas", search="Q.1")["data"][0]["id"] == 1
    groups = execute("search_showtimes", cinema_id=1, movie_id=101, date="2026-12-09")["data"]
    assert groups[0]["showtimes"][0]["id"] == 301
    assert execute("get_available_seats", showtime_id=301)["availableSeats"][0]["code"] == "A1"
    price = execute(
        "calculate_booking_price", showtime_id=301, seat_ids=[1], combos=[{"comboId": 1, "quantity": 2}]
    )
    assert price["totalPrice"] == 85000 + 2 * 59000


def test_details_hide_lookup_without_changing_model_calls(tmp_path):
    assistant = service(
        tmp_path,
        [call("search_movies", {"title": "Bản Đồ Lửa Bạc"}), call("get_movie_details", {"movie_id": 103})],
    )
    # Keep covering the model's multi-tool path; exact content questions use catalogue routing.
    answer = assistant.chat("Cho mình biết thêm về phim Bản Đồ Lửa Bạc nhé", USER)
    assert answer.reply.count("Bản Đồ Lửa Bạc") == 1
    assert "Phim hư cấu số 3" in answer.reply
    assert [c.name for c in answer.tool_calls] == ["search_movies", "get_movie_details"]
