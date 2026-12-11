"""Quy đổi thời gian nghiệp vụ theo ADR 0009."""

from datetime import date, datetime, time, timedelta
from typing import Literal

DayPeriod = Literal["morning", "afternoon", "evening", "late_night"]
_START = {
    "morning": time.min,
    "afternoon": time(12),
    "evening": time(18),
    "late_night": time(22),
}
_END = {"morning": time(12), "afternoon": time(18)}


def day_period_matches(value: time, period: DayPeriod) -> bool:
    return _START[period] <= value.replace(tzinfo=None) < _END.get(period, time.max) or (
        value.replace(tzinfo=None) == time.max and period in {"evening", "late_night"}
    )


def weekend(reference_now: datetime, weeks_ahead: int) -> tuple[date, date]:
    day = reference_now.date()
    saturday = day + timedelta(days=5 - day.weekday(), weeks=weeks_ahead)
    return saturday, saturday + timedelta(days=1)
