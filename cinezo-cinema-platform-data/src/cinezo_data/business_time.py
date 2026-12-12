"""Quy đổi thời gian nghiệp vụ theo ADR 0009."""

import re
from collections.abc import Callable
from datetime import date, datetime, time, timedelta
from typing import Literal

from cinezo_data.split import normalize_query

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
    return weekend_dates(reference_now.date(), weeks_ahead)


DateSpan = tuple[date, date]

_WEEKDAYS = {
    "2": 0, "hai": 0, "3": 1, "ba": 1, "4": 2, "tu": 2,
    "5": 3, "nam": 3, "6": 4, "sau": 4, "7": 5, "bay": 5,
}  # fmt: skip
_WEEKDAY = r"(?:thu (?P<wd>2|hai|3|ba|4|tu|5|nam|6|sau|7|bay)|t(?P<wt>[2-7])|(?P<sun>chu nhat|cn))"
_NUMBERS = {"mot": 1, "hai": 2, "ba": 3, "bon": 4, "nam": 5, "sau": 6, "bay": 7, "muoi": 10}
_PAST = r"(?:truoc|roi|vua roi|vua qua|vua xong)"
_NOW = r"(?:nay|gio|bay gio|hom nay)"
_ANY_WEEKDAY = r"(?:thu (?:2|hai|3|ba|4|tu|5|nam|6|sau|7|bay)|t[2-7]|chu nhat|cn)"
# "thứ tư" normalizes to "thu tu", which must not read as "từ".
_FROM = r"(?:(?:ke )?(?<!thu )tu )"
_DM = r"(?P<d>\d{1,2})/(?P<m>\d{1,2})(?:/\d{4})?"


def _weekday(match: re.Match[str]) -> int:
    if match["sun"]:
        return 6
    return _WEEKDAYS[match["wd"] or match["wt"]]


def resolve_date_spans(text: str, reference: date) -> frozenset[DateSpan]:
    """Quy đổi mốc ngày tuyệt đối và tương đối trong câu theo ADR 0009.

    Mỗi cụm được tiêu thụ đúng một lần, theo thứ tự cụm dài trước cụm ngắn
    (``cuối tuần trước`` trước ``tuần trước``, ``tháng này`` trước ``nay``).
    """
    text = normalize_query(text)
    monday = reference - timedelta(days=reference.weekday())
    last_monday = monday - timedelta(days=7)
    first = reference.replace(day=1)
    spans: set[DateSpan] = set()

    def day(value: str, month: str | None) -> date:
        return date(reference.year, int(month or reference.month), int(value))

    def recent(weekday: int) -> date:
        return reference - timedelta(days=(reference.weekday() - weekday - 1) % 7 + 1)

    def dated(match: re.Match[str], value: date) -> DateSpan:
        # "thứ tư 9/12": the weekday must agree with the date, otherwise the sentence is inconsistent.
        if (match["wd"] or match["wt"] or match["sun"]) and _weekday(match) != value.weekday():
            raise ValueError(f"weekday disagrees with {value.isoformat()}")
        return value, value

    rules: tuple[tuple[str, Callable[[re.Match[str]], DateSpan]], ...] = (
        (
            rf"{_FROM}?(?:ngay )?(?:{_ANY_WEEKDAY},? )?(\d{{1,2}})(?:/(\d{{1,2}}))?\s*(?:->|-|–|—|den|toi)\s*"
            rf"(?:ngay )?(?:{_ANY_WEEKDAY},? )?(\d{{1,2}})(?:/(\d{{1,2}})| thang (\d{{1,2}}))(?:/\d{{4}})?",
            lambda m: (day(m[1], m[2] or m[4] or m[5]), day(m[3], m[4] or m[5])),
        ),
        (
            rf"{_FROM}ngay (\d{{1,2}}) (?:den|toi) ngay (\d{{1,2}})",
            lambda m: (day(m[1], None), day(m[2], None)),
        ),
        (
            rf"{_FROM}(?:ngay |mung )(\d{{1,2}}) (?:den|toi) {_NOW}",
            lambda m: (day(m[1], None), reference),
        ),
        (
            rf"{_FROM}(?:ngay )?(?:{_ANY_WEEKDAY},? )?{_DM}(?: (?:den|toi) {_NOW})?",
            lambda m: (day(m[1], m[2]), reference),
        ),
        # The scenario templates read "đến 10/12" as month-to-date ending on that day.
        (
            rf"(?:tinh |luy ke )?(?:den|toi) (?:het )?(?:ngay )?{_DM}",
            lambda m: (day("1", m[2]), day(m[1], m[2])),
        ),
        (r"(?:10|muoi) ngay dau thang", lambda _: (first, first + timedelta(days=9))),
        (
            rf"(?:(?:ke )?tu )?(?:dau thang|mung 1(?: thang \d{{1,2}})?)(?: (?:den|toi) {_NOW})?",
            lambda _: (first, reference),
        ),
        (rf"thang nay|thang {reference.month} (?:den|toi) {_NOW}", lambda _: (first, reference)),
        (
            r"(?:2|hai) tuan (?:tron ven |day du )?(?:gan nhat|gan day|vua qua|truoc|moi nhat)",
            lambda _: (last_monday - timedelta(7), last_monday + timedelta(6)),
        ),
        (r"tuan lien truoc tuan nay", lambda _: (last_monday, last_monday + timedelta(6))),
        (
            r"tuan (?:truoc|roi) nua|tuan (?:lien )?truoc do|(?:so voi|hon) tuan lien truoc",
            lambda _: (last_monday - timedelta(7), last_monday - timedelta(1)),
        ),
        (
            rf"(?:cuoi tuan|weekend) {_PAST}"
            rf"|(?:t7,? (?:va )?cn|thu (?:7|bay),? (?:va )?chu nhat) (?:tuan truoc|tuan roi|{_PAST})",
            lambda _: (last_monday + timedelta(5), last_monday + timedelta(6)),
        ),
        (r"cuoi tuan sau", lambda _: weekend_dates(reference, 1)),
        (r"cuoi tuan nay", lambda _: weekend_dates(reference, 0)),
        (rf"{_WEEKDAY},? (?:ngay )?\(?{_DM}\)?", lambda m: dated(m, day(m["d"], m["m"]))),
        (rf"{_WEEKDAY} tuan (?:truoc|roi)", lambda m: (last_monday + timedelta(_weekday(m)),) * 2),
        (rf"{_WEEKDAY} vua (?:roi|qua)", lambda m: (recent(_weekday(m)),) * 2),
        (rf"{_WEEKDAY} (?:tuan )?nay", lambda m: (monday + timedelta(_weekday(m)),) * 2),
        (r"tuan (?:truoc|roi|vua qua|vua roi)", lambda _: (last_monday, last_monday + timedelta(6))),
        (r"hom qua|hqua|bua qua", lambda _: (reference - timedelta(1),) * 2),
        (r"(?:ngay|toi|sang|chieu|trua) mai|(?<!khuyen )\bmai\b", lambda _: (reference + timedelta(1),) * 2),
        (r"hien nay|(?:den|toi) (?:gio|bay gio)", lambda _: (reference, reference)),
        (r"(?:hom|bua|toi|sang|chieu|trua) nay|hnay|\bnay\b", lambda _: (reference, reference)),
        (r"(?:ngay )?(\d{1,2}) va (?=\d{1,2}/(\d{1,2}))", lambda m: (day(m[1], m[2]),) * 2),
        (rf"(?:ngay )?{_DM}", lambda m: (day(m[1], m[2]),) * 2),
        (r"(?:ngay )?(\d{1,2}) thang (\d{1,2})", lambda m: (day(m[1], m[2]),) * 2),
    )
    for pattern, resolve in rules:

        def consume(match: re.Match[str], resolve: Callable[[re.Match[str]], DateSpan] = resolve) -> str:
            spans.add(resolve(match))
            return " # "

        text = re.sub(rf"\b(?:{pattern})\b", consume, text)
    return frozenset(spans)


def resolve_horizon_days(text: str) -> int | None:
    """``7 ngày tới``, ``một tuần tới`` và ``dự báo 7 ngày`` là horizon tính bằng ngày."""
    text = normalize_query(text)
    number = r"(\d+|mot|hai|ba|bon|nam|sau|bay|muoi)"
    match = re.search(
        rf"\b{number} (ngay|tuan) (?:toi|sap toi|tiep theo|ke tiep)\b"
        rf"|\b(?:du bao|du phong|forecast) (?:cho )?{number} (ngay|tuan)\b",
        text,
    )
    if not match:
        week = re.search(r"\b(?:du bao|du phong|forecast)\b.{0,30}?\btuan (?:toi|sap toi|sau)\b", text)
        return 7 if week else None
    value, unit = (match[1], match[2]) if match[1] else (match[3], match[4])
    count = int(value) if value.isdigit() else _NUMBERS[value]
    return count * 7 if unit == "tuan" else count


def weekend_dates(reference: date, weeks_ahead: int) -> DateSpan:
    saturday = reference + timedelta(days=5 - reference.weekday(), weeks=weeks_ahead)
    return saturday, saturday + timedelta(days=1)


def merge_spans(spans: frozenset[DateSpan] | set[DateSpan]) -> frozenset[DateSpan]:
    """Merge overlapping or adjacent spans: "5/12 và 6/12" equals "5–6/12"."""
    merged: list[DateSpan] = []
    for start, end in sorted(spans):
        if merged and start <= merged[-1][1] + timedelta(days=1):
            merged[-1] = (merged[-1][0], max(merged[-1][1], end))
        else:
            merged.append((start, end))
    return frozenset(merged)
