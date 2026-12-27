from datetime import datetime
from zoneinfo import ZoneInfo

import httpx
import pytest
from test_2026_12_15_assistant_service import CAT, Fake, call
from test_2026_12_27_conversation_context import endpoint, request

from cinezo_ai.assistant import orchestrator
from cinezo_ai.assistant.orchestrator import Assistant
from cinezo_ai.assistant.settings import Settings
from cinezo_ai.assistant.tools import BackendToolExecutor, Context

MOVIES = [dict(id=11, title="Trại Giam Hạnh Phúc", durationMinutes=127, status="NOW_SHOWING")]
BRANCHES = [dict(id=3, name="Cinezo Đà Nẵng", address="26 Bạch Đằng, Đà Nẵng")]
NOW = datetime(2026, 12, 27, 20, tzinfo=ZoneInfo("Asia/Ho_Chi_Minh"))


@pytest.fixture(autouse=True)
def fixed_clock(monkeypatch):
    class Clock(datetime):
        @classmethod
        def now(cls, tz=None):
            return NOW if tz is None else NOW.astimezone(tz)

    monkeypatch.setattr(orchestrator, "datetime", Clock)


def backend(requests, *, empty=False):
    def handle(req):
        requests.append(req)
        if "/movie-detail/" in req.url.path:
            return httpx.Response(
                200, json={"data": MOVIES[0] | {"description": "Câu chuyện trong trại giam."}}
            )
        if "/showtimes/" in req.url.path:
            return httpx.Response(
                200,
                json=[]
                if empty
                else [
                    {
                        "movieTitle": "Trại Giam Hạnh Phúc",
                        "movieId": 11,
                        "showtimes": [{"id": 22, "startTime": "19:30", "roomName": "Phòng 01"}],
                    }
                ],
            )
        if "cinemas" in req.url.path:
            return httpx.Response(
                200, json={"data": [] if req.url.params.get("search") == "Trại Giam Hạnh Phúc" else BRANCHES}
            )
        return httpx.Response(200, json={"data": MOVIES})

    return handle


def assistant(http, tmp_path):
    # This reproduces the real model's wrong routing observed on production.
    model = Fake([call("search_cinemas", {"search": "Trại Giam Hạnh Phúc"})] * 4)
    return Assistant(
        Settings(internal_token="test", trace_dir=tmp_path), model, BackendToolExecutor(CAT, http)
    )


def test_known_movie_content_never_searches_for_the_title_as_a_cinema(tmp_path):
    requests = []
    with httpx.Client(base_url="http://backend", transport=httpx.MockTransport(backend(requests))) as http:
        service = assistant(http, tmp_path)
        answer = service.chat("Phim Trại Giam Hạnh Phúc nội dung gì?", Context("CLIENT", False))
    assert "Câu chuyện trong trại giam." in answer.reply
    assert answer.tool_calls[0].arguments == {"movie_id": 11}
    assert not service.model.history
    assert not any("cinemas" in req.url.path for req in requests)


@pytest.mark.parametrize(
    ("question", "day"),
    [
        ("Lịch chiếu phim Trại Giam Hạnh Phúc ở Đà Nẵng ngày mai?", "2026-12-28"),
        ("Lịch chiếu phim Trại Giam Hạnh Phúc ở Đà Nẵng ngày kia?", "2026-12-29"),
        ("Lịch chiếu phim Trại Giam Hạnh Phúc ở Đà Nẵng ngày 28/12/2026?", "2026-12-28"),
        ("Lịch chiếu phim Trại Giam Hạnh Phúc ở Đà Nẵng ngày 2035-01-10?", "2035-01-10"),
    ],
)
def test_named_movie_and_single_day_are_grounded_before_the_model(tmp_path, question, day):
    requests = []
    with httpx.Client(base_url="http://backend", transport=httpx.MockTransport(backend(requests))) as http:
        service = assistant(http, tmp_path)
        answer = service.chat(question, Context("CLIENT", False))
    queries = [dict(req.url.params) for req in requests if "/showtimes/" in req.url.path]
    assert queries == [{"cinemaId": "3", "date": day, "movieId": "11"}]
    assert "19:30" in answer.reply and "Cinezo Đà Nẵng" in answer.reply
    assert not service.model.history


def test_empty_schedule_names_the_movie_branch_and_date_without_fabricating_times(tmp_path):
    requests = []
    with httpx.Client(
        base_url="http://backend", transport=httpx.MockTransport(backend(requests, empty=True))
    ) as http:
        answer = assistant(http, tmp_path).chat(
            "Lịch chiếu phim Trại Giam Hạnh Phúc ở Đà Nẵng ngày mai?", Context("CLIENT", False)
        )
    assert "Trại Giam Hạnh Phúc" in answer.reply
    assert "Cinezo Đà Nẵng" in answer.reply and "28/12/2026" in answer.reply
    assert "chưa có suất" in answer.reply.lower() and "19:30" not in answer.reply


@pytest.mark.parametrize(
    ("question", "fragment"),
    [
        ("Lịch chiếu phim Trại Giam Hạnh Phúc ngày mai?", "chi nhánh"),
        ("Lịch chiếu phim Trại Giam Hạnh Phúc ở Đà Nẵng?", "ngày"),
    ],
)
def test_missing_showtime_slots_are_asked_without_inventing_ids(tmp_path, question, fragment):
    requests = []
    with httpx.Client(base_url="http://backend", transport=httpx.MockTransport(backend(requests))) as http:
        service = assistant(http, tmp_path)
        answer = service.chat(question, Context("CLIENT", False))
    assert answer.behavior == "clarify" and fragment in answer.reply
    assert not any("/showtimes/" in req.url.path for req in requests)
    assert not service.model.history


def test_three_turns_keep_showtime_intent_when_only_the_day_changes(tmp_path):
    requests = []
    with httpx.Client(base_url="http://backend", transport=httpx.MockTransport(backend(requests))) as http:
        service = assistant(http, tmp_path)
        chat = endpoint(service)
        first = "Phim Trại Giam Hạnh Phúc nội dung gì?"
        reply = chat(request([first])).reply
        second = "Lịch chiếu phim đó ở Đà Nẵng ngày mai?"
        schedule = chat(request([first, reply, second])).reply
        answer = chat(request([first, reply, second, schedule, "Ngày kia thì sao?"]))
    queries = [dict(req.url.params) for req in requests if "/showtimes/" in req.url.path]
    assert queries == [
        {"cinemaId": "3", "date": "2026-12-28", "movieId": "11"},
        {"cinemaId": "3", "date": "2026-12-29", "movieId": "11"},
    ]
    assert "19:30" in answer.reply and answer.behavior == "tool"


def test_unknown_explicit_film_search_keeps_the_typed_name_and_category(tmp_path):
    requests = []

    def handle(req):
        requests.append(req)
        return httpx.Response(200, json={"data": []})

    with httpx.Client(base_url="http://backend", transport=httpx.MockTransport(handle)) as http:
        service = assistant(http, tmp_path)
        answer = service.chat("Tìm phim Hữu", Context("CLIENT", False))
    assert answer.reply == 'Chưa tìm thấy phim "Hữu".'
    assert [(req.url.path, req.url.params.get("title")) for req in requests] == [
        ("/api/public/movies", "Hữu")
    ]
    assert not service.model.history
