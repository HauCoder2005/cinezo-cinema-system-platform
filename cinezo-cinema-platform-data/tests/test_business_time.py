from datetime import date, time

import pytest

from cinezo_data.business_time import (
    day_period_matches,
    merge_spans,
    resolve_date_spans,
    resolve_horizon_days,
    weekend,
)
from cinezo_data.config import Settings


def test_reference_weekends() -> None:
    now = Settings().reference_now
    assert now.isoformat() == "2026-12-10T10:00:00+07:00"
    assert weekend(now, 0) == (date(2026, 12, 12), date(2026, 12, 13))
    assert weekend(now, 1) == (date(2026, 12, 19), date(2026, 12, 20))


def test_day_period_boundaries() -> None:
    assert day_period_matches(time(11, 59), "morning")
    assert not day_period_matches(time(12), "morning")
    assert day_period_matches(time(12), "afternoon")
    assert not day_period_matches(time(18), "afternoon")
    assert day_period_matches(time(18), "evening")
    assert not day_period_matches(time(21, 59), "late_night")
    assert day_period_matches(time(22), "late_night")
    assert day_period_matches(time(23, 59), "evening")


D = date(2026, 12, 10)


@pytest.mark.parametrize(
    ("text", "start", "end"),
    [
        ("hôm nay", 10, 10),
        ("nay đi Bình Thạnh", 10, 10),
        ("hnay", 10, 10),
        ("mai", 11, 11),
        ("ngày mai", 11, 11),
        ("thứ sáu này", 11, 11),
        ("thứ 6 tuần này", 11, 11),
        ("hôm qua", 9, 9),
        ("hqua", 9, 9),
        ("thứ tư vừa rồi", 9, 9),
        # 10/12/2026 là thứ năm nên chủ nhật gần nhất là 6/12.
        ("chủ nhật vừa rồi", 6, 6),
        ("cuối tuần trước", 5, 6),
        ("t7 cn tuần trước", 5, 6),
        ("đầu tháng", 1, 10),
        ("từ mùng 1", 1, 10),
        ("tháng này", 1, 10),
        ("10 ngày đầu tháng", 1, 10),
        ("cuối tuần 5–6/12", 5, 6),
        ("ngay 10 thang 12", 10, 10),
        ("thứ tư 9/12, doanh thu hôm đó", 9, 9),
        ("từ ngày 1 đến ngày 10", 1, 10),
        ("ma cuoituan 1->10/12", 1, 10),
        ("lượt dùng tính đến 10/12", 1, 10),
        ("từ ngày 1 tới hôm nay", 1, 10),
        ("ngày 5 và 6/12", 5, 6),
        ("thứ bảy 5/12 và chủ nhật 6/12", 5, 6),
    ],
)
def test_relative_dates_follow_adr_0009(text: str, start: int, end: int) -> None:
    assert merge_spans(resolve_date_spans(text, D)) == {(date(2026, 12, start), date(2026, 12, end))}


@pytest.mark.parametrize("text", ["tuần trước", "tuần rồi", "tuần vừa qua", "tuần liền trước tuần này"])
def test_previous_week(text: str) -> None:
    assert resolve_date_spans(text, D) == {(date(2026, 11, 30), date(2026, 12, 6))}


def test_week_before_last_and_no_date() -> None:
    assert resolve_date_spans("tuần trước nữa", D) == {(date(2026, 11, 23), date(2026, 11, 29))}
    assert resolve_date_spans("mã CUOITUAN đang chiếu theo thứ tự", D) == frozenset()
    assert resolve_date_spans("doanh thu khuyến mãi 1–10/12", D) == {(date(2026, 12, 1), date(2026, 12, 10))}


def test_two_recent_weeks_and_inconsistent_weekday() -> None:
    both = (date(2026, 11, 23), date(2026, 12, 6))
    assert merge_spans(resolve_date_spans("so 2 tuần gần nhất", D)) == {both}
    assert merge_spans(resolve_date_spans("tuần rồi so với tuần trước đó", D)) == {both}
    assert merge_spans(resolve_date_spans("tuần trước thấp hơn tuần liền trước", D)) == {both}
    assert merge_spans(resolve_date_spans("so hai tuần đầy đủ mới nhất", D)) == {both}
    with pytest.raises(ValueError, match="weekday"):
        resolve_date_spans("thứ bảy 6/12", D)


@pytest.mark.parametrize(
    "text", ["7 ngày tới", "một tuần tới", "dự báo 7 ngày", "forecast 7 ngay", "dự phóng tuần tới"]
)
def test_horizon(text: str) -> None:
    assert resolve_horizon_days(text) == 7
