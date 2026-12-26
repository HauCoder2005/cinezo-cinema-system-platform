"""Deterministic roster questions; overnight shifts keep their original work date."""

import re
from datetime import date, datetime, timedelta
from functools import partial
from typing import Any

from cinezo_ai.assistant import metrics
from cinezo_ai.assistant.enums import Behavior, ToolError, ToolName
from cinezo_ai.assistant.guards import contains_phrase, normalized_words
from cinezo_ai.assistant.tools import Context, Executor
from cinezo_ai.llm import ToolCallRequest
from cinezo_ai.mock_tools import ToolResult

EMPTY = "Chưa có lịch làm được phân cho ngày này."
NOBODY_NOW = "Hiện không có ca nào đang diễn ra."
HEADCOUNT = (
    "nhung nhan vien nao",
    "cac nhan vien nao",
    "co nhan vien nao",
    "bao nhieu nhan vien",
    "may nhan vien",
    "danh sach nhan vien",
)
POSITIONS = {
    "MANAGER": "Quản lý",
    "TICKET_SELLER": "Nhân viên bán vé",
    "TICKET_CHECKER": "Nhân viên soát vé",
    "CLEANER": "Nhân viên vệ sinh",
    "SECURITY": "Nhân viên bảo vệ",
    "TECHNICIAN": "Kỹ thuật viên",
}


def only_current(question: str) -> bool:
    plain = " ".join(normalized_words(question))
    return any(
        contains_phrase(phrase, plain) for phrase in ("dang lam", "bay gio", "hien tai", "dang trong ca")
    )


def asks_headcount(question: str) -> bool:
    plain = " ".join(normalized_words(question))
    return not only_current(question) and any(contains_phrase(phrase, plain) for phrase in HEADCOUNT)


def branch_label(data: dict[str, Any]) -> str:
    return str(data.get("branchName", "Rạp " + str(data["cinemaId"])))


def request_dates(question: str, today: date) -> tuple[date, ...]:
    explicit = re.findall(r"\b\d{4}-\d{2}-\d{2}\b", question)
    if not explicit:
        explicit = [
            date(int(year) if year else today.year, int(month), int(day)).isoformat()
            for day, month, year in re.findall(
                r"(?<![\w/])(\d{1,2})/(\d{1,2})(?:/(\d{4}))?(?![\d/])", question
            )
        ]
    if explicit:
        if len(explicit) != 1:
            raise ValueError("one work date required")
        return (date.fromisoformat(explicit[0]),)
    plain = " ".join(normalized_words(question))
    if any(contains_phrase(phrase, plain) for phrase in ("ngay mai", "hom mai", "toi mai")):
        return (today + timedelta(days=1),)
    if contains_phrase("hom qua", plain):
        return (today - timedelta(days=1),)
    if re.search(r"\b(?:ngay \d+|tuan|thang|quy|nam|thu (?:hai|ba|tu|nam|sau|bay|\d+)|chu nhat)\b", plain):
        raise ValueError("one work date required")
    if only_current(question):
        return (today - timedelta(days=1), today)
    return (today,)


def render(data: dict[str, Any], *, current_only: bool = False) -> str:
    lines = []
    for shift in data["shifts"]:
        if (current_only and not shift["onNow"]) or not shift["staff"]:
            continue
        people = ", ".join(
            f"{person['fullName']} ({POSITIONS.get(person['position'], 'Chưa cập nhật chức vụ')})"
            for person in shift["staff"]
        )
        lines.append(f"{shift['shiftName']} ({shift['startTime'][:5]}–{shift['endTime'][:5]}): {people}.")
    if not lines:
        return EMPTY
    heading = f"{branch_label(data)} — {date.fromisoformat(data['date']):%d/%m/%Y}"
    return heading + "\n" + "\n".join(lines)


def execute(
    question: str,
    context: Context,
    executor: Executor,
    now: datetime,
    cinema_id: int,
    directory: tuple[tuple[int, str, tuple[str, ...]], ...],
    templates: dict[str, str],
) -> tuple[str, str, list[ToolCallRequest], list[ToolResult]]:
    from cinezo_ai.assistant.business_render import with_branch_name

    try:
        dates = request_dates(question, now.date())
    except ValueError:
        return templates["clarify_staff_date"], Behavior.CLARIFY, [], []
    calls: list[ToolCallRequest] = []
    results: list[ToolResult] = []
    replies = []
    metrics.guard("business_deterministic")
    for day in dates:
        call = ToolCallRequest(
            name=ToolName.GET_STAFF_ON_SHIFT, arguments={"branch_id": cinema_id, "date": day.isoformat()}
        )
        result = with_branch_name(
            metrics.tool(call.name, partial(executor.execute, call, context)), directory
        )
        calls.append(call)
        results.append(result)
        if not result.ok or result.payload is None:
            behavior = (
                Behavior.REFUSE
                if result.error in {ToolError.UNAUTHORIZED, ToolError.UNAUTHORIZED_BRANCH}
                else Behavior.CHAT
            )
            return templates.get(result.error or "", templates["backend_error"]), behavior, calls, results
        text = render(result.payload, current_only=only_current(question))
        if text != EMPTY:
            replies.append(text)
    last = results[-1].payload or {}
    if not replies:
        planned = only_current(question) and any(shift["staff"] for shift in last["shifts"])
        replies.append(NOBODY_NOW if planned else EMPTY)
    if asks_headcount(question):
        replies.insert(0, f"{branch_label(last)} có {last['totalStaff']} nhân viên đang hoạt động.")
    return "\n".join(replies), Behavior.TOOL, calls, results
