import json
import re
from datetime import datetime
from types import SimpleNamespace

import httpx
import pytest
from fastapi import HTTPException
from pydantic import SecretStr
from test_2026_12_15_assistant_service import CAT, Fake, call

from cinezo_ai.assistant import prompt
from cinezo_ai.assistant.app import Request, create_app
from cinezo_ai.assistant.model import wire
from cinezo_ai.assistant.orchestrator import Answer, Assistant
from cinezo_ai.assistant.settings import RC9, Settings
from cinezo_ai.assistant.tools import BackendToolExecutor, Context, business_report
from cinezo_ai.llm import ToolCallRequest

DATES = dict(start_date="2026-12-01", end_date="2026-12-15")
TOKEN = "private-user-token"
INTERNAL = "private-internal-token"


def test_rc9_business_prompt_exact():
    if not (RC9.parent / "business/train.jsonl").is_file():
        pytest.skip("RC9 dataset is not installed")
    seen = set()
    with (RC9.parent / "business/train.jsonl").open() as stream:
        for line in stream:
            row = json.loads(line)
            expected = row["messages"][0]
            role = re.search(r"Vai trò tin cậy (\w+)\.", expected["content"])[1]
            if role in seen:
                continue
            now = datetime.fromisoformat(re.search(r"hiện tại (.*?),", expected["content"])[1])
            scope = re.search(r"được cấp: ([^.]+)\.", expected["content"])[1]
            rendered = prompt.business_system(
                now, "Asia/Ho_Chi_Minh", role, int(scope) if scope.isdecimal() else None
            )
            assert wire(rendered) == expected
            assert prompt.tools("business") == row["tools"]
            seen.add(role)
    assert seen == {"ADMIN", "MANAGER", "STAFF"}
    assert len(prompt.tools("business")) == 8


@pytest.mark.parametrize("agent", ["customer", "business", "unknown"])
@pytest.mark.parametrize("role", ["CLIENT", "ADMIN", "MANAGER", "STAFF"])
def test_agent_role_matrix(agent, role):
    received = []

    def chat(question, context):
        received.append(context)
        return Answer(reply="OK", behavior="tool", tool_calls=[], steps=1, trace_id="trace")

    api = create_app(SimpleNamespace(chat=chat, settings=Settings(internal_token=SecretStr(INTERNAL))))
    endpoint = next(route.endpoint for route in api.routes if route.path == "/v1/chat")
    body = Request(
        agent=agent,
        role=role,
        user_id_present=True,
        branch_id=1,
        access_token=TOKEN,
        messages=[dict(role="user", content="Báo cáo")],
    )
    if (agent, role) in {
        ("customer", "CLIENT"),
        ("business", "ADMIN"),
        ("business", "MANAGER"),
        ("business", "STAFF"),
    }:
        assert endpoint(body).reply == "OK"
        assert (received[0].agent, received[0].branch_id) == (agent, 1)
    else:
        with pytest.raises(HTTPException) as error:
            endpoint(body)
        assert error.value.status_code == 501 and not received


def test_manager_missing_branch_422():
    api = create_app(SimpleNamespace(settings=Settings(internal_token=SecretStr(INTERNAL))))
    endpoint = next(route.endpoint for route in api.routes if route.path == "/v1/chat")
    with pytest.raises(HTTPException) as error:
        endpoint(
            Request(
                agent="business",
                role="MANAGER",
                user_id_present=True,
                messages=[dict(role="user", content="Báo cáo")],
            )
        )
    assert error.value.status_code == 422


def report(branch=1, movie=None, start="2026-12-01", end="2026-12-15", amount=1234567):
    metrics = dict(totalRevenue=amount, totalTicketsSold=12, totalPaidBookings=6)
    return {
        "data": dict(
            filter=dict(startDate=start, endDate=end, cinemaId=branch, movieId=movie),
            summary=metrics,
            cinemaRevenueRanking=[
                dict(
                    metrics,
                    cinemaId=branch or 1,
                    cinemaName="Cinezo Quận 7" if branch == 2 else "Cinezo Quận 1",
                )
            ],
            movieRevenueRanking=[dict(metrics, movieId=movie or 101, movieTitle="Phim A")],
        )
    }


def context(role="MANAGER", branch=1):
    return Context(role, True, TOKEN, "business", branch)


def service(tmp_path, http, outputs, steps=1, live_catalogue=False):
    executor = BackendToolExecutor(CAT, http)
    if not live_catalogue:
        executor.branch_catalogue = prompt.branch_catalogue
    return Assistant(
        Settings(internal_token=SecretStr(INTERNAL), trace_dir=tmp_path, max_steps=steps),
        Fake(outputs),
        executor,
    )


def test_manager_scope_and_rendering(tmp_path):
    def handle(request):
        assert request.url.path == "/api/admin/dashboard/reports/revenue"
        assert dict(request.url.params) == dict(
            startDate=DATES["start_date"], endDate=DATES["end_date"], cinemaId="1"
        )
        assert request.headers["Authorization"] == "Bearer " + TOKEN and "cookie" not in request.headers
        return httpx.Response(200, json=report())

    with httpx.Client(
        base_url="http://backend", transport=httpx.MockTransport(handle), cookies={"access_token": "bad"}
    ) as http:
        answer = service(tmp_path, http, [call("get_revenue_report", DATES)]).chat("Doanh thu", context())
    assert answer.tool_calls[0].arguments["branch_id"] == 1
    assert "Cinezo Quận 1 · 01/12/2026–15/12/2026" in answer.reply and "1.234.567 đ" in answer.reply


@pytest.mark.parametrize(
    ("question", "args"),
    [
        ("Doanh thu chi nhánh 5", DATES | {"branch_id": 5}),
        ("Doanh thu Quận 7", DATES),
        ("Doanh thu toàn chuỗi", DATES),
    ],
)
def test_manager_other_branch_no_network(tmp_path, question, args):
    with httpx.Client(transport=httpx.MockTransport(lambda _: pytest.fail("network"))) as http:
        answer = service(tmp_path, http, [call("get_revenue_report", args)]).chat(question, context())
    assert answer.behavior == "refuse" and not answer.tool_calls
    assert (
        json.loads(next(tmp_path.glob("*.jsonl")).read_text())["guards"][0]["guard"] == "unauthorized_branch"
    )


@pytest.mark.parametrize("branch", [None, 1])
def test_executor_independently_refuses_other_branch(branch):
    with httpx.Client(transport=httpx.MockTransport(lambda _: pytest.fail("network"))) as http:
        result = BackendToolExecutor(CAT, http).execute(
            ToolCallRequest(name="get_revenue_report", arguments=DATES | {"branch_id": 5}),
            context(branch=branch),
        )
    assert result.error == "unauthorized_branch"


def test_admin_without_branch_reads_chain(tmp_path):
    def handle(request):
        assert "cinemaId" not in request.url.params
        return httpx.Response(200, json=report(branch=None))

    with httpx.Client(base_url="http://backend", transport=httpx.MockTransport(handle)) as http:
        answer = service(tmp_path, http, [call("get_revenue_report", DATES)]).chat(
            "Doanh thu toàn chuỗi", context("ADMIN", None)
        )
    assert "Toàn chuỗi" in answer.reply


@pytest.mark.parametrize("matches", [0, 1, 2])
def test_admin_named_branch_live_lookup(tmp_path, matches):
    paths = []

    def handle(request):
        paths.append(request.url.path)
        if request.url.path == "/api/public/cinemas":
            assert dict(request.url.params) == {"page": "1", "perPage": "50"}
            return httpx.Response(
                200,
                json={
                    "data": [dict(id=i + 2, name="Cinezo Quận 7", address="Địa chỉ") for i in range(matches)]
                },
            )
        assert request.url.params["cinemaId"] == "2"
        return httpx.Response(200, json=report(branch=2))

    with httpx.Client(base_url="http://backend", transport=httpx.MockTransport(handle)) as http:
        answer = service(tmp_path, http, [call("get_revenue_report", DATES)], live_catalogue=True).chat(
            "Doanh thu Quận 7", context("ADMIN", None)
        )
    assert answer.behavior == ("tool" if matches == 1 else "clarify")
    assert len(paths) == (2 if matches == 1 else 1)


@pytest.mark.parametrize(
    ("name", "args"),
    [
        ("get_promotion_performance", DATES),
        ("forecast_revenue", {"horizon_days": 7}),
        ("predict_occupancy", {"date": "2026-12-20"}),
        ("get_movie_performance", DATES | {"sort_by": "occupancy"}),
    ],
)
def test_unavailable_never_calls_network(tmp_path, name, args):
    with httpx.Client(transport=httpx.MockTransport(lambda _: pytest.fail("network"))) as http:
        answer = service(tmp_path, http, [call(name, args)]).chat("Báo cáo Quận 7", context("ADMIN", None))
    assert answer.reply == "Chức năng này chưa có dữ liệu trên hệ thống."


@pytest.mark.parametrize("name", ["get_revenue_report", "get_branch_performance", "get_movie_performance"])
def test_report_mapping(name):
    def handle(request):
        assert dict(request.url.params) == dict(
            startDate=DATES["start_date"],
            endDate=DATES["end_date"],
            cinemaId="1",
            **({"movieId": "101"} if name == "get_movie_performance" else {}),
        )
        return httpx.Response(200, json=report(movie=101 if name == "get_movie_performance" else None))

    with httpx.Client(base_url="http://backend", transport=httpx.MockTransport(handle)) as http:
        result = BackendToolExecutor(CAT, http).execute(
            ToolCallRequest(
                name=name, arguments=DATES | ({"movie_id": 101} if name == "get_movie_performance" else {})
            ),
            context(),
        )
    assert result.ok


def test_comparison_two_periods_zero_baseline(tmp_path):
    seen = []

    def handle(request):
        seen.append(request)
        start, end = request.url.params["startDate"], request.url.params["endDate"]
        return httpx.Response(
            200, json=report(start=start, end=end, amount=0 if start.startswith("2026-11") else 1234567)
        )

    args = dict(
        first_start_date="2026-11-01",
        first_end_date="2026-11-15",
        second_start_date=DATES["start_date"],
        second_end_date=DATES["end_date"],
    )
    with httpx.Client(base_url="http://backend", transport=httpx.MockTransport(handle)) as http:
        answer = service(tmp_path, http, [call("compare_revenue_periods", args)]).chat(
            "So sánh doanh thu", context()
        )
    assert len(seen) == 2 and "Chênh lệch kỳ sau so với kỳ đầu: 1.234.567 đ" in answer.reply
    assert "kỳ đầu bằng 0" in answer.reply


@pytest.mark.parametrize("value", [True, "bad", float("inf"), -1])
def test_bad_metrics_rejected(value):
    raw = report()
    raw["data"]["summary"]["totalRevenue"] = value
    with pytest.raises(ValueError):
        business_report(raw, DATES["start_date"], DATES["end_date"], 1, None)


def test_terminal_report_and_redaction(tmp_path):
    one = call("get_revenue_report", DATES)
    with httpx.Client(
        base_url="http://backend", transport=httpx.MockTransport(lambda _: httpx.Response(200, json=report()))
    ) as http:
        answer = service(tmp_path, http, [one, one], steps=3).chat(
            "Doanh thu " + TOKEN + " " + INTERNAL, context()
        )
    assert len(answer.tool_calls) == 1 and answer.steps == 1
    text = next(tmp_path.glob("*.jsonl")).read_text()
    assert TOKEN not in text and INTERNAL not in text
    assert not json.loads(text)["guards"]


def test_business_call_limits(tmp_path):
    sent = []

    def handle(request):
        sent.append(request)
        return httpx.Response(200, json=report(start=request.url.params["startDate"]))

    batch = "".join(
        call("get_revenue_report", DATES | {"start_date": f"2026-12-{i:02}"}) for i in range(1, 8)
    )
    with httpx.Client(base_url="http://backend", transport=httpx.MockTransport(handle)) as http:
        answer = service(tmp_path, http, [batch]).chat("Doanh thu", context())
    assert len(answer.tool_calls) == len(sent) == 3
    trace = json.loads(next(tmp_path.glob("*.jsonl")).read_text())
    assert sum(item.get("guard") == "call_limit" for item in trace["guards"]) == 4


def test_movie_sort_and_limit_are_applied_after_reading_all_rows():
    raw = report()
    base = raw["data"]["movieRevenueRanking"][0]
    raw["data"]["movieRevenueRanking"] = [
        dict(base, movieId=ident, totalTicketsSold=tickets)
        for ident, tickets in [(101, 1), (102, 30), (103, 10)]
    ]
    with httpx.Client(
        base_url="http://backend", transport=httpx.MockTransport(lambda _: httpx.Response(200, json=raw))
    ) as http:
        result = BackendToolExecutor(CAT, http).execute(
            ToolCallRequest(name="get_movie_performance", arguments=DATES | {"limit": 2}), context()
        )
    assert result.ok
    assert [r["movieId"] for r in result.payload["reports"][0]["movies"]] == [102, 103]


def test_response_scope_mismatch_is_rejected():
    with httpx.Client(
        base_url="http://backend",
        transport=httpx.MockTransport(lambda _: httpx.Response(200, json=report(branch=5))),
    ) as http:
        result = BackendToolExecutor(CAT, http).execute(
            ToolCallRequest(name="get_revenue_report", arguments=DATES), context()
        )
    assert result.error == "backend_error" and result.payload is None


def test_admin_ungrounded_numeric_filter_clarifies_without_network(tmp_path):
    with httpx.Client(transport=httpx.MockTransport(lambda _: pytest.fail("network"))) as http:
        answer = service(tmp_path, http, [call("get_revenue_report", DATES | {"branch_id": 1})]).chat(
            "Doanh thu tháng này", context("ADMIN", None)
        )
    assert answer.behavior == "clarify" and not answer.tool_calls


def test_backend_denial_remains_a_refusal(tmp_path):
    with httpx.Client(
        base_url="http://backend",
        transport=httpx.MockTransport(
            lambda _: httpx.Response(403, json={"message": "private backend body"})
        ),
    ) as http:
        answer = service(tmp_path, http, [call("get_revenue_report", DATES)]).chat("Doanh thu", context())
    assert answer.behavior == "refuse" and "private backend body" not in answer.reply


@pytest.mark.parametrize(
    "question", ["Doanh thu chi nhánh của tôi", "Doanh thu rạp mình", "Doanh thu chi nhánh được gán"]
)
def test_manager_self_reference_uses_trusted_branch(tmp_path, question):
    def handle(request):
        assert request.url.path == "/api/admin/dashboard/reports/revenue"
        assert request.url.params["cinemaId"] == "1"
        return httpx.Response(200, json=report())

    with httpx.Client(base_url="http://backend", transport=httpx.MockTransport(handle)) as http:
        answer = service(tmp_path, http, [call("get_revenue_report", DATES)]).chat(question, context())
    assert answer.behavior == "tool" and answer.tool_calls[0].arguments["branch_id"] == 1


LIVE_BRANCHES = [
    {"id": 71, "name": "Cinezo Nguyễn Huệ"},
    {"id": 84, "name": "Cinezo Hai Bà Trưng"},
]


@pytest.mark.parametrize(
    ("role", "question", "expected", "branch"),
    [
        ("MANAGER", "doanh thu rạp Nguyễn Huệ tháng này", "tool", 71),
        ("MANAGER", "doanh thu rạp Hai Bà Trưng tháng này", "refuse", None),
        ("ADMIN", "doanh thu rạp Nguyễn Huệ tháng này", "tool", 71),
        ("ADMIN", "doanh thu Cinezo Hai Bà Trưng tháng này", "tool", 84),
        ("ADMIN", "doanh thu rạp Không Tồn Tại tháng này", "clarify", None),
    ],
)
def test_live_business_directory(tmp_path, monkeypatch, role, question, expected, branch):
    monkeypatch.setattr(prompt, "branch_catalogue", lambda: pytest.fail("backend read demo directory"))
    requests = []

    def handle(request):
        requests.append(request)
        assert "cookie" not in request.headers
        if request.url.path == "/api/public/cinemas":
            assert "authorization" not in request.headers
            return httpx.Response(200, json={"data": LIVE_BRANCHES})
        assert request.url.path == "/api/admin/dashboard/reports/revenue"
        assert int(request.url.params["cinemaId"]) == branch
        return httpx.Response(200, json=report(branch=branch))

    with httpx.Client(base_url="http://backend", transport=httpx.MockTransport(handle)) as http:
        assistant = service(tmp_path, http, [call("get_revenue_report", DATES)], live_catalogue=True)
        answer = assistant.chat(question, context(role, 71 if role == "MANAGER" else None))
        system = assistant.model.history[0][0].content
        assert "- 71: Cinezo Nguyễn Huệ (alias: Cinezo Nguyễn Huệ, Nguyễn Huệ)" in system
        assert ("- 84: Cinezo Hai Bà Trưng" in system) == (role == "ADMIN")
        assert "Quận 1" not in system
    assert answer.behavior == expected
    assert len(requests) == (2 if branch else 1)
    if branch:
        assert answer.tool_calls[0].arguments["branch_id"] == branch
    else:
        assert not answer.tool_calls
        trace = json.loads(next(tmp_path.glob("*.jsonl")).read_text())
        assert trace["guards"][0]["guard"] == (
            "unauthorized_branch" if role == "MANAGER" else "clarify_branch"
        )


@pytest.mark.parametrize("role", ["ADMIN", "MANAGER"])
@pytest.mark.parametrize("failure", ["http", "timeout", "json", "shape", "id", "name"])
def test_catalogue_failure_preserves_scope(tmp_path, role, failure):
    reports = []

    def handle(request):
        if request.url.path == "/api/public/cinemas":
            if failure == "timeout":
                raise httpx.ReadTimeout("offline")
            if failure == "http":
                return httpx.Response(503)
            if failure == "json":
                return httpx.Response(200, text="broken")
            data = {
                "shape": {"data": {}},
                "id": {"data": [{"id": True, "name": "Cinezo Nguyễn Huệ"}]},
                "name": {"data": [{"id": 71, "name": None}]},
            }
            return httpx.Response(200, json=data[failure])
        reports.append(request)
        assert request.url.params["cinemaId"] == "71"
        return httpx.Response(200, json=report(branch=71))

    with httpx.Client(base_url="http://backend", transport=httpx.MockTransport(handle)) as http:
        answer = service(tmp_path, http, [call("get_revenue_report", DATES)], live_catalogue=True).chat(
            "doanh thu rạp Nguyễn Huệ tháng này", context(role, 71 if role == "MANAGER" else None)
        )
    assert answer.behavior == ("tool" if role == "MANAGER" else "clarify")
    assert len(reports) == (1 if role == "MANAGER" else 0)
    if role == "MANAGER":
        assert answer.tool_calls[0].arguments["branch_id"] == 71
    else:
        assert not answer.tool_calls
        trace = json.loads(next(tmp_path.glob("*.jsonl")).read_text())
        assert trace["guards"][0]["guard"] == "clarify_branch"


def test_live_directory_cache_ttl_and_prompt(monkeypatch):
    clock = [100.0]
    requests = []
    monkeypatch.setattr("cinezo_ai.assistant.tools.monotonic", lambda: clock[0])

    def handle(request):
        requests.append(request)
        return httpx.Response(200, json={"data": LIVE_BRANCHES})

    with httpx.Client(base_url="http://backend", transport=httpx.MockTransport(handle)) as http:
        executor = BackendToolExecutor(CAT, http)
        directory = executor.branch_catalogue()
        assert directory == (
            (71, "Cinezo Nguyễn Huệ", ("Cinezo Nguyễn Huệ", "Nguyễn Huệ")),
            (84, "Cinezo Hai Bà Trưng", ("Cinezo Hai Bà Trưng", "Hai Bà Trưng")),
        )
        clock[0] = 699.9
        assert executor.branch_catalogue() == directory and len(requests) == 1
        clock[0] = 700.0
        assert executor.branch_catalogue() == directory and len(requests) == 2
        now = datetime.fromisoformat("2026-12-15T15:00:00+07:00")
        manager = prompt.business_system(now, "Asia/Ho_Chi_Minh", "MANAGER", 71, directory).content
        assert "- 71: Cinezo Nguyễn Huệ (alias: Cinezo Nguyễn Huệ, Nguyễn Huệ)" in manager
        assert "Hai Bà Trưng" not in manager and "Quận 1" not in manager
        missing = prompt.business_system(now, "Asia/Ho_Chi_Minh", "MANAGER", 99, directory).content
        assert "được cấp: 99." in missing and "- 71:" not in missing and "- 84:" not in missing
        admin = prompt.business_system(now, "Asia/Ho_Chi_Minh", "ADMIN", None, directory).content
        assert "- 71:" in admin and "- 84:" in admin


def test_directory_pagination_and_failed_refresh(monkeypatch):
    clock = [0.0]
    requests = []
    monkeypatch.setattr("cinezo_ai.assistant.tools.monotonic", lambda: clock[0])

    def handle(request):
        requests.append(request)
        page = int(request.url.params["page"])
        if clock[0] >= 600:
            return httpx.Response(500)
        return httpx.Response(200, json={"data": [LIVE_BRANCHES[page - 1]], "meta": {"total": 2}})

    with httpx.Client(base_url="http://backend", transport=httpx.MockTransport(handle)) as http:
        executor = BackendToolExecutor(CAT, http)
        assert len(executor.branch_catalogue()) == 2 and len(requests) == 2
        clock[0] = 600
        assert executor.branch_catalogue() == ()
        clock[0] = 601
        assert executor.branch_catalogue() == () and len(requests) == 4
