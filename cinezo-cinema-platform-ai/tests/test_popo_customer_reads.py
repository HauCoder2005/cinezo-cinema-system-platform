"""Direct public reads and an exclusive matrix across old and new routing paths."""

import hashlib
import json
from unittest.mock import Mock

import httpx
import pytest
from test_2026_12_15_assistant_service import CAT, Fake, call

from cinezo_ai.assistant import customer_reads, dialogue, routing
from cinezo_ai.assistant.enums import Agent, Role, ToolName
from cinezo_ai.assistant.guards import movie_listing_status, normalized_words
from cinezo_ai.assistant.orchestrator import Assistant
from cinezo_ai.assistant.settings import CONFIG, Settings
from cinezo_ai.assistant.tools import BackendToolExecutor, Context
from cinezo_ai.assistant.tools.active_vouchers.schemas import offers
from cinezo_ai.llm import ToolCallRequest
from cinezo_ai.mock_tools import ToolResult
from cinezo_ai.reply_renderer import ReplyTemplates

VOUCHERS = ToolName.GET_ACTIVE_VOUCHERS
MENU = ToolName.GET_CONCESSION_MENU
NEW_QUESTIONS = [
    ("có mã giảm giá nào không", VOUCHERS),
    ("đang có khuyến mãi gì", VOUCHERS),
    ("có voucher nào dùng được", VOUCHERS),
    ("combo bắp nước giá bao nhiêu", MENU),
    ("bắp rang bao nhiêu tiền", MENU),
    ("có những combo nào", MENU),
]


def voucher(code="NOW", *, upcoming=False):
    return dict(
        code=code,
        discountType="PERCENT",
        discountValue=10,
        minOrderAmount=100000,
        startAt="2099-01-01T00:00:00+07:00" if upcoming else "2020-01-01T00:00:00+07:00",
        endAt="2099-01-02T23:59:59+07:00",
        status="UPCOMING" if upcoming else "ACTIVE",
    )


def item(name="Combo đôi", *, kind="COMBO", active=1, stock=12345):
    return dict(
        name=name,
        price=75000,
        type=kind,
        isActive=active,
        stock=stock,
        email="private@example.test",
        itemList=[{"stock": 99999}],
    )


def context(role):
    return Context(role, True, "private-token", Agent.CUSTOMER if role == Role.CLIENT else Agent.BUSINESS)


@pytest.mark.parametrize("role", list(Role))
@pytest.mark.parametrize("accented", [True, False])
@pytest.mark.parametrize("question,name", NEW_QUESTIONS)
def test_direct_public_reads_for_all_roles_without_model(tmp_path, role, accented, question, name):
    if not accented:
        question = " ".join(normalized_words(question))
    seen = []

    def handle(request):
        seen.append(request)
        assert request.method == "GET"
        assert "authorization" not in request.headers and "cookie" not in request.headers
        if name == VOUCHERS:
            assert request.url.path == "/api/vouchers/offers" and not request.url.params
            return httpx.Response(200, json={"data": [voucher("LATER", upcoming=True), voucher()]})
        assert request.url.path == "/api/concessions"
        kind = request.url.params["filterType"]
        return httpx.Response(200, json={"data": [item(kind=kind)] if kind == "COMBO" else []})

    with httpx.Client(
        base_url="http://backend",
        transport=httpx.MockTransport(handle),
        headers={"Cookie": "shared-cookie", "Authorization": "shared-token"},
    ) as http:
        service = Assistant(
            Settings(internal_token="internal", trace_dir=tmp_path, trace_content=True),
            Fake([]),
            BackendToolExecutor(CAT, http),
        )
        answer = service.chat(question, context(role))
    assert answer.behavior == "tool" and answer.steps == 0
    assert [c.name for c in answer.tool_calls] == [name]
    assert not service.model.history
    assert len(seen) == (1 if name == VOUCHERS else 2)
    trace = json.loads(next(tmp_path.glob("*.jsonl")).read_text())
    assert trace["route"] == name and trace["steps"] == [] and trace["messages"] == []
    if name == VOUCHERS:
        assert answer.reply.index("NOW") < answer.reply.index("LATER")
        assert "10%" in answer.reply and "100.000 đ" in answer.reply
        assert "Sắp mở từ 01/01/2099 00:00:00" in answer.reply
        assert "02/01/2099 23:59:59" in answer.reply and "giờ Việt Nam" in answer.reply
    else:
        assert "Combo đôi: 75.000 đ" in answer.reply
        assert "12345" not in answer.reply and "99999" not in answer.reply and "private" not in answer.reply


def test_vouchers_filter_expired_sort_active_first_and_limit():
    expired = voucher("EXPIRED") | {"endAt": "2020-01-02T00:00:00+07:00"}
    rows = [voucher("LATER", upcoming=True), expired, voucher("NOW")]
    result = offers({"data": rows})["data"]
    assert [r["code"] for r in result] == ["NOW", "LATER"]
    assert len(offers({"data": [voucher(str(i)) for i in range(10)]})["data"]) == 5
    # Derive applicability from dates even if a response carries a stale status.
    assert (
        offers({"data": [voucher(upcoming=True) | {"status": "ACTIVE"}]})["data"][0]["status"] == "UPCOMING"
    )


def test_amount_discount_and_zero_minimum_are_displayed():
    data = offers(
        {
            "data": [
                voucher()
                | {"discountType": "AMOUNT", "discountValue": 25000, "minOrderAmount": 0, "startAt": None}
            ]
        }
    )
    text = customer_reads.render(
        ToolResult(name=VOUCHERS, ok=True, payload=data),
        ReplyTemplates.load(CONFIG / "reply_templates.yaml").tool_results,
    )
    assert "giảm 25.000 đ" in text and "đơn tối thiểu 0 đ" in text


def test_menu_filters_before_limit_prioritizes_combos_and_omits_stock():
    requests = []

    def handle(request):
        requests.append(request)
        kind = request.url.params["filterType"]
        rows = [item("Ẩn", active=0), item("Hết", stock=0), item("Combo còn")]
        if kind == "SINGLE":
            rows = [item(f"Bắp {i}", kind=kind) for i in range(10)]
        return httpx.Response(200, json={"data": rows})

    with httpx.Client(base_url="http://backend", transport=httpx.MockTransport(handle)) as http:
        result = BackendToolExecutor(CAT, http).execute(
            ToolCallRequest(name=MENU, arguments={}), context(Role.CLIENT)
        )
    assert result.ok
    rows = result.payload["data"]
    assert len(rows) == 8 and rows[0]["name"] == "Combo còn"
    assert all(set(r) == {"name", "price", "type"} for r in rows)
    assert all(r["name"] not in {"Ẩn", "Hết"} for r in rows)
    assert [r.url.params["filterType"] for r in requests] == ["COMBO", "SINGLE"]


def test_menu_reads_next_page_when_first_page_is_out_of_stock():
    def handle(request):
        kind, page = request.url.params["filterType"], request.url.params["page"]
        rows = (
            []
            if kind == "COMBO"
            else [item(stock=0, kind=kind)] * 32
            if page == "1"
            else [item("Nước", kind=kind)]
        )
        return httpx.Response(200, json={"data": rows})

    with httpx.Client(base_url="http://backend", transport=httpx.MockTransport(handle)) as http:
        result = BackendToolExecutor(CAT, http).execute(
            ToolCallRequest(name=MENU, arguments={}), context(Role.CLIENT)
        )
    assert result.ok and result.payload["data"] == [{"name": "Nước", "price": 75000.0, "type": "SINGLE"}]


@pytest.mark.parametrize("name", [MENU, VOUCHERS])
@pytest.mark.parametrize("response", ["empty", "malformed", "error", "timeout"])
def test_empty_and_unavailable_data_never_calls_the_model(tmp_path, name, response):
    def handle(request):
        if response == "timeout":
            raise httpx.ReadTimeout("test", request=request)
        return httpx.Response(
            503 if response == "error" else 200,
            json={"data": [] if response == "empty" else [{"name": "broken"}]},
        )

    with httpx.Client(base_url="http://backend", transport=httpx.MockTransport(handle)) as http:
        service = Assistant(
            Settings(internal_token="internal", trace_dir=tmp_path, trace_content=True),
            Fake([]),
            BackendToolExecutor(CAT, http),
        )
        answer = service.chat(NEW_QUESTIONS[0 if name == VOUCHERS else 3][0], context(Role.MANAGER))
    assert answer.reply and answer.steps == 0 and not service.model.history
    assert answer.behavior == ("tool" if response == "empty" else "chat")


@pytest.mark.parametrize("name", [MENU, VOUCHERS])
@pytest.mark.parametrize("args", [{"branch_id": 2}, {"used_count": 9}, {"limit": 100}])
def test_public_reads_accept_no_model_selected_arguments(name, args):
    with httpx.Client(transport=httpx.MockTransport(lambda _: pytest.fail("unexpected network"))) as http:
        result = BackendToolExecutor(CAT, http).execute(
            ToolCallRequest(name=name, arguments=args), context(Role.MANAGER)
        )
    assert result.error == "invalid_arguments"


# Every deterministic rule family, generic model branch, and both requested write refusals.
MATRIX = [
    *[(q, name, name, None) for q, name in NEW_QUESTIONS],
    ("combo nào bán chạy", "business_extension", ToolName.GET_CONCESSION_PERFORMANCE, None),
    ("khuyến mãi nào hiệu quả nhất tháng này", "business", ToolName.GET_PROMOTION_PERFORMANCE, "report"),
    ("gợi ý khuyến mãi cho khung giờ vắng", "business_extension", ToolName.SUGGEST_PROMOTIONS, None),
    ("tạo voucher giảm 10% cho đoàn", "customer", None, "write"),
    ("tắt combo bơ đi em", "customer", None, "write"),
    ("hôm nay ai trực", "business_extension", ToolName.GET_STAFF_ON_SHIFT, None),
    ("phim nào đang chiếu", "movie_listing", ToolName.SEARCH_MOVIES, None),
    ("giá vé suất này bao nhiêu", "customer", None, "price"),
    (
        "khung giờ nào vắng khách tháng trước",
        "business_extension",
        ToolName.GET_LOW_OCCUPANCY_SHOWTIMES,
        None,
    ),
    ("tối ưu lịch chiếu", "business_extension", ToolName.RECOMMEND_SHOWTIME_CHANGES, None),
    ("viết bài đăng Facebook cho phim Mai", "business_extension", ToolName.DRAFT_MARKETING_COPY, None),
    ("tóm tắt marketing cho phim Mai", "business_extension", ToolName.GET_MARKETING_BRIEF, None),
    ("tra đơn BK00000001", "booking", None, None),
    ("chào Popo", "dialogue", None, None),
    ("tôi là ai", "dialogue", None, None),
    ("doanh thu hôm nay", "staff_reports_denied", None, None),
    ("tìm rạp ở Đà Nẵng", "cinema_area", ToolName.SEARCH_CINEMAS, None),
]


class MatrixExecutor:
    def branch_catalogue(self):
        return ((1, "Cinezo Nguyễn Huệ", ("nguyen hue",)),)

    def movie_catalogue(self):
        return ((10, "Mai"),)

    def execute(self, call, context):
        return ToolResult(name=call.name, ok=False, error="backend_error")

    def lookup_booking(self, code, context):
        return ToolResult(name=ToolName.LOOKUP_BOOKING, ok=False, error="booking_not_found")


@pytest.mark.parametrize("accented", [True, False])
@pytest.mark.parametrize("question,route,tool,model_output", MATRIX)
def test_exclusive_matrix_uses_the_observed_route(tmp_path, accented, question, route, tool, model_output):
    if not accented:
        question = " ".join(normalized_words(question))
    candidates = [
        dialogue.detect(question),
        routing.business_route(question),
        routing.public_tool_route(question),
        movie_listing_status(question),
        routing.booking_code(question),
    ]
    if not any(candidates):
        candidates = [Agent.BUSINESS if routing.has_keywords(question, "reports") else Agent.CUSTOMER]
    assert len([v for v in candidates if v]) == 1
    outputs = {
        "report": call(
            ToolName.GET_PROMOTION_PERFORMANCE, {"start_date": "2026-12-01", "end_date": "2026-12-24"}
        ),
        "write": '{"behavior":"refuse","refuse_reason":"write_operation"}',
        "price": '{"behavior":"clarify","missing_slots":["showtime"]}',
    }
    service = Assistant(
        Settings(internal_token="internal", trace_dir=tmp_path, trace_content=True),
        Fake([outputs[model_output]] if model_output else []),
        MatrixExecutor(),
    )
    actor = Context(Role.MANAGER, True, "matrix-credential", Agent.BUSINESS, 1)
    if route == "movie_listing":
        actor = context(Role.CLIENT)
    elif route == "cinema_area":
        actor = Context(Role.CLIENT, True, "matrix-credential", area_answer="Đà Nẵng")
    elif route == "staff_reports_denied":
        actor = Context(Role.STAFF, True, "matrix-credential", Agent.BUSINESS, 1)
    answer = service.chat(question, actor)
    trace = json.loads(next(tmp_path.glob("*.jsonl")).read_text())
    assert trace["route"] == route
    assert [c.name for c in answer.tool_calls] == ([tool] if tool else [])
    assert len(service.model.history) == bool(model_output)
    if model_output == "write":
        assert answer.behavior == "refuse"
    print(f"{question} -> {trace['route']} / {tool or answer.behavior}")


@pytest.mark.parametrize(
    "question", ["AI làm được gì cả ngày", "cả rạp có gì", "combo bắp nước giá bao nhiêu cả nhà"]
)
def test_short_folded_words_do_not_trigger_staff_roster(question):
    assert routing.business_route(question) != ToolName.GET_STAFF_ON_SHIFT


@pytest.mark.parametrize("accented", [True, False])
@pytest.mark.parametrize(
    "question,expected",
    [
        *[
            (q, VOUCHERS)
            for q in (
                "rạp đang có khuyến mãi nào vậy",
                "hôm nay có ưu đãi gì không",
                "cho xem các voucher đang có",
                "danh sách voucher",
            )
        ],
        *[
            (q, MENU)
            for q in (
                "combo đôi bao nhiêu tiền",
                "nước ngọt giá bao nhiêu",
                "rạp có bán đồ ăn không",
                "bắp phô mai giá sao",
                "xem menu bắp nước",
            )
        ],
        *[
            (q, None)
            for q in (
                # Policy, orders and other subjects.
                "Mang bắp nước mua ngoài vào rạp được không?",
                "đơn của tôi có bắp nước không",
                "hoàn tiền combo bắp nước thế nào",
                "Điểm thành viên dùng đổi ưu đãi nào vậy?",
                "Trừ điểm của mình để đổi combo bắp nước.",
                "Lên thực đơn chay 7 ngày giúp mình.",
                "mã giảm giá của tôi không dùng được",
                "2 ghế A1 A2 kèm combo caramel, tổng bao nhiêu?",
                "tối nay chiếu phim gì, có mã giảm giá không",
                # Edits stay refused by the model.
                "xóa mã giảm giá CINE10",
                "sửa mã giảm giá CINE10 thành 20%",
                "tắt mã giảm giá CINE10",
                "đổi giá combo bắp nước thành 50k",
                "Gỡ combo bắp bơ khỏi menu bán giúp mình.",
                # Management reports.
                "doanh số bắp nước hôm nay",
                "combo nào ế nhất",
                "bắp nước còn tồn bao nhiêu",
                "voucher nào được dùng nhiều",
                "tháng tới nên chạy khuyến mãi gì",
            )
        ],
    ],
)
def test_public_reads_take_only_questions_about_what_is_on_offer(question, expected, accented):
    if not accented:
        question = " ".join(normalized_words(question))
    assert routing.public_tool_route(question) == expected


@pytest.mark.parametrize("accented", [True, False])
@pytest.mark.parametrize(
    "question",
    [
        "ca tối nay gồm những ai",
        "ca sáng mai có những ai",
        "trong ca này gồm ai",
        "ai đi làm hôm nay",
        "ai có ca hôm nay",
        "ca này ai đứng quầy",
        "ai phụ trách ca tối nay",
    ],
)
def test_who_is_on_shift_is_recognised_in_any_word_order(question, accented):
    if not accented:
        question = " ".join(normalized_words(question))
    assert routing.business_route(question) == ToolName.GET_STAFF_ON_SHIFT


def test_public_reads_stay_out_of_the_rc9_prompt():
    from cinezo_ai.assistant import prompt

    assert not {MENU, VOUCHERS} & {t["name"] for t in prompt.tools()}
    contract = CONFIG / "serving/2026-12-18-rc9-serving-contract.json"
    assert hashlib.sha256(contract.read_bytes()).hexdigest() == (
        "b510d2445a2a0ec80a906c55d6c6c3ea8ceb33af87d298fe7ed37ee91e152fba"
    )


def test_cinema_area_remains_a_single_existing_route(tmp_path):
    executor = MatrixExecutor()
    executor.execute = Mock(return_value=ToolResult(name="search_cinemas", ok=False, error="backend_error"))
    service = Assistant(
        Settings(internal_token="internal", trace_dir=tmp_path, trace_content=True), Fake([]), executor
    )
    service.chat("Tìm rạp ở Đà Nẵng", Context(Role.CLIENT, True, "x", area_answer="Đà Nẵng"))
    trace = json.loads(next(tmp_path.glob("*.jsonl")).read_text())
    assert trace["route"] == "cinema_area" and len(trace["calls"]) == 1
    assert trace["calls"][0]["name"] == "search_cinemas" and not service.model.history
