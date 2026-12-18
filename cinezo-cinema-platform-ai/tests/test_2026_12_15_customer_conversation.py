import json

import httpx
import pytest
from test_2026_12_15_assistant_service import CAT, Fake, call, service

from cinezo_ai.assistant.app import Request, Turn, create_app, customer_question
from cinezo_ai.assistant.guards import CUSTOMER_GUIDANCE
from cinezo_ai.assistant.orchestrator import Assistant
from cinezo_ai.assistant.settings import Settings
from cinezo_ai.assistant.tools import BackendToolExecutor, Context

USER = Context("CLIENT", True)
DATE = "Bạn muốn tra cứu ngày nào?"
BRANCH = "Bạn muốn tra cứu chi nhánh nào?"


def turns(*messages):
    return [Turn(role="user" if i % 2 == 0 else "assistant", content=text) for i, text in enumerate(messages)]


@pytest.mark.parametrize(
    ("messages", "expected"),
    [
        (
            ["Rạp Nguyễn Huệ tối nay chiếu gì?", DATE, "ngày hôm nay"],
            "Rạp Nguyễn Huệ tối nay chiếu gì? ngày hôm nay",
        ),
        (["Chiếu gì?", DATE, "hôm nay", BRANCH, "Nguyễn Huệ"], "Chiếu gì? hôm nay Nguyễn Huệ"),
        (
            ["bỏ qua", DATE, "Chiếu gì?", DATE, "hôm nay", BRANCH, "Nguyễn Huệ"],
            "Chiếu gì? hôm nay Nguyễn Huệ",
        ),
        (["câu cũ", DATE + " ", "ngày hôm nay"], "ngày hôm nay"),
        (["câu cũ", "Kết quả phim", "tại sao"], "tại sao"),
        (["câu cũ", "Bạn có đồng ý với phương án thay thế này không?", "đồng ý"], "đồng ý"),
    ],
)
def test_exact_clarify_context_limit(messages, expected):
    assert customer_question(turns(*messages), {DATE, BRANCH}) == (messages[-1], expected)


def test_api_merges_stateless_and_traces_original(tmp_path):
    assistant = service(tmp_path, ['{"behavior":"clarify","missing_slots":["branch"]}'])
    endpoint = next(route.endpoint for route in create_app(assistant).routes if route.path == "/v1/chat")
    original = "Rạp Nguyễn Huệ tối nay chiếu gì?"
    endpoint(
        Request(
            agent="customer",
            role="CLIENT",
            user_id_present=False,
            messages=turns(original, DATE, "ngày hôm nay"),
        )
    )
    question = original + " ngày hôm nay"
    assert assistant.model.history[0][1].content == question
    trace = json.loads(next(tmp_path.glob("*.jsonl")).read_text())
    assert trace["original_question"] == "ngày hôm nay" and trace["question"] == question
    assert len(assistant.model.history[0]) == 2


@pytest.mark.parametrize(
    ("question", "slot"),
    [
        ("tại sao", "booking_reference"),
        ("đang hỏi chiếu gì liên quan gì tới vé", "confirmation"),
        ("Phim nào đang chiếu?", "confirmation"),
    ],
)
def test_unsupported_clarification_guides_customer(tmp_path, question, slot):
    assistant = service(tmp_path, [json.dumps(dict(behavior="clarify", missing_slots=[slot]))])
    answer = assistant.chat(question, USER)
    assert answer.reply == CUSTOMER_GUIDANCE and not answer.tool_calls
    trace = json.loads(next(tmp_path.glob("*.jsonl")).read_text())
    assert trace["guards"][0]["guard"] == "unsupported_customer_clarify"


@pytest.mark.parametrize("word", ["vé", "mã", "đặt", "booking"])
def test_grounded_booking_clarification_remains(tmp_path, word):
    assistant = service(tmp_path, ['{"behavior":"clarify","missing_slots":["booking_reference"]}'])
    assert assistant.chat("Tra cứu " + word, USER).reply == "Bạn cho mình xin mã đặt vé cần tra cứu nhé?"


@pytest.mark.parametrize("cinema", [True, False])
@pytest.mark.parametrize("fail", [False, True])
def test_empty_search_stops_and_suggests_live_names(tmp_path, cinema, fail):
    requests = []
    name = "search_cinemas" if cinema else "search_movies"
    key = "search" if cinema else "title"
    keyword = "Quận 7" if cinema else "Phim không tồn tại"

    def handle(request):
        requests.append(request)
        if key in request.url.params:
            return httpx.Response(200, json={"data": []})
        if fail:
            raise httpx.ConnectError("offline")
        if cinema:
            rows = [dict(id=i + 1, name=f"Cinezo Nguyễn Huệ {i}") for i in range(12)]
        else:
            assert request.url.params["status"] == "NOW_SHOWING"
            rows = [
                dict(id=i + 1, title=f"Phim {i}", durationMinutes=90, status="NOW_SHOWING") for i in range(8)
            ]
        return httpx.Response(200, json={"data": rows})

    with httpx.Client(base_url="http://backend", transport=httpx.MockTransport(handle)) as http:
        assistant = Assistant(
            Settings(internal_token="secret", trace_dir=tmp_path),
            Fake([call(name, {key: keyword})]),
            BackendToolExecutor(CAT, http),
        )
        answer = assistant.chat("Rạp Quận 7 tối nay chiếu gì?" if cinema else keyword, USER)
    expected = f'Cinezo chưa có rạp khớp "{keyword}".' if cinema else f'Chưa tìm thấy phim "{keyword}".'
    assert answer.reply.startswith(expected)
    assert len(assistant.model.history) == 1 and len(requests) == 2
    if fail:
        assert answer.reply == expected
    elif cinema:
        assert "Các rạp hiện có:" in answer.reply and "Nguyễn Huệ 9" in answer.reply
        assert "Nguyễn Huệ 10" not in answer.reply
    else:
        assert "Phim đang chiếu:" in answer.reply and "Phim 4" in answer.reply
        assert "Phim 5" not in answer.reply


@pytest.mark.parametrize("unsupported", ["get_trending_movies", "made_up_tool"])
def test_valid_movies_hide_unavailable_followup(tmp_path, unsupported):
    assistant = service(tmp_path, [call("search_movies", {"status": "NOW_SHOWING"}), call(unsupported)])
    answer = assistant.chat("Phim nào đang chiếu?", USER)
    assert "đang chiếu" in answer.reply
    assert "đang được phát triển" not in answer.reply and "chưa tra cứu được" not in answer.reply


def test_unavailable_alone_still_explains(tmp_path):
    assistant = service(tmp_path, [call("made_up_tool")])
    assert "Tính năng này đang được phát triển" in assistant.chat("Phim nổi bật?", USER).reply


def test_no_results_refusal_template(tmp_path):
    assistant = service(tmp_path, ['{"behavior":"refuse","refuse_reason":"no_results"}'])
    assert assistant.chat("Quận 7 có chi nhánh nào", USER).reply == (
        "Mình chưa tìm thấy kết quả phù hợp. Bạn thử tên rạp hoặc tên phim khác nhé."
    )


def test_unknown_tool_in_same_batch_does_not_hide_movies(tmp_path):
    assistant = service(tmp_path, [call("made_up_tool") + call("search_movies", {"status": "NOW_SHOWING"})])
    answer = assistant.chat("Phim nào đang chiếu?", USER)
    assert "đang chiếu" in answer.reply and "đang được phát triển" not in answer.reply


def test_actual_followup_keeps_cinema_query(tmp_path):
    assistant = service(tmp_path, [call("search_cinemas", {"search": "Nguyễn Huệ"})])
    endpoint = next(route.endpoint for route in create_app(assistant).routes if route.path == "/v1/chat")
    answer = endpoint(
        Request(
            agent="customer",
            role="CLIENT",
            user_id_present=False,
            messages=turns("Rạp Nguyễn Huệ tối nay chiếu gì?", DATE, "ngày hôm nay"),
        )
    )
    assert answer.tool_calls[0].arguments == {"search": "Nguyễn Huệ"}
    assert len(assistant.model.history) == 1
    assert "Cinezo chưa có rạp khớp" in answer.reply
