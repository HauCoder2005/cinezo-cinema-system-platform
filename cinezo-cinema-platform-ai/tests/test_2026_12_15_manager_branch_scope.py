import json

import httpx
import pytest
from test_2026_12_15_assistant_business import DATES, context, report, service
from test_2026_12_15_assistant_service import call


@pytest.fixture(autouse=True)
def fixed_model_dates(monkeypatch):
    """These cases use fixed model dates; period correction has its own tests."""
    monkeypatch.setattr("cinezo_ai.assistant.routing.plain_period", lambda *_: None)


@pytest.mark.parametrize(
    ("question", "model_branch", "catalogue_error", "allowed"),
    [
        ("Doanh thu chi nhánh tôi tháng này", 1, False, True),
        ("doanh thu chi nhánh chúng tôi tuần này", None, False, True),
        ("rạp nhà mình hôm qua bán bao nhiêu vé", None, False, True),
        ("doanh thu chi nhánh này tháng trước", None, False, True),
        ("doanh thu Nguyễn Huệ tháng này", None, False, True),
        ("doanh thu Hai Bà Trưng tháng này", None, False, False),
        ("doanh thu toàn chuỗi", None, False, False),
        ("doanh thu toàn hệ thống", None, False, False),
        ("Doanh thu chi nhánh tôi tháng này", 2, False, False),
        ("Doanh thu chi nhánh tôi tháng này", None, True, True),
        ("doanh thu chi nhánh không khớp danh mục", None, False, True),
    ],
)
def test_manager_always_uses_trusted_branch_or_refuses(
    tmp_path, question, model_branch, catalogue_error, allowed
):
    requests = []

    def handle(request):
        requests.append(request)
        if request.url.path == "/api/public/cinemas":
            return (
                httpx.Response(503)
                if catalogue_error
                else httpx.Response(
                    200,
                    json={
                        "data": [
                            {"id": 1, "name": "Cinezo Nguyễn Huệ"},
                            {"id": 2, "name": "Cinezo Hai Bà Trưng"},
                        ]
                    },
                )
            )
        assert allowed
        assert request.url.path == "/api/admin/dashboard/reports/revenue"
        assert dict(request.url.params) == dict(
            startDate=DATES["start_date"], endDate=DATES["end_date"], cinemaId="1"
        )
        return httpx.Response(200, json=report(branch=1))

    args = DATES | ({"branch_id": model_branch} if model_branch is not None else {})
    with httpx.Client(base_url="http://backend", transport=httpx.MockTransport(handle)) as http:
        assistant = service(tmp_path, http, [call("get_revenue_report", args)], live_catalogue=True)
        answer = assistant.chat(question, context("MANAGER", 1))
    assert len(requests) == (2 if allowed else 1)
    trace = json.loads(next(tmp_path.glob("*.jsonl")).read_text())
    assert all(event.get("guard") != "clarify_branch" for event in trace["guards"])
    if allowed:
        assert answer.behavior == "tool"
        assert answer.tool_calls[0].arguments["branch_id"] == 1
    else:
        assert answer.behavior == "refuse" and not answer.tool_calls
        assert trace["guards"][0]["guard"] == "unauthorized_branch"
