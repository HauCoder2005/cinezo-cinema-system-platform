import json
import unicodedata

import httpx
import pytest
from test_2026_12_15_assistant_service import CAT, Fake, call

from cinezo_ai.assistant.app import Request, Turn, create_app
from cinezo_ai.assistant.conversation import resolve
from cinezo_ai.assistant.orchestrator import Assistant
from cinezo_ai.assistant.settings import Settings
from cinezo_ai.assistant.tools import BackendToolExecutor, Context
from cinezo_ai.llm import LLMResponse

MOVIES = [
    dict(id=11, title="Trại Giam Hạnh Phúc", durationMinutes=127, status="NOW_SHOWING"),
    dict(id=12, title="Hữu", durationMinutes=100, status="NOW_SHOWING"),
    dict(id=13, title="Mai", durationMinutes=110, status="NOW_SHOWING"),
]
BRANCHES = [dict(id=3, name="Cinezo Đà Nẵng", address="Đà Nẵng")]


def turns(*messages):
    return [Turn(role="user" if i % 2 == 0 else "assistant", content=text) for i, text in enumerate(messages)]


def endpoint(assistant):
    return next(route.endpoint for route in create_app(assistant).routes if route.path == "/v1/chat")


def request(messages):
    return Request(agent="customer", role="CLIENT", user_id_present=False, messages=turns(*messages))


@pytest.mark.parametrize(
    ("messages", "required", "excluded"),
    [
        (
            [
                "Phim Trại Giam Hạnh Phúc nội dung gì?",
                "Trại Giam Hạnh Phúc: câu chuyện trong trại giam.",
                "Lịch chiếu phim đó ở Đà Nẵng hôm nay?",
            ],
            ["Trại Giam Hạnh Phúc", "Đà Nẵng", "hôm nay"],
            [],
        ),
        (
            [
                "Phim Trại Giam Hạnh Phúc ở Đà Nẵng hôm nay?",
                "Có các suất tại Cinezo Đà Nẵng.",
                "Lịch chiếu đó",
            ],
            ["Trại Giam Hạnh Phúc", "Cinezo Đà Nẵng", "hôm nay"],
            [],
        ),
        (
            ["Phim Trại Giam Hạnh Phúc ở Đà Nẵng hôm nay?", "Có lịch chiếu.", "Ngày mai thì sao?"],
            ["Trại Giam Hạnh Phúc", "Cinezo Đà Nẵng", "Ngày mai"],
            ["hôm nay", "phim Mai"],
        ),
        (
            [
                "Phim Trại Giam Hạnh Phúc nội dung gì?",
                "Một câu chuyện.",
                "Phim Hữu nội dung gì?",
                "Hữu: một câu chuyện khác.",
                "Lịch chiếu phim đó?",
            ],
            ["Hữu"],
            ["Trại Giam Hạnh Phúc"],
        ),
    ],
)
def test_followup_keeps_named_movie_branch_and_new_date(messages, required, excluded):
    effective = resolve(
        messages[-1],
        turns(*messages),
        ((11, "Trại Giam Hạnh Phúc"), (12, "Hữu"), (13, "Mai")),
        ((3, "Cinezo Đà Nẵng", ("Đà Nẵng",)),),
    )
    assert all(text in effective for text in required), effective
    assert not any(text in effective for text in excluded), effective


@pytest.mark.parametrize("latest", ["Xin chào", "Phim nào đang chiếu?", "Tôi tên Hữu", "Vé của tôi"])
def test_new_topic_and_account_name_do_not_inherit_movie(tmp_path, latest):
    seen = []

    def handle(req):
        seen.append(str(req.url))
        return httpx.Response(200, json={"data": MOVIES})

    with httpx.Client(base_url="http://backend", transport=httpx.MockTransport(handle)) as http:
        model = Fake(['{"behavior":"clarify","missing_slots":["movie"]}'])
        assistant = Assistant(
            Settings(internal_token="test", trace_dir=tmp_path), model, BackendToolExecutor(CAT, http)
        )
        result = endpoint(assistant)(request(["Phim Trại Giam Hạnh Phúc?", "Kết quả phim.", latest]))
    if model.history:
        assert model.history[0][1].content == latest
    else:
        assert result.reply
    assert not any("perPage=50" in url for url in seen)


def test_ambiguous_titles_and_other_request_do_not_select_a_movie(tmp_path):
    def handle(req):
        return httpx.Response(200, json={"data": BRANCHES if "cinemas" in req.url.path else MOVIES})

    with httpx.Client(base_url="http://backend", transport=httpx.MockTransport(handle)) as http:
        model = Fake(['{"behavior":"clarify","missing_slots":["movie"]}'] * 2)
        assistant = Assistant(
            Settings(internal_token="test", trace_dir=tmp_path), model, BackendToolExecutor(CAT, http)
        )
        chat = endpoint(assistant)
        chat(request(["So sánh phim Hữu và Trại Giam Hạnh Phúc", "Có hai phim.", "Lịch chiếu phim đó?"]))
        chat(request(["Lịch chiếu phim đó?"]))
    assert [history[1].content for history in model.history] == ["Lịch chiếu phim đó?"] * 2


@pytest.mark.parametrize("typed", ["Hữu", unicodedata.normalize("NFD", "Hữu")])
@pytest.mark.parametrize("generated", ["huux", "huu"])
def test_tool_preserves_vietnamese_query_instead_of_model_spelling(tmp_path, typed, generated):
    searches = []

    def handle(req):
        if "title" in req.url.params:
            searches.append(req.url.params["title"])
        return httpx.Response(200, json={"data": []})

    with httpx.Client(base_url="http://backend", transport=httpx.MockTransport(handle)) as http:
        assistant = Assistant(
            Settings(internal_token="test", trace_dir=tmp_path),
            Fake([call("search_movies", {"title": generated})]),
            BackendToolExecutor(CAT, http),
        )
        result = assistant.chat(f'Cho mình tra phim "{typed}" giúp tôi', Context("CLIENT", False))
    assert searches == ["Hữu"]
    assert '"Hữu"' in result.reply
    assert "huux" not in result.reply


@pytest.mark.parametrize(
    ("question", "generated", "expected"),
    [
        ("Tìm phim Hữu có chiếu không?", "huux", "Hữu"),
        (
            "Phim Ngày Xưa Có Một Chuyện Tình ở đâu?",
            "ngay xua cos mot chuyen tinh",
            "Ngày Xưa Có Một Chuyện Tình",
        ),
        ("Phim Nhà Có Ba Chị Em chiếu lúc nào?", "nha cos ba chi em", "Nhà Có Ba Chị Em"),
    ],
)
def test_spelling_recovery_keeps_full_title_including_common_words(tmp_path, question, generated, expected):
    searches = []

    def handle(req):
        if "title" in req.url.params:
            searches.append(req.url.params["title"])
        return httpx.Response(200, json={"data": []})

    with httpx.Client(base_url="http://backend", transport=httpx.MockTransport(handle)) as http:
        assistant = Assistant(
            Settings(internal_token="test", trace_dir=tmp_path),
            Fake([call("search_movies", {"title": generated})]),
            BackendToolExecutor(CAT, http),
        )
        assistant.chat(question, Context("CLIENT", False))
    assert searches == [expected]


def test_two_api_turns_resolve_movie_then_return_real_tool_showtimes(tmp_path):
    showtime_requests = []

    def handle(req):
        if "/movie-detail/" in req.url.path:
            return httpx.Response(
                200, json={"data": MOVIES[0] | {"description": "Câu chuyện trong trại giam."}}
            )
        if "/showtimes/" in req.url.path:
            showtime_requests.append(dict(req.url.params))
            return httpx.Response(
                200,
                json=[
                    {
                        "movieTitle": "Trại Giam Hạnh Phúc",
                        "movieId": 11,
                        "showtimes": [{"id": 222, "startTime": "19:30", "roomName": "Phòng 01"}],
                    }
                ],
            )
        rows = BRANCHES if "cinemas" in req.url.path else MOVIES
        if "title" in req.url.params:
            rows = [row for row in MOVIES if row["title"] == req.url.params["title"]]
        return httpx.Response(200, json={"data": rows})

    class Planner:
        def chat(self, messages, tools):
            question = messages[1].content
            last = messages[-1]
            if last.role == "user":
                if "Trại Giam Hạnh Phúc" not in question:
                    raw = '{"behavior":"clarify","missing_slots":["movie"]}'
                elif "nội dung" in question:
                    raw = call("get_movie_details", {"movie_id": 11})
                else:
                    raw = call("search_movies", {"title": "trai giam hanh phuc"})
            elif last.name == "search_movies":
                raw = call("search_cinemas", {"search": "Đà Nẵng"})
            elif last.name == "search_cinemas":
                movie = next(message for message in messages if message.name == "search_movies")
                raw = call(
                    "search_showtimes",
                    {
                        "movie_id": json.loads(movie.content)["payload"]["data"][0]["id"],
                        "cinema_id": json.loads(last.content)["payload"]["data"][0]["id"],
                        "date": "2035-01-10",
                    },
                )
            else:
                raw = ""
            return LLMResponse(content=raw, raw=raw, tool_calls=(), latency_ms=0)

    with httpx.Client(base_url="http://backend", transport=httpx.MockTransport(handle)) as http:
        assistant = Assistant(
            Settings(internal_token="test", trace_dir=tmp_path, trace_content=False),
            Planner(),
            BackendToolExecutor(CAT, http),
        )
        chat = endpoint(assistant)
        first = "Phim Trại Giam Hạnh Phúc nội dung gì?"
        reply = chat(request([first])).reply
        answer = chat(request([first, reply, "Lịch chiếu phim đó ở Đà Nẵng ngày 2035-01-10?"]))
    assert answer.behavior == "tool"
    assert "Trại Giam Hạnh Phúc" in answer.reply and "19:30" in answer.reply
    assert showtime_requests == [{"cinemaId": "3", "date": "2035-01-10", "movieId": "11"}]
