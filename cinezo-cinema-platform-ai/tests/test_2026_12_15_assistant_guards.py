import csv
import json
from datetime import datetime
from zoneinfo import ZoneInfo

import pytest
from pydantic import SecretStr

from cinezo_ai.assistant.guards import asks_for_seats, cinema_aliases, cinema_grounded, title_grounded
from cinezo_ai.assistant.orchestrator import Assistant, describe_results
from cinezo_ai.assistant.settings import DATA, ROOT, Settings
from cinezo_ai.assistant.tools import Context
from cinezo_ai.llm import LLMResponse, ToolCallRequest
from cinezo_ai.mock_tools import ToolResult
from cinezo_ai.reply_renderer import ReplyTemplates

NOW = datetime(2026, 12, 15, 10, tzinfo=ZoneInfo("Asia/Ho_Chi_Minh"))
TEMPLATES = ReplyTemplates.load(ROOT / "configs/reply_templates.yaml").tool_results


@pytest.mark.parametrize(
    ("search", "question"),
    [
        ("Quận 7", "rap quan 7 toi nay"),
        ("Q7", "rạp quận 7"),
        ("Cinezo Quận 1", "q1 có phim gì"),
        ("q 7", "q.7 có phim gì"),
        ("Q.7", "cụm rạp chi nhánh QUẬN 7"),
        ("Cinezo Quận 7", "Phú Mỹ Hưng có suất gì"),
        ("Phú Mỹ Hưng", "quận 7 tối nay"),
        ("B.Thạnh", "rạp bình thạnh"),
    ],
)
def test_grounded_cinema(search, question):
    assert cinema_grounded(search, question)


@pytest.mark.parametrize(
    ("search", "question"),
    [
        ("Gò Vấp", "rap quan 7 toi nay"),
        ("Quận 1", "rạp quận 7"),
        ("q1", "q11"),
        ("Gò Vấp", "rạp Gò Vấpabc"),
        ("", "rạp quận 7"),
        ("Cinezo rạp", "Cinezo có phim gì"),
        ("Phú Mỹ Hưng", "rạp gò vấp"),
    ],
)
def test_ungrounded_cinema(search, question):
    assert not cinema_grounded(search, question)


def test_alias_from_csv_and_cache():
    with (DATA / "demo/catalog/v2/cinema_alias.csv").open(encoding="utf-8-sig") as stream:
        alias = next(row["alias"] for row in csv.DictReader(stream) if row["alias"] == "Phú Mỹ Hưng")
    assert cinema_grounded("Quận 7", f"{alias} có phim gì")
    assert cinema_aliases() is cinema_aliases()


def call(name, **params):
    return (
        "<tool_call><function="
        + name
        + ">\n"
        + "".join(
            f"<parameter={k}>\n{json.dumps(v) if isinstance(v, list | dict) else v}\n</parameter>\n"
            for k, v in params.items()
        )
        + "</function></tool_call>"
    )


class FakeModel:
    model_name = "fake"

    def __init__(self, outputs):
        self.outputs = iter(outputs)
        self.history = []

    def chat(self, messages, tools):
        self.history.append(list(messages))
        text = next(self.outputs)
        return LLMResponse(content=text, raw=text, tool_calls=(), latency_ms=0)


class RecordingExecutor:
    def __init__(self):
        self.calls = []

    def execute(self, request, context):
        self.calls.append(request)
        if request.name == "get_available_seats":
            payload = dict(availableCount=40, availableSeats=[dict(id=i, code=f"A{i}") for i in range(1, 7)])
        elif request.name == "search_movies":
            payload = dict(
                data=[dict(id=103, title="Bản Đồ Lửa Bạc", durationMinutes=99, status="NOW_SHOWING")]
            )
        elif request.name == "get_movie_details":
            payload = dict(data=dict(title="Bản Đồ Lửa Bạc", durationMinutes=99, description="Nội dung"))
        else:
            payload = dict(data=[])
        return ToolResult(name=request.name, ok=True, payload=payload)


def service(tmp_path, outputs, **settings):
    executor = RecordingExecutor()
    assistant = Assistant(
        Settings(internal_token=SecretStr("test-internal"), trace_dir=tmp_path, **settings),
        FakeModel(outputs),
        executor,
    )
    return assistant, executor


def trace(tmp_path):
    return json.loads(next(tmp_path.glob("*.jsonl")).read_text())


def test_wrong_cinema_never_executes(tmp_path):
    assistant, executor = service(tmp_path, [call("search_cinemas", search="Gò Vấp")])
    answer = assistant.chat("rap quan 7 toi nay con suat nao khong", Context("CLIENT", False))
    assert executor.calls == answer.tool_calls == []
    assert answer.behavior == "clarify" and answer.steps == 1
    assert "chi nhánh nào" in answer.reply and "Gò Vấp" not in answer.reply
    guard = trace(tmp_path)["guards"][0]
    assert guard["guard"] == "ungrounded_cinema"
    assert guard["call"]["arguments"] == {"search": "Gò Vấp"}


def test_repeated_lookup_stops_at_third_step(tmp_path):
    lookup = call("search_movies", title="Bản Đồ Lửa Bạc")
    assistant, executor = service(tmp_path, [lookup, call("get_movie_details", movie_id=103), lookup])
    answer = assistant.chat("phim Bản Đồ Lửa Bạc nội dung gì", Context("CLIENT", False))
    assert len(executor.calls) == len(answer.tool_calls) == 2 and answer.steps == 3
    assert answer.reply == "Bản Đồ Lửa Bạc (99 phút). Nội dung"
    assert trace(tmp_path)["guards"][-1]["guard"] == "repeated_call"


def test_canonical_repeat_with_different_key_order(tmp_path):
    first = call("search_movies", status="NOW_SHOWING", page="1")
    second = call("search_movies", page=1, status="NOW_SHOWING")
    assistant, executor = service(tmp_path, [first, second])
    answer = assistant.chat("phim hành động đang chiếu", Context("CLIENT", False))
    assert len(executor.calls) == 1 and answer.steps == 2
    assert executor.calls[0].arguments["page"] == 1
    assert trace(tmp_path)["guards"][-1]["guard"] == "repeated_call"


def test_repeat_within_one_generation(tmp_path):
    one = call("get_available_seats", showtime_id=674)
    assistant, executor = service(tmp_path, [one + one])
    answer = assistant.chat("còn ghế không", Context("CLIENT", False))
    assert len(executor.calls) == 1 and answer.steps == 1
    assert trace(tmp_path)["guards"][-1]["guard"] == "repeated_call"


def test_twelve_seat_calls_only_three_execute(tmp_path):
    batch = "".join(call("get_available_seats", showtime_id=i) for i in range(12))
    assistant, executor = service(tmp_path, [batch], max_steps=1)
    answer = assistant.chat("còn suất nào không", Context("CLIENT", False))
    assert len(executor.calls) == len(answer.tool_calls) == 3
    assert sum(g.get("guard") == "call_limit" for g in trace(tmp_path)["guards"]) == 9
    assert "ghế trống" not in answer.reply


def test_total_call_limit_and_tool_message_pairs(tmp_path):
    batches = [
        "".join(call("get_available_seats", showtime_id=i) for i in range(start, start + 12))
        for start in (100, 200)
    ]
    assistant, executor = service(tmp_path, batches)
    answer = assistant.chat("còn ghế không", Context("CLIENT", False))
    assert len(executor.calls) == len(answer.tool_calls) == 6 and answer.steps == 2
    assert [c.arguments["showtime_id"] for c in executor.calls] == [100, 101, 102, 200, 201, 202]
    history = assistant.model.history[1]
    assert len(history[2].tool_calls) == 3
    assert len([m for m in history if m.role == "tool"]) == 3
    assert all(json.loads(m.content)["payload"]["availableCount"] == 40 for m in history[3:])
    assert len(answer.reply.splitlines()) == 5


def test_configurable_limits(tmp_path):
    assistant, executor = service(
        tmp_path,
        ["".join(call("get_available_seats", showtime_id=i) for i in range(4))],
        max_calls_per_step=3,
        max_calls_total=2,
    )
    answer = assistant.chat("ghế còn không", Context("CLIENT", False))
    assert len(executor.calls) == 2 and answer.steps == 1
    assert len(trace(tmp_path)["guards"]) == 2


def test_title_warning_never_substitutes_or_blocks(tmp_path):
    assistant, executor = service(tmp_path, [call("search_movies", title="Phim Lạ Hoàn Toàn")], max_steps=1)
    answer = assistant.chat("tìm Bản Đồ", Context("CLIENT", False))
    assert len(executor.calls) == 1
    assert answer.tool_calls[0].arguments == {"title": "Phim Lạ Hoàn Toàn"}
    assert trace(tmp_path)["guards"][0]["guard_warning"] == "ungrounded_title"
    assert title_grounded("Bản Đồ Lửa Bạc", "ban do")
    assert not title_grounded("Bản Đồ Lửa Bạc", "ban")


@pytest.mark.parametrize(
    ("question", "expected"),
    [
        ("còn ghế không", True),
        ("cho ngoi", True),
        ("CHỖ TRỐNG", True),
        ("còn chỗ", True),
        ("còn suất không", False),
        ("con suat", False),
        ("nghe nhạc", False),
    ],
)
def test_seat_intent(question, expected):
    assert asks_for_seats(question) is expected


def seat_result():
    return ToolResult(
        name="get_available_seats",
        ok=True,
        payload=dict(availableCount=40, availableSeats=[dict(id=i, code=f"A{i}") for i in range(1, 4)]),
    )


def showtime_result():
    return ToolResult(
        name="search_showtimes",
        ok=True,
        payload=dict(
            data=[
                dict(
                    movieId=1,
                    movieTitle="Phim",
                    showtimes=[
                        dict(id=674, startTime="2026-12-15T13:00:00", roomName="Phòng 1"),
                        dict(id=681, startTime="2026-12-15T19:00:00", roomName="Phòng 3"),
                    ],
                )
            ]
        ),
    )


def test_one_seat_result_with_showtime_context_and_unchanged_payload():
    results = [showtime_result(), seat_result()]
    original = [r.model_dump_json() for r in results]
    calls = [
        ToolCallRequest(name="search_showtimes"),
        ToolCallRequest(name="get_available_seats", arguments={"showtime_id": 674}),
    ]
    reply = describe_results(results, TEMPLATES, "còn suất nào", NOW, calls)
    assert "Suất 13:00 (Phòng 1): còn 40 ghế trống, ví dụ A1, A2, A3" in reply
    assert [r.model_dump_json() for r in results] == original


def test_unknown_showtime_and_only_previous_results_used():
    calls = [ToolCallRequest(name="get_available_seats", arguments={"showtime_id": 674})]
    reply = describe_results([seat_result(), showtime_result()], TEMPLATES, "", NOW, calls)
    assert "Suất #674: còn 40 ghế trống" in reply


@pytest.mark.parametrize("question", ["còn suất nào", "còn ghế không", "cho ngoi con khong"])
def test_multiple_seat_results(question):
    results = [showtime_result(), seat_result(), seat_result()]
    calls = [ToolCallRequest(name="search_showtimes")] + [
        ToolCallRequest(name="get_available_seats", arguments={"showtime_id": ident}) for ident in (674, 681)
    ]
    reply = describe_results(results, TEMPLATES, question, NOW, calls)
    if "suất" in question:
        assert "ghế trống" not in reply
    else:
        assert "Suất 13:00 (Phòng 1): còn 40 ghế trống" in reply
        assert "Suất 19:00 (Phòng 3): còn 40 ghế trống" in reply
