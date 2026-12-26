"""Business routing without changing the trained prompt or trusting model-selected roles."""

import re
from datetime import date
from functools import cache
from typing import Any, cast

import yaml

from cinezo_ai.assistant.enums import ToolName
from cinezo_ai.assistant.guards import contains_phrase, normalized_words
from cinezo_ai.assistant.settings import CONFIG


@cache
def config() -> dict[str, Any]:
    return cast(dict[str, Any], yaml.safe_load((CONFIG / "business_routing.yaml").read_text()))


def has_keywords(question: str, group: str) -> bool:
    plain = " ".join(normalized_words(question))
    return any(contains_phrase(" ".join(normalized_words(word)), plain) for word in config()[group])


def booking_code(question: str) -> str | None:
    match = re.search(config()["booking_code"], question, flags=re.IGNORECASE)
    return match[0].upper() if match else None


BUSINESS_ROUTES = {
    "staff_on_shift": ToolName.GET_STAFF_ON_SHIFT,
    "low_occupancy": ToolName.GET_LOW_OCCUPANCY_SHOWTIMES,
    "showtime_optimisation": ToolName.RECOMMEND_SHOWTIME_CHANGES,
    "promotion_suggestions": ToolName.SUGGEST_PROMOTIONS,
    "concessions": ToolName.GET_CONCESSION_PERFORMANCE,
    "marketing_draft": ToolName.DRAFT_MARKETING_COPY,
    "marketing_brief": ToolName.GET_MARKETING_BRIEF,
}

PUBLIC_ROUTES = {
    "active_vouchers": ToolName.GET_ACTIVE_VOUCHERS,
    "concession_menu": ToolName.GET_CONCESSION_MENU,
}


def rule_matches(rule: dict[str, Any], plain: str) -> bool:
    if any(contains_phrase(phrase, plain) for phrase in rule.get("excludes", ())):
        return False
    text = f" {plain} "
    for phrase in rule.get("ignore", ()):
        text = text.replace(f" {phrase} ", " ")
    text = text.strip()
    return all(any(contains_phrase(phrase, text) for phrase in rule[key]) for key in ("verbs", "objects"))


def public_tool_route(question: str) -> str | None:
    """One clear question about current offers or the menu; anything mixed keeps its usual path."""
    if booking_code(question) or business_route(question):
        return None
    plain = " ".join(normalized_words(question))
    matches = [group for group, rule in config()["public_routes"].items() if rule_matches(rule, plain)]
    return PUBLIC_ROUTES[matches[0]] if len(matches) == 1 else None


def business_route(question: str) -> str | None:
    if booking_code(question):
        return None
    plain = " ".join(normalized_words(question))
    for group, rule in config()["routes"].items():
        if rule_matches(rule, plain):
            return BUSINESS_ROUTES[group]
    return None


def movie_matches(question: str, movies: tuple[tuple[int, str], ...]) -> list[tuple[int, str]]:
    plain = " ".join(normalized_words(question))
    found = []
    for ident, title in movies:
        phrase = " ".join(normalized_words(title))
        for match in re.finditer(r"(?<!\w)" + re.escape(phrase) + r"(?!\w)", plain):
            prefix = plain[: match.start()].split()
            previous = prefix[-1] if prefix else ""
            if phrase == "mai" and previous in {"ngay", "hom"}:
                continue
            if phrase in {"ngay mai", "hom nay", "hom qua"} and previous != "phim":
                continue
            found.append((ident, title))
            break
    return [
        (ident, title)
        for ident, title in found
        if not any(
            other != title
            and contains_phrase(" ".join(normalized_words(title)), " ".join(normalized_words(other)))
            for _, other in found
        )
    ]


PERIOD = re.compile(r"\b(?:hom nay|hom qua|tuan nay|tuan truoc|thang nay|thang truoc)\b")
OTHER_TIME = re.compile(
    r"\b(?:cuoi|dau|giua|ngay|hom|tuan|thang|quy|nam|ky|den|tu|truoc|sau|qua|chu nhat|"
    r"(?<!doanh )thu (?:hai|ba|sau|bay|\d)|\d{1,2} \d{1,2})\b"
)


def plain_period(question: str, today: date) -> tuple[str, str] | None:
    """Exact dates for one unqualified period; "cuối tuần này" or a second period stays with the model."""
    plain = " ".join(normalized_words(question))
    found = PERIOD.findall(plain)
    if len(found) != 1 or OTHER_TIME.search(PERIOD.sub(" ", plain)):
        return None
    return date_window(found[0], today)


def date_window(question: str, today: date, *, allow_default: bool = True) -> tuple[str, str]:
    from calendar import monthrange
    from datetime import timedelta

    plain = " ".join(normalized_words(question))
    start = end = today

    def month_shift(day: date, months: int) -> date:
        index = day.year * 12 + day.month - 1 + months
        year, month = divmod(index, 12)
        return date(year, month + 1, min(day.day, monthrange(year, month + 1)[1]))

    dates = re.findall(r"\b\d{4}-\d{2}-\d{2}\b", question)
    if not dates:
        matches = re.findall(r"(?<![\w/])(\d{1,2})/(\d{1,2})(?:/(\d{4}))?(?![\d/])", question)
        dates = [date(int(y) if y else today.year, int(m), int(d)).isoformat() for d, m, y in matches]
    if dates:
        if len(dates) > 2:
            raise ValueError("unknown period")
        start, end = date.fromisoformat(dates[0]), date.fromisoformat(dates[-1])
    elif match := re.search(r"\b(\d+) (ngay|tuan|thang) (?:qua|gan day)\b", plain):
        count, unit = int(match[1]), match[2]
        if count < 1 or count > 92:
            raise ValueError("invalid period")
        start = (
            month_shift(today, -count) + timedelta(days=1)
            if unit == "thang"
            else (today - timedelta(days=count * (7 if unit == "tuan" else 1) - 1))
        )
    elif "thang truoc" in plain:
        end = today.replace(day=1) - timedelta(days=1)
        start = end.replace(day=1)
    elif match := re.search(r"\bthang (\d{1,2})(?: (\d{4}))?\b", plain, re.IGNORECASE):
        month = int(match[1])
        year = int(match[2]) if match[2] else today.year
        start = date(year, month, 1)
        if not match[2] and start > today:
            start = date(year - 1, month, 1)
        end = date(start.year, start.month, monthrange(start.year, start.month)[1])
        if start.year == today.year and start.month == today.month:
            end = today
    elif "quy nay" in plain or "quy truoc" in plain:
        start = date(today.year, ((today.month - 1) // 3) * 3 + 1, 1)
        if "quy truoc" in plain:
            end = start - timedelta(days=1)
            start = month_shift(start, -3)
    elif "nam nay" in plain:
        start = today.replace(month=1, day=1)
    elif "thang nay" in plain:
        start = today.replace(day=1)
    elif "tuan truoc" in plain:
        end = today - timedelta(days=today.weekday() + 1)
        start = end - timedelta(days=6)
    elif "tuan nay" in plain:
        start = today - timedelta(days=today.weekday())
    elif "hom qua" in plain:
        start = end = today - timedelta(days=1)
    elif "hom nay" in plain:
        start = end = today
    elif re.search(
        r"\b(?:ngay|hom|tuan|thang|quy|nam|ky|thoi gian|gan day|truoc|sau|mai|tet|noel|"
        r"giang sinh|vua roi|dot|20\d{2})\b",
        plain,
    ):
        raise ValueError("unknown period")
    else:
        if not allow_default:
            raise ValueError("explicit period required")
        start = today - timedelta(days=13)
    if start > end or (end - start).days >= 92 or end > today:
        raise ValueError("period must contain at most 92 completed reporting days")
    return start.isoformat(), end.isoformat()
