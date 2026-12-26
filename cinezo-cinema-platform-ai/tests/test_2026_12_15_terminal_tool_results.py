import json

import httpx
import pytest
from test_2026_12_15_assistant_business import DATES, context, report, service
from test_2026_12_15_assistant_service import call
from test_2026_12_15_assistant_service import service as customer_service

from cinezo_ai.assistant.tools import Context


@pytest.fixture(autouse=True)
def fixed_model_dates(monkeypatch):
    """These cases use fixed model dates; period correction has its own tests."""
    monkeypatch.setattr("cinezo_ai.assistant.routing.plain_period", lambda *_: None)


@pytest.mark.parametrize(
    "tool",
    ["get_revenue_report", "compare_revenue_periods", "get_branch_performance", "get_movie_performance"],
)
def test_business_report_is_final_even_with_zero_metrics(tmp_path, tool):
    requests = []

    def handle(request):
        requests.append(request)
        start, end = request.url.params["startDate"], request.url.params["endDate"]
        raw = report(branch=1, start=start, end=end, amount=0)
        data = raw["data"]
        for row in [data["summary"], *data["cinemaRevenueRanking"], *data["movieRevenueRanking"]]:
            row.update(totalRevenue=0, totalTicketsSold=0, totalPaidBookings=0)
        data["cinemaRevenueRanking"][0]["cinemaName"] = "Cinezo Nguyễn Huệ"
        return httpx.Response(200, json=raw)

    args = DATES | {"branch_id": 1}
    if tool == "compare_revenue_periods":
        args = dict(
            first_start_date="2026-11-01",
            first_end_date="2026-11-15",
            second_start_date=DATES["start_date"],
            second_end_date=DATES["end_date"],
            branch_id=1,
        )
    with httpx.Client(base_url="http://backend", transport=httpx.MockTransport(handle)) as http:
        assistant = service(
            tmp_path, http, [call(tool, args), '{"behavior":"clarify","missing_slots":["metric"]}'], steps=3
        )
        answer = assistant.chat("Doanh thu chi nhánh tôi tháng này", context())
    assert len(assistant.model.history) == answer.steps == 1
    assert answer.behavior == "tool" and len(answer.tool_calls) == 1
    assert len(requests) == (2 if tool == "compare_revenue_periods" else 1)
    for fragment in [
        "Cinezo Nguyễn Huệ",
        "01/12/2026",
        "15/12/2026",
        "0 đ",
        "vé đã bán: 0",
        "đơn đã thanh toán: 0",
        "Chưa phát sinh doanh thu trong khoảng này.",
    ]:
        assert fragment in answer.reply
    assert "chỉ số" not in answer.reply


@pytest.mark.parametrize(
    "late",
    [
        {"behavior": "clarify", "missing_slots": ["date"]},
        {"behavior": "refuse", "refuse_reason": "no_results"},
        {"behavior": "clarify", "missing_slots": ["confirmation"]},
    ],
)
def test_customer_keeps_success_before_late_model_behavior(tmp_path, late):
    assistant = customer_service(
        tmp_path, [call("search_movies", {"status": "NOW_SHOWING"}), json.dumps(late)]
    )
    answer = assistant.chat("Phim hành động nào đang chiếu?", Context("CLIENT", False))
    assert "đang chiếu" in answer.reply and answer.behavior == "tool"
    assert len(assistant.model.history) == 2
    trace = json.loads(next(tmp_path.glob("*.jsonl")).read_text())
    assert trace["guards"][-1]["guard"] == "ignored_late_behavior"


def test_clarify_before_any_result_still_used(tmp_path):
    assistant = customer_service(tmp_path, ['{"behavior":"clarify","missing_slots":["date"]}'])
    answer = assistant.chat("Rạp Nguyễn Huệ chiếu gì?", Context("CLIENT", False))
    assert answer.reply == "Bạn muốn tra cứu ngày nào?" and answer.behavior == "clarify"
    trace = json.loads(next(tmp_path.glob("*.jsonl")).read_text())
    assert not trace["guards"]


def test_empty_ok_result_does_not_suppress_model_clarify(tmp_path):
    from cinezo_ai.mock_tools import ToolResult

    assistant = customer_service(
        tmp_path,
        [
            call("search_movies", {"status": "NOW_SHOWING"}),
            '{"behavior":"clarify","missing_slots":["movie"]}',
        ],
    )
    assistant.executor.execute = lambda *_: ToolResult(name="search_movies", ok=True, payload={"data": []})
    answer = assistant.chat("Phim hành động nào đang chiếu?", Context("CLIENT", False))
    assert answer.reply == "Bạn muốn tìm phim nào?" and answer.behavior == "clarify"
    trace = json.loads(next(tmp_path.glob("*.jsonl")).read_text())
    assert not trace["guards"]


@pytest.mark.parametrize("tool", ["get_revenue_report", "get_promotion_performance"])
def test_business_denied_or_unavailable_does_not_call_model_again(tmp_path, tool):
    with httpx.Client(
        base_url="http://backend", transport=httpx.MockTransport(lambda _: httpx.Response(403))
    ) as http:
        assistant = service(
            tmp_path, http, [call(tool, DATES), '{"behavior":"clarify","missing_slots":["metric"]}'], steps=3
        )
        answer = assistant.chat("Doanh thu chi nhánh tôi tháng này", context())
    assert answer.steps == len(assistant.model.history) == 1
    assert answer.behavior == "refuse" and "quyền truy cập" in answer.reply
