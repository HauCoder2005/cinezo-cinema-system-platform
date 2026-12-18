import json
from copy import deepcopy
from datetime import datetime
from zoneinfo import ZoneInfo

import pytest

from cinezo_ai.assistant.orchestrator import describe, describe_results, filter_showtimes
from cinezo_ai.assistant.settings import ROOT
from cinezo_ai.mock_tools import ToolResult
from cinezo_ai.reply_renderer import ReplyTemplates, render_reply

TEMPLATES = ReplyTemplates.load(ROOT / "configs/reply_templates.yaml")
NOW = datetime(2026, 12, 15, 10, tzinfo=ZoneInfo("Asia/Ho_Chi_Minh"))


def show(hour, day=15, movie=1, room="Phòng 1"):
    return dict(
        id=hour,
        movieId=movie,
        movieTitle=f"Phim {movie}",
        startTime=f"2026-12-{day:02}T{hour:02}:00:00",
        roomName=room,
    )


def result(name, data, ok=True):
    return ToolResult(name=name, ok=ok, payload={"data": data}, error=None if ok else "backend_error")


def describe_shows(rows, question=""):
    groups = {}
    for row in rows:
        groups.setdefault(
            row["movieId"], dict(movieId=row["movieId"], movieTitle=row["movieTitle"], showtimes=[])
        )["showtimes"].append({k: v for k, v in row.items() if k not in ("movieId", "movieTitle")})
    return describe(result("search_showtimes", list(groups.values())), TEMPLATES.tool_results, question, NOW)


def test_time_format_rooms_and_grouping():
    reply = describe_shows([show(19), show(21, room="Phòng 3"), show(19, day=16)])
    assert reply == "Phim 1: 19:00 (Phòng 1), 21:00 (Phòng 3), 19:00 16/12 (Phòng 1)"
    assert "phòng Phòng" not in reply and "T19" not in reply


@pytest.mark.parametrize(
    ("period", "hours"),
    [
        ("sáng", [10, 11]),
        ("sang", [10, 11]),
        ("trưa", [11, 12, 13]),
        ("trua", [11, 12, 13]),
        ("chiều", list(range(12, 18))),
        ("chieu", list(range(12, 18))),
        ("tối", list(range(17, 24))),
        ("toi", list(range(17, 24))),
        ("đêm", [21, 22, 23]),
        ("dem", [21, 22, 23]),
    ],
)
def test_period_boundaries_and_purity(period, hours):
    rows = [show(h) for h in reversed(range(24))]
    original = deepcopy(rows)
    selected, fallback = filter_showtimes(rows, f"RAP QUAN 7 {period.upper()} nay", NOW)
    assert [datetime.fromisoformat(r["startTime"]).hour for r in selected] == hours
    assert not fallback and rows == original


def test_morning_lower_boundary_future_day():
    selected, _ = filter_showtimes([show(h, day=16) for h in range(24)], "sang", NOW)
    assert [datetime.fromisoformat(r["startTime"]).hour for r in selected] == list(range(5, 12))


def test_expiry_timezone_and_exact_now():
    rows = [show(9), show(10), show(11)]
    selected, fallback = filter_showtimes(rows, "hôm nay", NOW)
    assert selected == rows[1:] and not fallback
    utc = show(10) | {"startTime": "2026-12-15T02:00:00+00:00"}
    assert filter_showtimes([utc], "", NOW) == ([], False)


def test_fallback_nearest_three_only_and_no_expired():
    rows = [show(9), show(16, day=16), show(13), show(11), show(12)]
    selected, fallback = filter_showtimes(rows, "toi nay", NOW)
    assert fallback and [r["id"] for r in selected] == [11, 12, 13]
    reply = describe_shows(rows, "tối nay")
    assert "Không có suất chiếu còn lại trong buổi tối" in reply
    assert "Các suất gần nhất còn lại:" in reply
    assert "09:00" not in reply and "16:00" not in reply
    assert describe_shows([show(9)], "đêm") == "Không có suất chiếu còn lại trong buổi đêm bạn yêu cầu."


def test_period_word_boundaries_and_union():
    assert filter_showtimes([show(14)], "tinh toi gai chieu", NOW)[0] == [show(14)]
    assert filter_showtimes([show(14)], "toilet", NOW) == ([show(14)], False)


@pytest.mark.parametrize(
    ("name", "status", "label"),
    [
        ("search_movies", "NOW_SHOWING", "đang chiếu"),
        ("search_movies", "COMING_SOON", "sắp chiếu"),
        ("search_movies", "UNKNOWN", "UNKNOWN"),
        ("get_my_bookings", "PAID", "đã thanh toán"),
        ("get_my_bookings", "PENDING", "chờ thanh toán"),
        ("get_my_bookings", "FAILED", "thanh toán lỗi"),
        ("get_my_bookings", "CANCELLED", "đã hủy"),
        ("get_my_bookings", "UNKNOWN", "UNKNOWN"),
    ],
)
def test_enum_labels(name, status, label):
    row = dict(title="Tên phim", movieTitle="Tên phim", durationMinutes=99, bookingCode="ABC", status=status)
    before = row.copy()
    reply = describe(result(name, [row]), TEMPLATES.tool_results, "", NOW)
    assert label in reply and row == before


@pytest.mark.parametrize("lookup", ["search_movies", "search_cinemas"])
@pytest.mark.parametrize(
    "detail", ["get_movie_details", "search_showtimes", "get_available_seats", "calculate_booking_price"]
)
def test_intermediate_suppression(lookup, detail):
    lookup_data = (
        [dict(id=1, name="Rạp 1", address="Địa chỉ"), dict(id=2, name="Rạp 2", address="Khác")]
        if lookup == "search_cinemas"
        else [dict(title="Tên phim", durationMinutes=99, status="NOW_SHOWING")]
    )
    payloads = {
        "get_movie_details": {"data": dict(title="Tên phim", durationMinutes=99, description="Nội dung")},
        "search_showtimes": {
            "data": [
                dict(
                    movieId=1,
                    movieTitle="Tên phim",
                    showtimes=[{k: v for k, v in show(19).items() if k not in ("movieId", "movieTitle")}],
                )
            ]
        },
        "get_available_seats": dict(availableCount=1, availableSeats=[dict(code="A1")]),
        "calculate_booking_price": dict(totalPrice=100, basePrice=100, seatExtraPrice=0, comboPrice=0),
    }
    results = [result(lookup, lookup_data), ToolResult(name=detail, ok=True, payload=payloads[detail])]
    reply = describe_results(results, TEMPLATES.tool_results, "", NOW)
    if lookup == "search_movies":
        assert "đang chiếu" not in reply
        if detail == "get_movie_details":
            assert reply.count("Tên phim") == 1
    elif detail == "search_showtimes":
        assert reply.startswith("Rạp 1 — Địa chỉ\n") and "Rạp 2" not in reply
    else:
        assert "Rạp 1" not in reply
    failed = results[1].model_copy(update={"ok": False, "error": "backend_error"})
    assert ("Rạp 1" if lookup == "search_cinemas" else "đang chiếu") in describe_results(
        [results[0], failed], TEMPLATES.tool_results, "", NOW
    )
    assert ("Rạp 1" if lookup == "search_cinemas" else "đang chiếu") in describe_results(
        list(reversed(results)), TEMPLATES.tool_results, "", NOW
    )


def test_group_limits_and_deduplication():
    rows = [show(h, movie=m) for m in range(7) for h in range(12, 24)]
    reply = describe_shows(rows + rows)
    assert len(reply.splitlines()) == 5
    assert all(line.count("(Phòng 1)") == 6 for line in reply.splitlines())


def test_refusal_and_clarification_templates():
    expected = {
        "write_operation": "tự đặt vé",
        "off_topic": "Cinezo",
        "unauthorized": "quyền truy cập",
        "unauthorized_branch": "chi nhánh",
        "credentials": "không nhận mật khẩu, OTP hay số thẻ",
        "personal_data": "tài khoản Cinezo",
        "other_user_data": "chủ tài khoản",
        "no_data": "chưa có dữ liệu",
        "no_results": "Bạn thử tên rạp hoặc tên phim khác nhé.",
    }
    assert set(expected) == set(TEMPLATES.refuse_reasons)
    for reason, fragment in expected.items():
        assert fragment in render_reply('{"behavior":"refuse","refuse_reason":"' + reason + '"}', TEMPLATES)
    for key, text in TEMPLATES.slot_combinations.items():
        assert (
            render_reply(json.dumps(dict(behavior="clarify", missing_slots=key.split("+"))), TEMPLATES)
            == text
        )
    assert "chính sách" not in TEMPLATES.slot_combinations["booking_reference"]


def test_screening_verb_is_not_afternoon_and_pronoun_is_not_evening():
    rows = [show(13), show(19)]
    assert filter_showtimes(rows, "tối nay chiếu phim gì", NOW) == ([rows[1]], False)
    assert filter_showtimes(rows, "phim chiếu mấy giờ", NOW) == (rows, False)
    assert filter_showtimes(rows, "tôi muốn xem lịch chiếu", NOW) == (rows, False)
