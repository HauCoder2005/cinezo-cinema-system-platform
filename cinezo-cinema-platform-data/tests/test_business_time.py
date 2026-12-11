from datetime import date, time

from cinezo_data.business_time import day_period_matches, weekend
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
