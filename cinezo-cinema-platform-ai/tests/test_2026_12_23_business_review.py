import json
import re
from datetime import date
from types import SimpleNamespace
from unittest.mock import Mock

import httpx
import pytest
from test_2026_12_15_assistant_service import CAT
from test_2026_12_23_business_capabilities import MANAGER, NOW, TEMPLATES, brief

from cinezo_ai.assistant import routing
from cinezo_ai.assistant.business_mock import payload
from cinezo_ai.assistant.business_render import percent, render
from cinezo_ai.assistant.business_routes import execute
from cinezo_ai.assistant.marketing import DraftRequest, checked, generate, prompt
from cinezo_ai.assistant.settings import Settings
from cinezo_ai.assistant.tools import BackendToolExecutor
from cinezo_ai.assistant.tools.marketing.schemas import Brief
from cinezo_ai.llm import ToolCallRequest
from cinezo_ai.mock_tools import ToolResult

QUESTIONS = [
    ("Viết bài đăng Facebook cho phim Avatar 2", "draft_marketing_copy"),
    ("Viết caption cho phim Avatar 2", "draft_marketing_copy"),
    ("Viết nội dung poster cho phim Avatar 2", "draft_marketing_copy"),
    ("Làm poster phim Avatar 2", "draft_marketing_copy"),
    ("Soạn tin nhắn SMS quảng bá phim Avatar 2", "draft_marketing_copy"),
    ("Nên khuyến mãi khung giờ nào?", "suggest_promotions"),
    ("Khung giờ nào vắng khách?", "get_low_occupancy_showtimes"),
    ("Suất nào ít khách nhất?", "get_low_occupancy_showtimes"),
    ("Suất chiếu nào nên bỏ bớt?", "recommend_showtime_changes"),
    ("Bắp nước bán được bao nhiêu?", "get_concession_performance"),
    ("Combo nào bán chạy nhất?", "get_concession_performance"),
]


@pytest.mark.parametrize("question,name", QUESTIONS)
def test_verb_object_routes_and_longest_title(question, name):
    assert routing.business_route(question) == name
    executor = SimpleNamespace(
        branch_catalogue=lambda: (),
        movie_catalogue=lambda: ((1, "Avatar"), (2, "Avatar 2"), (3, "Mai")),
        execute=lambda c, _: ToolResult(name=c.name, ok=False, error="timeout"),
    )
    reply, behavior, calls, _ = execute(name, question, MANAGER, executor, NOW, TEMPLATES)
    assert behavior == "chat" and len(calls) == 1 and "thời gian" in reply
    if name == "draft_marketing_copy":
        assert calls[0].arguments["movie_id"] == 2
        assert calls[0].arguments["channel"] == (
            "sms" if "SMS" in question else "poster" if "poster" in question else "facebook"
        )


@pytest.mark.parametrize(
    "question",
    [
        "Doanh thu vé tháng này",
        "Tra đơn BK00000001",
        "Phim Mai có suất chiếu nào tối nay?",
        "Suất 12 còn bao nhiêu ghế?",
        "Giá vé bao nhiêu?",
        "Rạp mình chiếu phim gì?",
    ],
)
def test_existing_routes_are_not_captured(question):
    assert routing.business_route(question) is None


@pytest.mark.parametrize(
    "question,expected",
    [
        ("tháng trước", ("2026-11-01", "2026-11-30")),
        ("tháng 2", ("2026-02-01", "2026-02-28")),
        ("tháng 12/2025", ("2025-12-01", "2025-12-31")),
        ("quý này", ("2026-10-01", "2026-12-23")),
        ("quý trước", ("2026-07-01", "2026-09-30")),
        ("2 tuần qua", ("2026-12-10", "2026-12-23")),
        ("2 tháng qua", ("2026-10-24", "2026-12-23")),
    ],
)
def test_periods(question, expected):
    assert routing.date_window(question, date(2026, 12, 23)) == expected


@pytest.mark.parametrize(
    "question",
    [
        "năm nay",
        "14 tuần qua",
        "4 tháng qua",
        "quý sau",
        "tháng thứ mười ba",
        "90 ngày sau",
        "dịp Giáng sinh",
        "6 tháng gần đây",
    ],
)
def test_unknown_or_long_period_clarifies_without_tool(question):
    executor = SimpleNamespace(branch_catalogue=lambda: (), execute=Mock())
    _, behavior, calls, _ = execute(
        "get_concession_performance", "Bắp nước bán bao nhiêu " + question, MANAGER, executor, NOW, TEMPLATES
    )
    assert behavior == "clarify" and not calls
    executor.execute.assert_not_called()


def test_most_recent_past_month_and_year_to_date_boundary():
    assert routing.date_window("tháng 11", date(2026, 2, 23)) == ("2025-11-01", "2025-11-30")
    assert routing.date_window("năm nay", date(2026, 3, 1)) == ("2026-01-01", "2026-03-01")


def test_date_words_are_not_movie_titles_and_ambiguity_is_real():
    movies = ((1, "Avatar"), (2, "Avatar 2"), (3, "Mai"), (4, "Dune"))
    assert routing.movie_matches("Viết caption Avatar 2 ngày mai", movies) == [(2, "Avatar 2")]
    assert routing.movie_matches("Viết caption ngày mai", movies) == []
    assert routing.movie_matches("Viết caption phim Mai ngày mai", movies) == [(3, "Mai")]
    assert len(routing.movie_matches("Viết caption Avatar và Dune", movies)) == 2


def test_catalogue_suggestions_only_include_live_active_titles():
    rows = [dict(id=1, title="Ended", status="ENDED")] + [
        dict(id=i, title=f"Phim {i}", status="NOW_SHOWING") for i in range(2, 9)
    ]
    with httpx.Client(
        base_url="http://backend",
        transport=httpx.MockTransport(lambda _: httpx.Response(200, json={"data": rows})),
    ) as http:
        executor = BackendToolExecutor(CAT, http)
        executor.branch_catalogue = lambda: ()
        reply, behavior, calls, _ = execute(
            "draft_marketing_copy", "Viết caption", MANAGER, executor, NOW, TEMPLATES
        )
    assert behavior == "clarify" and not calls and "Ended" not in reply
    assert all(f"Phim {i}" in reply for i in range(2, 7)) and "Phim 7" not in reply


def draft_request(channel="sms"):
    data = brief()
    data.update(tickets=4321, netRevenue=15234567.0, bestWindows=[])
    return DraftRequest(brief=Brief.model_validate(data), channel=channel)


def test_public_prompt_has_no_internal_metrics():
    text = prompt(draft_request())
    for forbidden in (
        "tickets",
        "netRevenue",
        "bestWindows",
        "upcomingShowtimes",
        "cinemaId",
        "startDate",
        "4321",
        "15234567",
    ):
        assert forbidden not in text
    assert "Phim A" in text and "duration" in text and "activePromotions" in text


@pytest.mark.parametrize(
    "text",
    [
        "Cùng bạn bè khám phá câu chuyện gia đình qua Phim A tại Cinezo. Xem lịch chiếu nhé!",
        "Hẹn nhau ở Cinezo, cùng thưởng thức Phim A và sẻ chia những khoảnh khắc điện ảnh.",
    ],
)
def test_natural_copy_is_allowed(text):
    assert checked(json.dumps({"text": text}), draft_request())["text"] == text


@pytest.mark.parametrize(
    "text",
    [
        "Giảm 40% cho Phim A",
        "Phim A khởi chiếu ngày 24/12/2026",
        "Phim A đoạt giải Oscar",
        "Phim A bán 4321 vé",
        "Doanh thu 15234567 đ",
        "Mã FREEALL",
        "https://fake.test",
        "Liên hệ 0901234567",
        "hello@example.test",
        "Bom tấn hay nhất năm",
    ],
)
def test_invented_facts_and_internal_figures_rejected(text):
    with pytest.raises(ValueError):
        checked(json.dumps({"text": text}), draft_request())


def test_bounded_retry_with_reasons_then_template_and_model_source():
    prompts = []

    def invalid(text, **kwargs):
        prompts.append(text)
        assert kwargs["max_tokens"] == 128
        return '{"text":"Giảm 80%"}'

    result = generate(draft_request(), SimpleNamespace(marketing=invalid))
    assert result["source"] == "template" and len(prompts) == 3
    assert "invented discount" in prompts[-1] and "80%" not in prompts[-1]
    model = SimpleNamespace(marketing=lambda *a, **k: '{"text":"Cùng khám phá Phim A tại Cinezo nhé!"}')
    assert generate(draft_request(), model)["source"] == "model"


def test_draft_timeout_is_separate_and_below_backend_timeout():
    seen = []

    def handle(request):
        seen.append(request)
        raise httpx.ReadTimeout("test", request=request)

    with httpx.Client(base_url="http://backend", timeout=8, transport=httpx.MockTransport(handle)) as http:
        executor = BackendToolExecutor(CAT, http)
        result = executor.execute(
            ToolCallRequest(name="draft_marketing_copy", arguments=dict(movie_id=10, channel="sms")), MANAGER
        )
        assert result.error == "timeout" and seen[0].extensions["timeout"]["read"] == 120
        executor.execute(
            ToolCallRequest(
                name="get_concession_performance",
                arguments=dict(start_date="2026-12-01", end_date="2026-12-10"),
            ),
            MANAGER,
        )
        assert seen[-1].extensions["timeout"]["read"] == 8
    assert Settings(internal_token="test").draft_timeout_s == 120


def test_rendered_replies_use_vietnamese_labels_units_and_date_ranges():
    window = dict(
        movieId=10,
        title="Phim A",
        weekday=3,
        timeSlot="AFTERNOON",
        showtimes=8,
        capacity=200,
        tickets=80,
        avgOccupancy=0.4,
        lowSamples=3,
        highSamples=2,
    )
    cases = []
    for name, args in [
        ("forecast_revenue", {"horizon_days": 1}),
        ("predict_occupancy", {"date": "2026-12-24"}),
        ("get_promotion_performance", {}),
        ("get_concession_performance", {}),
    ]:
        data = payload(name, args | dict(branch_id=1, start_date="2026-12-01", end_date="2026-12-14"))
        if name == "get_concession_performance":
            data.update(revenue=15234567.0, attachRate=0.4, revenueBasis="GROSS_CONCESSION_LINES")
        cases.append((name, data))
    cases += [
        ("get_low_occupancy_showtimes", dict(startDate="2026-12-01", endDate="2026-12-14", items=[window])),
        (
            "recommend_showtime_changes",
            dict(
                weeks=8,
                items=[
                    dict(
                        action="REDUCE_OR_MERGE",
                        reasonKey="PERSISTENT_LOW",
                        confidence="HIGH",
                        evidence=window,
                        discountLowPercent=None,
                    )
                ],
                promotionEffect=None,
            ),
        ),
        ("get_marketing_brief", brief()),
    ]
    rendered = [render(ToolResult(name=n, ok=True, payload=d), TEMPLATES) for n, d in cases]
    assert any("15.234.567 đ" in text and "40%" in text for text in rendered)
    for text in rendered:
        assert re.search(r"\d{2}/\d{2}/\d{4}–\d{2}/\d{2}/\d{4}", text)
        for forbidden in (
            "AFTERNOON",
            "HIGH",
            "LOW",
            "PERSISTENT",
            "NET_ORDER",
            "same_weekday",
            "0.4",
            "15234567.0",
        ):
            assert forbidden not in text
    assert percent(0.4) == "40%"


def test_public_status_policy_and_draft_rendering_has_no_raw_enums():
    from cinezo_ai.assistant.marketing import fallback
    from cinezo_ai.assistant.orchestrator import describe

    request = draft_request()
    results = [
        ToolResult(
            name="get_trending_movies",
            ok=True,
            payload={"data": [dict(rank=1, movieId=10, title="Phim A", poster=None, status="NOW_SHOWING")]},
        ),
        ToolResult(
            name="search_policy",
            ok=True,
            payload=dict(status="DRAFT", version="v1", text="Không được công bố"),
        ),
        ToolResult(
            name="draft_marketing_copy",
            ok=True,
            payload=dict(brief=brief(), drafts=fallback(request), source="template"),
        ),
    ]
    replies = [describe(r, TEMPLATES, "", NOW) for r in results]
    assert "chưa được công bố" in replies[1] and "Không được công bố" not in replies[1]
    assert "Nguồn: mẫu dữ kiện" in replies[2]
    for reply in replies:
        assert all(
            label not in reply for label in ("NOW_SHOWING", "DRAFT", "APPROVED", "template", "netRevenue")
        )


def test_scope_and_unknown_period_do_not_silently_use_default():
    executor = SimpleNamespace(
        branch_catalogue=lambda: (),
        movie_catalogue=lambda: ((1, "Năm Tháng"),),
        execute=lambda c, _: ToolResult(name=c.name, ok=False, error="timeout"),
    )
    _, _, calls, _ = execute("get_marketing_brief", "brief phim Nam Thang", MANAGER, executor, NOW, TEMPLATES)
    assert calls and calls[0].arguments["start_date"] == "2026-12-10"


def test_public_policy_whitelist_never_passes_draft_text_to_model():
    from cinezo_ai.assistant.tools.policies.schemas import Policy

    data = Policy.model_validate(dict(version="v1", topic="other", status="DRAFT", text="Unpublished draft"))
    assert data.text is None
    with pytest.raises(ValueError):
        Policy.model_validate(dict(version="v1", topic="other", status="APPROVED"))


def test_a_title_named_ngay_mai_is_distinct_from_a_date_expression():
    titles = ((1, "Mai"), (2, "Ngày Mai"))
    assert routing.movie_matches("Làm poster phim Ngày Mai", titles) == [(2, "Ngày Mai")]
    assert routing.movie_matches("Làm poster ngày mai", titles) == []


@pytest.mark.parametrize(
    "text", ["Giảm năm mươi phần trăm cho X", "Ưu đãi một triệu đồng", "Truy cập fake.test/deal nhé"]
)
def test_spelled_out_financial_figures_and_bare_urls_do_not_bypass_guard(text):
    with pytest.raises(ValueError):
        checked(json.dumps({"text": text}), draft_request())


def test_period_clarification_replaces_old_invalid_range(tmp_path):
    from test_2026_12_15_assistant_service import Fake

    from cinezo_ai.assistant.app import Request, create_app
    from cinezo_ai.assistant.orchestrator import Assistant

    seen = []

    def handle(req):
        if req.url.path.endswith("cinemas"):
            return httpx.Response(200, json={"data": []})
        seen.append(req)
        data = payload(
            "get_concession_performance", dict(branch_id=1, start_date="2026-12-01", end_date="2026-12-20")
        )
        return httpx.Response(200, json={"data": data})

    with httpx.Client(base_url="http://backend", transport=httpx.MockTransport(handle)) as http:
        assistant = Assistant(
            Settings(internal_token="test", trace_dir=tmp_path), Fake([]), BackendToolExecutor(CAT, http)
        )
        endpoint = next(r.endpoint for r in create_app(assistant).routes if r.path == "/v1/chat")
        result = endpoint(
            Request(
                agent="business",
                role="MANAGER",
                user_id_present=True,
                branch_id=1,
                access_token="test",
                messages=[
                    dict(role="user", content="Bắp nước bán bao nhiêu từ 2026-12-20 đến 2026-12-01"),
                    dict(role="assistant", content=TEMPLATES["clarify_report_period"]),
                    dict(role="user", content="từ 2026-12-01 đến 2026-12-20"),
                ],
            )
        )
    assert result.behavior == "tool" and len(seen) == 1
    assert seen[0].url.params["endDate"] == "2026-12-20"
