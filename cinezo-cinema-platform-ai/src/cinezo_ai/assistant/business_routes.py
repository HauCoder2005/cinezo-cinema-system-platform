"""Interim business routes use trusted scope, live movie catalogue and explicit defaults."""

import re
from datetime import datetime
from typing import Any

from cinezo_ai.assistant import metrics
from cinezo_ai.assistant.guards import business_branch_hints, normalized_words
from cinezo_ai.assistant.tools import Context, Executor
from cinezo_ai.llm import ToolCallRequest
from cinezo_ai.mock_tools import ToolResult


def execute(
    name: str, question: str, context: Context, executor: Executor, now: datetime, templates: dict[str, str]
) -> tuple[str, str, list[ToolCallRequest], list[ToolResult]]:
    from cinezo_ai.assistant.business_render import render, with_branch_name

    if context.role not in {"ADMIN", "MANAGER"}:
        metrics.guard("staff_reports_denied")
        return templates["staff_reports_denied"], "refuse", [], []
    provider = getattr(executor, "branch_catalogue", None)
    directory = provider() if provider else ()
    mentioned, branch_search = business_branch_hints(question, directory)
    plain = " ".join(normalized_words(question))
    if context.role == "MANAGER" and (
        context.branch_id is None
        or any(b != context.branch_id for b in mentioned)
        or any(p in plain for p in ("toan chuoi", "toan he thong", "tat ca chi nhanh"))
    ):
        metrics.guard("unauthorized_branch")
        return templates["unauthorized_branch"], "refuse", [], []
    if len(mentioned) > 1 or (branch_search and not mentioned and branch_search not in {"minh", "toi"}):
        return templates["clarify_business_branch"], "clarify", [], []
    args: dict[str, Any] = {}
    if context.role == "MANAGER":
        args["branch_id"] = context.branch_id
    elif mentioned:
        args["branch_id"] = next(iter(mentioned))
    if name in {"get_marketing_brief", "draft_marketing_copy"}:
        provider = getattr(executor, "movie_catalogue", None)
        movies = provider() if provider else ()
        from cinezo_ai.assistant.routing import movie_matches

        matching = movie_matches(question, movies)
        if len(matching) != 1:
            options = ", ".join(title for _, title in movies[:5])
            return templates["clarify_marketing_movie"].format(options=options), "clarify", [], []
        args["movie_id"] = matching[0][0]
        if name == "draft_marketing_copy":
            args["channel"] = next((c for c in ("sms", "facebook", "poster") if c in plain), "facebook")
            args["tone"] = (
                "premium" if "cao cap" in plain else "exciting" if "soi dong" in plain else "friendly"
            )
    time_question = question
    if name in {"get_marketing_brief", "draft_marketing_copy"}:
        import unicodedata

        folded = "".join(
            c
            for c in unicodedata.normalize("NFD", question.casefold().replace("đ", "d"))
            if not unicodedata.combining(c)
        )
        title = " ".join(normalized_words(matching[0][1]))
        time_question = re.sub(r"\b" + re.escape(title) + r"\b", "", folded)
    if name in {"get_low_occupancy_showtimes", "get_concession_performance", "get_marketing_brief"}:
        from cinezo_ai.assistant.routing import date_window

        try:
            start, end = date_window(
                context.period_override or time_question,
                now.date(),
                allow_default=context.period_override is None,
            )
        except ValueError:
            return templates["clarify_report_period"], "clarify", [], []
        args.update(start_date=start, end_date=end)
    if name in {"recommend_showtime_changes", "suggest_promotions"}:
        period_words = (
            " ".join(normalized_words(context.period_override)) if context.period_override else plain
        )
        weeks = re.search(r"\b(\d+) tuan\b", period_words)
        if not weeks and re.search(r"\b(?:ngay|hom|tuan|thang|quy|nam|ky|thoi gian|gan day)\b", period_words):
            return templates["clarify_weeks"], "clarify", [], []
        args["weeks"] = int(weeks[1]) if weeks else 8
        if not 2 <= args["weeks"] <= 8:
            return templates["clarify_weeks"], "clarify", [], []
    call = ToolCallRequest(name=name, arguments=args)
    result = with_branch_name(metrics.tool(name, lambda: executor.execute(call, context)), directory)
    metrics.guard("business_deterministic")
    text = render(result, templates)
    behavior = (
        "tool"
        if result.ok
        else "refuse"
        if result.error in {"unauthorized", "unauthorized_branch"}
        else "chat"
    )
    return text, behavior, [call], [result]
