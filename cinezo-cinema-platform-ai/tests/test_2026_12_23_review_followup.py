"""Regressions found in review: image contents, compound words in routing, promo-code prose."""

import json
import re
from datetime import date, datetime
from pathlib import Path
from zoneinfo import ZoneInfo

import pytest

from cinezo_ai.assistant import app, marketing, routing
from cinezo_ai.assistant.guards import movie_listing_status
from cinezo_ai.assistant.settings import Settings

ROOT = Path(__file__).resolve().parents[1]


def test_manifest_only_lists_files_copied_into_the_gpu_image() -> None:
    release = json.loads((ROOT / "deploy/2026-12-18-release-rc9.json").read_text())
    copied = [
        source
        for line in (ROOT / "deploy/Dockerfile.gpu").read_text().splitlines()
        if line.startswith("COPY") and "--from" not in line
        for source in line.split()[1:-1]
        if not source.startswith("--")
    ]
    missing = [
        path
        for path in release["source_sha256"]
        if not any(path == s or path.startswith(s + "/") or Path(path).match(s) for s in copied)
    ]
    assert missing == []


@pytest.mark.parametrize(
    "question",
    [
        "Hiệu suất chi nhánh tháng này tăng hay giảm?",
        "Công suất phòng tuần này có tăng không?",
        "Tối nay nên xem suất nào?",
        "Khách nên đặt suất nào còn ghế đôi?",
        "Combo bắp nước giá bao nhiêu?",
        "Doanh thu tháng này tăng hay giảm so với tháng trước?",
    ],
)
def test_existing_questions_keep_their_route(question: str) -> None:
    assert routing.business_route(question) is None


@pytest.mark.parametrize(
    ("question", "tool"),
    [
        ("Suất chiếu nào nên bỏ bớt?", "recommend_showtime_changes"),
        ("Viết sms cho phim X", "draft_marketing_copy"),
        ("Viết content quảng bá phim X", "draft_marketing_copy"),
        ("Hôm nay bán bao nhiêu combo?", "get_concession_performance"),
        ("Bán bao nhiêu combo hôm nay?", "get_concession_performance"),
    ],
)
def test_new_routes(question: str, tool: str) -> None:
    assert routing.business_route(question) == tool


def body() -> marketing.DraftRequest:
    brief = {
        "cinemaId": 1,
        "startDate": "2026-12-10",
        "endDate": "2026-12-23",
        "movie": {
            "movieId": 3,
            "title": "Avatar 2",
            "genres": "Khoa học viễn tưởng",
            "duration": 192,
            "rating": "T13",
            "synopsis": "Gia đình rời rừng ra biển.",
            "releaseDate": "2026-12-01",
            "status": "NOW_SHOWING",
        },
        "tickets": 80,
        "netRevenue": 5000000.0,
        "bestWindows": [],
        "activePromotions": [
            {
                "code": "DEMO10",
                "description": "Giảm 10% vé tối thứ ba",
                "discountType": "PERCENT",
                "discountValue": 10.0,
            }
        ],
        "upcomingShowtimes": 3,
    }
    if "revenueBasis" in marketing.Brief.model_fields:
        brief["revenueBasis"] = "NET_ORDER_INCLUDING_CONCESSIONS"
    return marketing.DraftRequest.model_validate({"brief": brief, "channel": "sms"})


@pytest.mark.parametrize(
    "text",
    ["Dùng mã giảm giá DEMO10 để giảm 10% khi xem Avatar 2!", "Nhận voucher ưu đãi khi xem Avatar 2"],
)
def test_real_promotions_read_naturally(text: str) -> None:
    assert marketing.checked(json.dumps({"text": text}, ensure_ascii=False), body())["text"] == text


@pytest.mark.parametrize("text", ["Nhập mã giảm giá HOT50 xem Avatar 2", "Avatar 2 chỉ 45.000đ!"])
def test_invented_codes_and_prices_are_rejected(text: str) -> None:
    assert re.search(r"\d", text)
    with pytest.raises(ValueError):
        marketing.checked(json.dumps({"text": text}, ensure_ascii=False), body())


@pytest.mark.parametrize(
    ("question", "status"),
    [
        ("Phim nào đang chiếu?", "NOW_SHOWING"),
        ("Phim gì đang chiếu hôm nay?", "NOW_SHOWING"),
        ("Có phim nào sắp chiếu không?", "COMING_SOON"),
        ("Phim nào đang chiếu ở Quận 7?", None),
        ("Rạp Nguyễn Huệ có phim nào đang chiếu?", None),
        ("Phim nào đang chiếu tối nay?", None),
        ("Tối nay có suất chiếu nào không?", None),
    ],
)
def test_movie_listing_status(question: str, status: str | None) -> None:
    assert movie_listing_status(question) == status


def test_listing_question_never_reaches_the_model(tmp_path: Path) -> None:
    from test_2026_12_15_customer_conversation import USER, service

    assistant = service(tmp_path, [])
    answer = assistant.chat("Phim nào đang chiếu?", USER)
    assert [(c.name, c.arguments) for c in answer.tool_calls] == [
        ("search_movies", {"status": "NOW_SHOWING"})
    ]
    assert answer.steps == 0 and not assistant.model.history
    assert answer.behavior == "tool" and "đang chiếu" in answer.reply


def test_late_ungrounded_cinema_keeps_the_answer_already_found(tmp_path: Path) -> None:
    from test_2026_12_15_customer_conversation import USER, call, service

    found = call("search_movies", {"status": "NOW_SHOWING"})
    assistant = service(tmp_path, [found, call("search_cinemas", {"search": "Gò Vấp"})])
    answer = assistant.chat("Phim hành động nào đang chiếu?", USER)
    assert "chi nhánh nào" not in answer.reply and "đang chiếu" in answer.reply


def test_warm_up_uses_the_real_customer_prompt() -> None:
    seen: list[tuple[list[str], int]] = []

    class Client:
        def chat(self, messages, tools):
            seen.append(([m.role for m in messages], len(tools)))

    app.warm_up(Client(), Settings(internal_token="internal"))  # type: ignore[arg-type]
    assert seen == [(["system", "user"], 9)]


def test_slow_model_is_not_retried_past_the_draft_timeout(monkeypatch: pytest.MonkeyPatch) -> None:
    clock = iter([0.0, 90.0])
    monkeypatch.setattr(marketing, "perf_counter", lambda: next(clock))
    calls: list[str] = []

    class Model:
        def marketing(self, content: str, *, max_tokens: int, prefix: str) -> str:
            calls.append(content)
            return "not json"

    assert marketing.generate(body(), Model())["source"] == "template" and len(calls) == 1


def draft_body(channel: str) -> marketing.DraftRequest:
    return body().model_copy(update={"channel": channel})


@pytest.mark.parametrize(
    "text",
    ["Avatar 2 đưa bạn về bạn bè, về bản làng ven biển", "Avatar 2: chạy về nhà trong đêm ngắn ngủi"],
)
def test_accents_separate_ordinary_words_from_claims(text: str) -> None:
    assert marketing.checked(json.dumps({"text": text}, ensure_ascii=False), body())["text"] == text


@pytest.mark.parametrize(
    "text", ["Avatar 2 cháy vé", "Avatar 2 chay ve", "Avatar 2 hay nhat nam", "80 vé bán ra"]
)
def test_claims_are_rejected_with_or_without_accents(text: str) -> None:
    with pytest.raises(ValueError):
        marketing.checked(json.dumps({"text": text}, ensure_ascii=False), body())


def test_facebook_hashtags_come_from_facts_and_code_fence_is_accepted() -> None:
    draft = {
        "headline": "Avatar 2",
        "tagline": "Ra biển lớn",
        "body": "Gia đình rời rừng ra biển.",
        "call_to_action": "Xem lịch chiếu",
        "hashtags": ["#SaiChinhTa"],
    }
    raw = "```json\n" + json.dumps(draft, ensure_ascii=False) + "\n```"
    assert marketing.checked(raw, draft_body("facebook"))["hashtags"] == [
        "#Cinezo",
        "#Avatar2",
        "#KhoaHocVienTuong",
    ]


def test_template_uses_the_synopsis_and_offer() -> None:
    facebook = marketing.fallback(draft_body("facebook"))
    assert "Gia đình rời rừng ra biển." in facebook["body"] and "DEMO10" in facebook["body"]
    assert "Khoa học viễn tưởng" in marketing.fallback(draft_body("poster"))["subline"]
    sms = marketing.fallback(draft_body("sms"))["text"]
    assert "DEMO10" in sms and len(sms) <= 160


@pytest.mark.parametrize("channel", ["poster", "facebook", "sms"])
def test_every_template_passes_its_own_check(channel: str) -> None:
    request = draft_body(channel)
    draft = marketing.fallback(request)
    assert marketing.checked(json.dumps(draft, ensure_ascii=False), request) == draft


def test_rejection_reason_names_the_limit_without_echoing_output(caplog: pytest.LogCaptureFixture) -> None:
    prompts: list[str] = []

    class Model:
        def marketing(self, content: str, *, max_tokens: int, prefix: str) -> str:
            prompts.append(content)
            return json.dumps({"text": "bimat " * 60, "khoabimat": 1})

    marketing.generate(body(), Model())
    assert "text: dài quá 160 ký tự" in prompts[-1] and "khóa lạ" in prompts[-1]
    assert "bimat" not in prompts[-1] and "bimat" not in caplog.text


@pytest.mark.parametrize("word", ["Chinhành", "phimđêm", "ngườii"])
def test_glued_or_broken_words_are_rejected(word: str) -> None:
    with pytest.raises(ValueError, match="misspelled"):
        marketing.checked(json.dumps({"text": f"{word} Avatar 2"}, ensure_ascii=False), body())


def test_real_vietnamese_syllables_are_not_misspelled() -> None:
    text = (
        "Chuyến tàu nghiêng qua khúc khuỷu, giường gỗ ọp ẹp, người xoè ô giữa đêm quyến luyến; "
        "gì cũng được, yêu thương, oái oăm, thuở ấy, quýt ngọt, ngoằn ngoèo, giếng nước, "
        "huỷ, ưu đãi, kỳ ảo, Mỹ"
    )
    assert [w for w in marketing.words(text) if marketing.misspelled(w)] == []


@pytest.mark.parametrize("channel", ["poster", "facebook", "sms"])
def test_model_continues_from_the_first_expected_key(channel: str) -> None:
    seen: list[str] = []

    class Model:
        def marketing(self, content: str, *, max_tokens: int, prefix: str) -> str:
            seen.append(prefix)
            assert content.rstrip().endswith("}") and prefix[2:-4] in content
            return prefix + "x"

    marketing.generate(draft_body(channel), Model())
    first = next(iter(marketing.FIELDS[channel]))
    assert set(seen) == {'{"' + first + '": "'}


@pytest.mark.parametrize(
    ("question", "expected"),
    [
        ("Tỷ lệ lấp đầy toàn chuỗi tuần này thế nào?", ("2026-12-21", "2026-12-23")),
        ("Doanh thu tuần trước", ("2026-12-14", "2026-12-20")),
        ("Top 5 phim bán chạy tháng này", ("2026-12-01", "2026-12-23")),
        ("Doanh thu Hai Bà Trưng tháng này", ("2026-12-01", "2026-12-23")),
        ("Doanh thu cuối tuần này", None),
        ("Doanh thu thứ sáu tuần này", None),
        ("Doanh thu tháng này so với tháng trước", None),
        ("Doanh thu 7 ngày qua", None),
        ("Doanh thu tháng này đến hôm qua", None),
        ("Doanh thu thế nào?", None),
    ],
)
def test_plain_period(question: str, expected: tuple[str, str] | None) -> None:
    assert routing.plain_period(question, date(2026, 12, 23)) == expected


def test_model_week_is_corrected_before_the_report_is_read(tmp_path: Path) -> None:
    import httpx
    from test_2026_12_15_terminal_tool_results import Context, call, service

    question = "Doanh thu toàn chuỗi tuần này"
    model_dates = {"start_date": "2026-01-01", "end_date": "2026-01-08"}
    transport = httpx.MockTransport(lambda _: httpx.Response(403))
    with httpx.Client(base_url="http://backend", transport=transport) as http:
        assistant = service(tmp_path, http, [call("get_revenue_report", model_dates)])
        answer = assistant.chat(question, Context("ADMIN", True, "token", "business"))
    today = datetime.now(ZoneInfo("Asia/Ho_Chi_Minh")).date()
    sent = answer.tool_calls[0].arguments
    assert (sent["start_date"], sent["end_date"]) == routing.plain_period(question, today)
    assert date.fromisoformat(sent["start_date"]).weekday() == 0


@pytest.mark.parametrize(
    "text", ["Avatar 2, 192 phút, PG", "Avatar 2 (PG-13)", "Avatar 2, phân loại P", "Avatar 2 T18"]
)
def test_wrong_age_rating_is_rejected(text: str) -> None:
    with pytest.raises(ValueError):
        marketing.checked(json.dumps({"text": text}, ensure_ascii=False), body())


def test_real_age_rating_is_kept() -> None:
    text = "Avatar 2, phân loại T13, chiếu tại Cinezo"
    assert marketing.checked(json.dumps({"text": text}, ensure_ascii=False), body())["text"] == text


FORECAST = {
    "method": "same_weekday_mean_min_max_8_completed_weeks",
    "weeksUsed": 8,
    "insufficientHistory": False,
    "low": 1,
    "high": 9,
}


def forecast_service(tmp_path: Path, tool: str, args: dict[str, object], sent: list[dict[str, str]]):
    import httpx
    from test_2026_12_15_assistant_service import CAT, Fake, call

    from cinezo_ai.assistant.orchestrator import Assistant
    from cinezo_ai.assistant.tools import BackendToolExecutor

    def handle(request: httpx.Request) -> httpx.Response:
        params = dict(request.url.params)
        if request.url.path == "/api/public/cinemas":
            rows = [{"id": 1, "name": "Cinezo Nguyễn Huệ"}, {"id": 2, "name": "Cinezo Hai Bà Trưng"}]
            return httpx.Response(200, json={"data": rows, "meta": {"total": 2}})
        sent.append(params)
        branch = int(params["cinemaId"]) if "cinemaId" in params else None
        if tool == "forecast_revenue":
            flags = {"low": 1, "high": 9, "weeksUsed": 8, "insufficientHistory": False}
            days = [
                {"date": "2026-12-26", "estimate": 9} | flags,
                {"date": "2026-12-29", "estimate": 2} | flags,
            ]
            data = FORECAST | {"cinemaId": branch, "total": 11, "days": days}
        elif tool == "predict_occupancy":
            data = FORECAST | {"cinemaId": branch, "movieId": None, "date": params["date"], "estimate": 0.5}
            data |= {"low": 0.1, "high": 0.9, "scheduledCapacity": 10, "expectedTickets": 5}
        else:
            zero = ("paidBookings", "promotedBookings", "promotionShare", "totalDiscount", "grossRevenue")
            data = dict.fromkeys((*zero, "netRevenue"), 0) | {"cinemaId": branch, "promotions": []}
            data |= {"startDate": params["startDate"], "endDate": params["endDate"]}
        return httpx.Response(200, json={"data": data})

    client = httpx.Client(base_url="http://backend", transport=httpx.MockTransport(handle))
    settings = Settings(internal_token="internal", trace_dir=tmp_path)  # type: ignore[arg-type]
    return Assistant(settings, Fake([call(tool, args)]), BackendToolExecutor(CAT, client))


@pytest.mark.parametrize(
    ("tool", "args", "question"),
    [
        ("forecast_revenue", {"horizon_days": 7}, "Dự báo doanh thu {} 7 ngày tới"),
        ("predict_occupancy", {"date": "2027-01-02"}, "Dự báo tỷ lệ lấp đầy {} ngày 2/1/2027"),
        (
            "get_promotion_performance",
            {"start_date": "2026-12-01", "end_date": "2026-12-20"},
            "Hiệu quả khuyến mãi {} từ 1/12/2026 đến 20/12/2026",
        ),
    ],
)
def test_named_branch_reaches_every_extended_report_in_one_model_turn(
    tmp_path: Path, tool: str, args: dict[str, object], question: str
) -> None:
    from cinezo_ai.assistant.tools import Context

    admin = Context("ADMIN", True, "token", "business")
    sent: list[dict[str, str]] = []
    answer = forecast_service(tmp_path, tool, args, sent).chat(question.format("Hai Bà Trưng"), admin)
    assert sent[0]["cinemaId"] == "2" and answer.reply.startswith("Cinezo Hai Bà Trưng, ")
    assert answer.steps == 1

    sent.clear()
    answer = forecast_service(tmp_path, tool, args, sent).chat(question.format("toàn chuỗi"), admin)
    assert "cinemaId" not in sent[0] and answer.reply.startswith("Toàn chuỗi, ")

    sent.clear()
    wrong = forecast_service(tmp_path, tool, {**args, "branch_id": 1}, sent)
    assert wrong.chat(question.format("Hai Bà Trưng"), admin).behavior == "clarify" and not sent


def test_revenue_forecast_names_best_and_weakest_day(tmp_path: Path) -> None:
    from cinezo_ai.assistant.tools import Context

    assistant = forecast_service(tmp_path, "forecast_revenue", {"horizon_days": 7}, [])
    reply = assistant.chat("Dự báo doanh thu 7 ngày tới", Context("MANAGER", True, "t", "business", 1)).reply
    assert "Cao nhất: Thứ bảy 26/12" in reply and "Thấp nhất: Thứ ba 29/12" in reply
