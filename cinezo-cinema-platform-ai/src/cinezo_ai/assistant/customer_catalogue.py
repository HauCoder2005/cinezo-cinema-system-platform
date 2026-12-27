"""Simple named-film reads grounded in the live catalogue rather than generated IDs."""

import re
import unicodedata
from datetime import date, datetime, timedelta
from functools import partial

from cinezo_ai.assistant import conversation, metrics, routing
from cinezo_ai.assistant.enums import Behavior, ToolName
from cinezo_ai.assistant.guards import business_branch_hints, contains_phrase
from cinezo_ai.assistant.tools import Context, Executor
from cinezo_ai.llm import ToolCallRequest
from cinezo_ai.mock_tools import ToolResult

DETAILS = ("noi dung", "ke ve", "tom tat", "gioi thieu", "thoi luong")
SHOWTIMES = ("lich chieu", "suat chieu", "chieu luc", "may gio", "bao gio chieu")


def lookup_kind(question: str) -> str | None:
    text = conversation.plain(question)
    if re.search(
        r"\b(?:dat ve|mua ve|thanh toan|huy|xoa|mat khau|otp|doanh thu|nhan vien|gia ve|ghe)\b", text
    ):
        return None
    details = any(contains_phrase(phrase, text) for phrase in DETAILS)
    showtimes = any(contains_phrase(phrase, text) for phrase in SHOWTIMES)
    return "details" if details and not showtimes else "showtimes" if showtimes and not details else None


def requested_day(question: str, now: datetime) -> str | None:
    iso = re.findall(r"\b\d{4}-\d{2}-\d{2}\b", question)
    local = re.findall(r"(?<![\w/])(\d{1,2})/(\d{1,2})(?:/(\d{4}))?(?![\d/])", question)
    if iso or local:
        if len(iso) + len(local) != 1:
            return None
        try:
            return (
                date.fromisoformat(iso[0])
                if iso
                else date(int(local[0][2]) if local[0][2] else now.year, int(local[0][1]), int(local[0][0]))
            ).isoformat()
        except ValueError:
            return None
    text = conversation.plain(question)
    offsets = {
        offset
        for phrases, offset in (
            (("hom nay", "toi nay", "sang nay", "chieu nay"), 0),
            (("ngay mai", "toi mai", "sang mai", "chieu mai"), 1),
            (("ngay kia",), 2),
        )
        if any(contains_phrase(phrase, text) for phrase in phrases)
    }
    return (now.date() + timedelta(days=offsets.pop())).isoformat() if len(offsets) == 1 else None


def execute(
    question: str, context: Context, executor: Executor, now: datetime, slots: dict[str, str]
) -> tuple[str, str, list[ToolCallRequest], list[ToolResult]] | None:
    provider = getattr(executor, "movie_catalogue", None)
    if not provider:
        return None
    question = unicodedata.normalize("NFC", question)
    search = re.fullmatch(
        r"(?:tìm(?: kiếm)?|tim(?: kiem)?|tra(?: cứu| cuu)?)\s+phim\s+(.+?)[?.!]*",
        question.strip(),
        flags=re.IGNORECASE,
    )
    if search and not re.search(
        r"\b(?:co chieu|chieu luc|lich chieu|suat chieu|noi dung|thoi luong|o rap|tai rap|"
        r"giup toi|giup minh|dat ve|mua ve|thanh toan)\b",
        conversation.plain(search[1]),
    ):
        title = search[1].strip(' "“”')
        if not title:
            return None
        call = ToolCallRequest(name=ToolName.SEARCH_MOVIES, arguments={"title": title})
        result = metrics.tool(call.name, lambda: executor.execute(call, context))
        reply = f'Chưa tìm thấy phim "{title}".' if result.ok and result.payload == {"data": []} else ""
        return reply, Behavior.TOOL, [call], [result]
    kind = lookup_kind(question)
    if not kind:
        return None
    movies = routing.movie_matches(question, provider())
    if len(movies) != 1:
        return None
    ident, title = movies[0]
    if kind == "details":
        call = ToolCallRequest(name=ToolName.GET_MOVIE_DETAILS, arguments={"movie_id": ident})
        result = metrics.tool(call.name, lambda: executor.execute(call, context))
        return "", Behavior.TOOL, [call], [result]
    branches = getattr(executor, "branch_catalogue", None)
    if not branches:
        return None
    catalogue = branches()
    mentioned, _ = business_branch_hints(question, catalogue)
    if len(mentioned) != 1:
        return slots["branch"], Behavior.CLARIFY, [], []
    branch_id = next(iter(mentioned))
    branch = next((name for ident, name, _ in catalogue if ident == branch_id), None)
    if not branch:
        return slots["branch"], Behavior.CLARIFY, [], []
    # A movie called "Ngày Mai" is an entity, not the date requested by the customer.
    span = conversation.surface(question, (conversation.plain(title),))
    date_text = question[: span[0]] + question[span[1] :] if span else question
    day = requested_day(date_text, now)
    if day is None:
        return slots["date"], Behavior.CLARIFY, [], []
    calls = [
        ToolCallRequest(name=ToolName.SEARCH_CINEMAS, arguments={"search": branch}),
        ToolCallRequest(
            name=ToolName.SEARCH_SHOWTIMES,
            arguments={
                "movie_id": ident,
                "cinema_id": branch_id,
                "date": day,
            },
        ),
    ]
    results = []
    for call in calls:
        result = metrics.tool(call.name, partial(executor.execute, call, context))
        results.append(result)
        if not result.ok:
            return "", Behavior.TOOL, calls[: len(results)], results
    reply = ""
    if results[-1].payload == {"data": []}:
        reply = (
            f'Cinezo chưa có suất chiếu phim "{title}" tại {branch} ngày {date.fromisoformat(day):%d/%m/%Y}.'
        )
    return reply, Behavior.TOOL, calls, results
