"""Interim business routes use trusted scope, live movie catalogue and explicit defaults."""

import re
from datetime import datetime
from typing import Any

from cinezo_ai.assistant import metrics
from cinezo_ai.assistant.enums import Behavior, Channel, Role, Tone, ToolError, ToolName
from cinezo_ai.assistant.guards import business_branch_hints, normalized_words
from cinezo_ai.assistant.permissions import is_management
from cinezo_ai.assistant.tools import Context, Executor
from cinezo_ai.llm import ToolCallRequest
from cinezo_ai.mock_tools import ToolResult


def execute(
    name: str, question: str, context: Context, executor: Executor, now: datetime, templates: dict[str, str]
) -> tuple[str, str, list[ToolCallRequest], list[ToolResult]]:
    from cinezo_ai.assistant.business_render import render, with_branch_name

    if not is_management(context.role):
        metrics.guard("staff_reports_denied")
        return templates["staff_reports_denied"], Behavior.REFUSE, [], []
    provider = getattr(executor, "branch_catalogue", None)
    directory = provider() if provider else ()
    plain = " ".join(normalized_words(question))
    branch_question = question
    if name == ToolName.GET_STAFF_ON_SHIFT:
        branch_question = re.sub(r"\b(?:chi nhanh|rap) (?:cua (?:minh|toi)|nay|minh|toi)\b", "", plain)
    mentioned, branch_search = business_branch_hints(branch_question, directory)
    if context.role == Role.MANAGER and (
        context.branch_id is None
        or any(b != context.branch_id for b in mentioned)
        or any(p in plain for p in ("toan chuoi", "toan he thong", "tat ca chi nhanh"))
    ):
        metrics.guard("unauthorized_branch")
        return templates["unauthorized_branch"], Behavior.REFUSE, [], []
    if len(mentioned) > 1 or (branch_search and not mentioned and branch_search not in {"minh", "toi"}):
        key = "clarify_staff_branch" if name == ToolName.GET_STAFF_ON_SHIFT else "clarify_business_branch"
        return templates[key], Behavior.CLARIFY, [], []
    args: dict[str, Any] = {}
    if context.role == Role.MANAGER:
        args["branch_id"] = context.branch_id
    elif mentioned:
        args["branch_id"] = next(iter(mentioned))
    if name == ToolName.GET_STAFF_ON_SHIFT:
        from cinezo_ai.assistant import staff_roster

        if "branch_id" not in args:
            return templates["clarify_staff_branch"], Behavior.CLARIFY, [], []
        return staff_roster.execute(question, context, executor, now, args["branch_id"], directory, templates)
    if name in {ToolName.GET_MARKETING_BRIEF, ToolName.DRAFT_MARKETING_COPY}:
        provider = getattr(executor, "movie_catalogue", None)
        movies = provider() if provider else ()
        from cinezo_ai.assistant.routing import movie_matches

        matching = movie_matches(question, movies)
        if len(matching) != 1:
            options = ", ".join(title for _, title in movies[:5])
            return templates["clarify_marketing_movie"].format(options=options), Behavior.CLARIFY, [], []
        args["movie_id"] = matching[0][0]
        if name == ToolName.DRAFT_MARKETING_COPY:
            args["channel"] = next(
                (c for c in (Channel.SMS, Channel.FACEBOOK, Channel.POSTER) if c in plain), Channel.FACEBOOK
            )
            args["tone"] = (
                Tone.PREMIUM
                if "cao cap" in plain
                else Tone.EXCITING
                if "soi dong" in plain
                else Tone.FRIENDLY
            )
    time_question = question
    if name in {ToolName.GET_MARKETING_BRIEF, ToolName.DRAFT_MARKETING_COPY}:
        import unicodedata

        folded = "".join(
            c
            for c in unicodedata.normalize("NFD", question.casefold().replace("đ", "d"))
            if not unicodedata.combining(c)
        )
        title = " ".join(normalized_words(matching[0][1]))
        time_question = re.sub(r"\b" + re.escape(title) + r"\b", "", folded)
    if name in {
        ToolName.GET_LOW_OCCUPANCY_SHOWTIMES,
        ToolName.GET_CONCESSION_PERFORMANCE,
        ToolName.GET_MARKETING_BRIEF,
    }:
        from cinezo_ai.assistant.routing import date_window

        try:
            start, end = date_window(
                context.period_override or time_question,
                now.date(),
                allow_default=context.period_override is None,
            )
        except ValueError:
            return templates["clarify_report_period"], Behavior.CLARIFY, [], []
        args.update(start_date=start, end_date=end)
    if name in {ToolName.RECOMMEND_SHOWTIME_CHANGES, ToolName.SUGGEST_PROMOTIONS}:
        period_words = (
            " ".join(normalized_words(context.period_override)) if context.period_override else plain
        )
        weeks = re.search(r"\b(\d+) tuan\b", period_words)
        if not weeks and re.search(r"\b(?:ngay|hom|tuan|thang|quy|nam|ky|thoi gian|gan day)\b", period_words):
            return templates["clarify_weeks"], Behavior.CLARIFY, [], []
        args["weeks"] = int(weeks[1]) if weeks else 8
        if not 2 <= args["weeks"] <= 8:
            return templates["clarify_weeks"], Behavior.CLARIFY, [], []
    call = ToolCallRequest(name=name, arguments=args)
    result = with_branch_name(metrics.tool(name, lambda: executor.execute(call, context)), directory)
    metrics.guard("business_deterministic")
    text = render(result, templates)
    behavior = (
        Behavior.TOOL
        if result.ok
        else Behavior.REFUSE
        if result.error in {ToolError.UNAUTHORIZED, ToolError.UNAUTHORIZED_BRANCH}
        else Behavior.CHAT
    )
    return text, behavior, [call], [result]
