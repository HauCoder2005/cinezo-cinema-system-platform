import json
import os
import re
import unicodedata
from dataclasses import replace
from datetime import datetime
from functools import partial
from threading import Lock
from time import perf_counter
from typing import Any
from uuid import uuid4
from zoneinfo import ZoneInfo

from pydantic import BaseModel

from cinezo_ai.assistant import business_routes, dialogue, metrics, prompt, routing
from cinezo_ai.assistant.business_render import STATUSES, with_branch_name
from cinezo_ai.assistant.business_render import render as render_extended
from cinezo_ai.assistant.guards import (
    CUSTOMER_GUIDANCE,
    asks_for_seats,
    business_branch_hints,
    cinema_grounded,
    movie_listing_status,
    title_grounded,
    unsupported_customer_clarify,
)
from cinezo_ai.assistant.model import wire
from cinezo_ai.assistant.settings import CONFIG, Settings
from cinezo_ai.assistant.tools import (
    BUSINESS_REPORTS,
    BUSINESS_TOOLS,
    EXTENDED_PATHS,
    Context,
    Executor,
    coerce_call,
)
from cinezo_ai.eval_first_turn import parse_prediction
from cinezo_ai.llm import ChatMessage, LLMClient, ToolCallRequest
from cinezo_ai.mock_tools import ToolResult
from cinezo_ai.reply_renderer import (
    ReplyTemplates,
    render_booking,
    render_business_result,
    render_occupancy,
    render_reply,
    vnd,
)


class Answer(BaseModel):
    reply: str
    behavior: str
    tool_calls: list[ToolCallRequest]
    steps: int
    trace_id: str


PERIODS = {
    "sang": (5, 12, "sáng"),
    "trua": (11, 14, "trưa"),
    "chieu": (12, 18, "chiều"),
    "toi": (17, 24, "tối"),
    "dem": (21, 24, "đêm"),
}


def question_periods(question: str) -> list[str]:
    words = re.findall(r"\w+", unicodedata.normalize("NFC", question.casefold()))
    # Preserve accented meanings: “chiếu” is a screening, “chiều” is afternoon.
    aliases = {alias: key for key, (_, _, label) in PERIODS.items() for alias in (key, label)}
    return [aliases[word] for word in words if word in aliases]


def showtime_start(row: dict[str, Any], now: datetime) -> datetime:
    start = datetime.fromisoformat(row["startTime"])
    return start.replace(tzinfo=now.tzinfo) if start.tzinfo is None else start.astimezone(now.tzinfo)


def filter_showtimes(
    rows: list[dict[str, Any]], question: str, now: datetime
) -> tuple[list[dict[str, Any]], bool]:
    """Return upcoming matching rows, or at most three nearest alternatives and a fallback flag.

    Rows are flat showtimes. Inputs are never mutated; timestamps without offsets use service time.
    Multiple requested periods use their union. Expired shows never become alternatives.
    """
    upcoming = sorted(
        (row for row in rows if showtime_start(row, now) >= now),
        key=lambda row: showtime_start(row, now),
    )
    periods = question_periods(question)
    if not periods:
        return upcoming, False
    matched = [
        row
        for row in upcoming
        if any(PERIODS[p][0] <= showtime_start(row, now).hour < PERIODS[p][1] for p in periods)
    ]
    return (matched, False) if matched else (upcoming[:3], True)


def describe(
    result: ToolResult, templates: dict[str, str], question: str, now: datetime, *, showtime: str = "#?"
) -> str:
    if not result.ok or result.payload is None:
        if result.name in BUSINESS_TOOLS and result.error == "not_available":
            return templates["business_not_available"]
        return templates.get(result.error or "", templates["backend_error"])
    name, data = result.name, result.payload
    if name in EXTENDED_PATHS:
        return render_extended(result, templates)
    if name == "search_policy":
        return templates["policy_unpublished"] if data["status"] != "APPROVED" else str(data["text"])
    if name == "get_trending_movies":
        return (
            "\n".join(
                f"{r['rank']}. {r['title']} ({STATUSES.get(r['status'], 'chưa xác định')})"
                for r in data["data"]
            )
            or templates["empty"]
        )
    if name == "get_occupancy_report":
        return render_occupancy(data, templates)
    if name in BUSINESS_REPORTS:
        return render_business_result(result, templates)
    template = templates[name]
    if name == "calculate_booking_price":
        details = "".join(
            f" {label} {vnd(data[key])}."
            for key, label in (
                ("productPrice", "Sản phẩm"),
                ("holidaySurcharge", "Phụ thu lễ"),
                ("discountAmount", "Giảm giá"),
            )
            if key in data
        )
        return template.format(**{key: vnd(value) for key, value in data.items()}, details=details)
    if name == "get_available_seats":
        examples = ", ".join(s["code"] for s in data["availableSeats"][:5])
        return template.format(**data, examples=examples, showtime=showtime).strip()
    rows = data["data"]
    if name == "get_movie_details":
        return template.format(**rows)
    if name == "search_showtimes":
        flat = [
            dict(movieTitle=g["movieTitle"], movieId=g["movieId"], **s) for g in rows for s in g["showtimes"]
        ]
        selected, fallback = filter_showtimes(flat, question, now)
        groups: dict[int, tuple[str, list[str]]] = {}
        for row in selected:
            start = showtime_start(row, now)
            time = start.strftime("%H:%M" if start.date() == now.date() else "%H:%M %d/%m")
            _title, times = groups.setdefault(row["movieId"], (row["movieTitle"], []))
            item = templates["showtime_item"].format(startTime=time, roomName=row["roomName"])
            if len(times) < 6 and item not in times:
                times.append(item)
        lines = [
            template.format(movieTitle=title, showtimes=", ".join(times))
            for title, times in list(groups.values())[:5]
        ]
        if fallback:
            metrics.guard("showtime_period_fallback")
            period = "/".join(dict.fromkeys(PERIODS[p][2] for p in question_periods(question)))
            lines.insert(0, templates["no_period_showtimes"].format(period=period))
            if selected:
                lines.insert(1, templates["nearest_showtimes"])
        return "\n".join(lines) or templates["empty"]
    statuses = (
        {
            "PAID": "đã thanh toán",
            "PENDING": "chờ thanh toán",
            "FAILED": "thanh toán lỗi",
            "CANCELLED": "đã hủy",
        }
        if name == "get_my_bookings"
        else STATUSES
    )
    return (
        "\n".join(
            template.format(**(r | {"status": statuses.get(r.get("status"), r.get("status"))}))
            for r in rows[:5]
        )
        or templates["empty"]
    )


def describe_results(
    results: list[ToolResult],
    templates: dict[str, str],
    question: str,
    now: datetime,
    calls: list[ToolCallRequest] | None = None,
    *,
    suppress_unavailable: bool = True,
) -> str:
    lines = []
    showtimes: dict[int, str] = {}
    seat_count = sum(r.name == "get_available_seats" and r.ok for r in results)
    seat_lines = 0
    detailed = {"get_movie_details", "search_showtimes", "get_available_seats", "calculate_booking_price"}
    has_results = any(r.ok and r.payload and r.payload.get("data", r.payload) for r in results)
    for index, result in enumerate(results):
        if suppress_unavailable and has_results and result.error in {"not_available", "unknown_tool"}:
            metrics.guard("suppressed_unavailable")
            continue
        if result.name == "search_showtimes" and result.ok and result.payload:
            for group in result.payload["data"]:
                for row in group["showtimes"]:
                    start = showtime_start(row, now)
                    time = start.strftime("%H:%M" if start.date() == now.date() else "%H:%M %d/%m")
                    showtimes[row["id"]] = templates["showtime_item"].format(
                        startTime=time, roomName=row["roomName"]
                    )
        if result.name == "get_available_seats" and result.ok:
            if seat_count > 1 and not asks_for_seats(question):
                metrics.guard("seat_result_limit")
                continue
            if seat_lines >= 5:
                metrics.guard("seat_result_limit")
                continue
            seat_lines += 1
            ident = calls[index].arguments.get("showtime_id") if calls else None
            label = showtimes.get(ident, f"#{ident}") if isinstance(ident, int) else "#?"
            lines.append(describe(result, templates, question, now, showtime=label))
            continue
        later = {r.name for r in results[index + 1 :] if r.ok}
        if result.ok and result.name in {"search_movies", "search_cinemas"} and later & detailed:
            if result.name == "search_cinemas" and "search_showtimes" in later and result.payload:
                rows = result.payload["data"]
                if rows:
                    lines.append(templates["search_cinemas"].format(**rows[0]))
            continue
        lines.append(describe(result, templates, question, now))
    return "\n".join(dict.fromkeys(lines))


class Assistant:
    def __init__(self, settings: Settings, model: LLMClient, executor: Executor):
        self.settings = settings
        self.model = model
        self.executor = executor
        self.templates = ReplyTemplates.load(CONFIG / "reply_templates.yaml")
        self.trace_lock = Lock()

    def empty_search_reply(self, call: ToolCallRequest, context: Context) -> str:
        cinema = call.name == "search_cinemas"
        keyword = call.arguments.get("search" if cinema else "title", "")
        reply = f'Cinezo chưa có rạp khớp "{keyword}".' if cinema else f'Chưa tìm thấy phim "{keyword}".'
        provider = getattr(self.executor, "branch_catalogue", None)
        if cinema and provider:
            names = [name for _, name, _ in provider()][:10]
        else:
            lookup = ToolCallRequest(name=call.name, arguments={} if cinema else {"status": "NOW_SHOWING"})
            found = metrics.tool(lookup.name, lambda: self.executor.execute(lookup, context))
            names = (
                [
                    row["name" if cinema else "title"]
                    for row in (found.payload or {}).get("data", [])[: 10 if cinema else 5]
                ]
                if found.ok
                else []
            )
        if names:
            reply += (" Các rạp hiện có: " if cinema else " Phim đang chiếu: ") + ", ".join(names) + "."
        return reply

    def chat(self, question: str, context: Context, *, original_question: str | None = None) -> Answer:
        agent = context.agent if context.agent in {"customer", "business"} else "customer"
        role = context.role if context.role in {"CLIENT", "STAFF", "MANAGER", "ADMIN"} else "unknown"
        marker = metrics.request_failure.set(None)
        start = perf_counter()
        outcome = "error"
        metrics.inflight.inc()
        try:
            answer = self._chat(question, context, original_question=original_question)
            outcome = metrics.request_failure.get() or (
                answer.behavior
                if answer.behavior in {"clarify", "refuse"}
                else "error"
                if answer.behavior == "invalid"
                else "ok"
            )
            return answer
        except TimeoutError:
            outcome = "timeout"
            raise
        finally:
            metrics.requests.labels(role, agent, outcome).inc()
            metrics.request_duration.labels(agent).observe(perf_counter() - start)
            metrics.inflight.dec()
            metrics.request_failure.reset(marker)

    def _chat(self, question: str, context: Context, *, original_question: str | None = None) -> Answer:
        start = perf_counter()
        now = datetime.now(ZoneInfo(self.settings.timezone))
        original_context = context
        original = original_question if original_question is not None else question
        intent = dialogue.detect(original)
        route = "dialogue" if intent else context.agent
        direct: ToolResult | None = None
        code = None
        provider = getattr(self.executor, "branch_catalogue", None)
        catalogue = None
        business_extension = (
            routing.business_route(question) if context.agent == "business" and not intent else None
        )
        extension_reply = None
        if business_extension:
            route = "business_extension"
            extension_reply = business_routes.execute(
                business_extension, question, context, self.executor, now, self.templates.tool_results
            )
        if context.agent == "business" and not intent and not business_extension:
            code = routing.booking_code(question)
            if code:
                route = "booking"
                lookup = getattr(self.executor, "lookup_booking", None)
                direct = (
                    metrics.tool("lookup_booking", lambda: lookup(code, context))
                    if lookup
                    else ToolResult(name="lookup_booking", ok=False, error="not_available")
                )
            elif routing.has_keywords(question, "reports"):
                route = "business"
                if context.role == "STAFF":
                    route = "staff_reports_denied"
            else:
                route = "customer"
                catalogue = provider() if provider else prompt.branch_catalogue()
                mentioned, _ = business_branch_hints(question, catalogue)
                if context.branch_id is not None and not mentioned:
                    own = next((name for ident, name, _ in catalogue if ident == context.branch_id), None)
                    if own:
                        metrics.guard("branch_context")
                        question += " ở " + own
                context = replace(context, agent="customer", routed_customer=True)
        listing = movie_listing_status(question) if context.agent == "customer" and not intent else None
        if listing:
            # One correct lookup and no cinema needed: a model turn could only add a wrong branch question.
            route = "movie_listing"
            metrics.guard("movie_listing")
            listed = ToolCallRequest(name="search_movies", arguments={"status": listing})
            found = metrics.tool(listed.name, partial(self.executor.execute, listed, context))
            extension_reply = ("", "tool", [listed], [found])
        if intent:
            metrics.guard("dialogue")
        if route == "staff_reports_denied":
            metrics.guard("staff_reports_denied")
        deterministic = bool(intent) or route in {
            "booking",
            "staff_reports_denied",
            "business_extension",
            "movie_listing",
        }
        business = context.agent == "business"
        reply_templates = (
            self.templates
            if business
            else self.templates.model_copy(
                update={
                    "slot_combinations": {
                        k: v
                        for k, v in self.templates.slot_combinations.items()
                        if "confirmation" not in k.split("+")
                    },
                    "slots": {k: v for k, v in self.templates.slots.items() if k != "confirmation"},
                }
            )
        )
        if business and not deterministic:
            provider = getattr(self.executor, "branch_catalogue", None)
            catalogue = provider() if provider else prompt.branch_catalogue()
        system = (
            None
            if deterministic
            else (
                prompt.business_system(
                    now,
                    self.settings.timezone,
                    context.role,
                    context.branch_id,
                    catalogue,
                    self.settings.serving_contract,
                )
                if business
                else prompt.system(
                    now, self.settings.timezone, context.user_id_present, self.settings.serving_contract
                )
            )
        )
        selected_tools = [] if deterministic else prompt.tools(context.agent, self.settings.serving_contract)
        mentioned, branch_search = (
            business_branch_hints(question, catalogue) if business and not deterministic else (set(), None)
        )
        messages = (
            []
            if system is None
            else [
                system,
                ChatMessage(role="user", content=question),
            ]
        )
        events = []
        guard_events: list[dict[str, Any]] = metrics.GuardEvents()
        executed: set[str] = set()
        schemas = {tool["name"]: tool["parameters"] for tool in selected_tools}
        calls: list[ToolCallRequest] = []
        results: list[ToolResult] = [direct] if direct is not None else []
        behavior = "chat" if intent else "invalid"
        reply = dialogue.reply(intent, context, self.executor, self.templates.dialogue) if intent else ""
        if route == "booking" and direct is not None and code is not None:
            reply = render_booking(direct, code, self.templates.tool_results)
            behavior = "tool" if direct.ok else "refuse" if direct.error == "booking_forbidden" else "chat"
        elif route == "staff_reports_denied":
            reply, behavior = self.templates.tool_results["staff_reports_denied"], "refuse"
        if extension_reply is not None:
            reply, behavior, calls, results = extension_reply
        admin_chain_retried = False
        for _ in range(0 if deterministic else self.settings.max_steps):
            with metrics.generation_duration.time():
                output = self.model.chat(messages, selected_tools)
            events.append(dict(raw=output.raw, latency_ms=output.latency_ms))
            content = (
                output.content.strip()
                .removesuffix("<|endoftext|>")
                .rstrip()
                .removesuffix("<|im_end|>")
                .rstrip()
            )
            try:
                pred = parse_prediction(content, selected_tools)
            except ValueError:
                metrics.parse_failures.inc()
                try:
                    malformed = json.loads(content)
                except ValueError:
                    break
                if (
                    isinstance(malformed, dict)
                    and malformed.get("behavior") == "clarify"
                    and not any(r.ok and r.payload and r.payload.get("data", r.payload) for r in results)
                    and dialogue.self_info_fallback(
                        original, "clarify", None, frozenset(), set(self.templates.slots)
                    )
                ):
                    guard_events.append(dict(guard="self_info_fallback", step=len(events)))
                    reply = dialogue.reply("whoami", original_context, self.executor, self.templates.dialogue)
                    behavior, intent, route = "chat", "whoami", "dialogue"
                break
            if pred.behavior == "invalid":
                metrics.parse_failures.inc()
            if pred.behavior != "tool":
                if pred.behavior in {"clarify", "refuse"} and any(
                    r.ok and r.payload and r.payload.get("data", r.payload) for r in results
                ):
                    guard_events.append(
                        dict(guard="ignored_late_behavior", step=len(events), behavior=pred.behavior)
                    )
                    behavior = "tool"
                    break
                if dialogue.self_info_fallback(
                    original, pred.behavior, pred.refuse_reason, pred.slots, set(self.templates.slots)
                ):
                    guard_events.append(dict(guard="self_info_fallback", step=len(events)))
                    reply = dialogue.reply("whoami", original_context, self.executor, self.templates.dialogue)
                    behavior, intent, route = "chat", "whoami", "dialogue"
                    break
                if (
                    business
                    and original_context.role == "ADMIN"
                    and route == "business"
                    and pred.behavior == "clarify"
                    and bool(pred.slots)
                    and pred.slots <= {"branch", "branch_id"}
                    and not mentioned
                    and branch_search is None
                    and not admin_chain_retried
                    and len(events) < self.settings.max_steps
                ):
                    question += " toàn chuỗi"
                    mentioned, branch_search = business_branch_hints(question, catalogue)
                    messages[1] = ChatMessage(role="user", content=question)
                    guard_events.append(
                        dict(guard="admin_default_chain", step=len(events), question=question)
                    )
                    admin_chain_retried = True
                    continue
                if (
                    not business
                    and pred.behavior == "clarify"
                    and unsupported_customer_clarify(pred.slots, question)
                ):
                    guard_events.append(dict(guard="unsupported_customer_clarify", slots=sorted(pred.slots)))
                    behavior, reply = "clarify", CUSTOMER_GUIDANCE
                elif pred.behavior in ("clarify", "refuse"):
                    behavior = pred.behavior
                    reply = render_reply(content, reply_templates)
                break
            behavior = "tool"
            step_calls: list[ToolCallRequest] = []
            step_results: list[ToolResult] = []
            stop = False
            for proposed in pred.calls:
                call = coerce_call(proposed, schemas.get(proposed.name, {}))
                evidence = dict(step=len(events), call=call.model_dump())
                if not business and context.role != "CLIENT" and call.name == "get_my_bookings":
                    guard_events.append(dict(guard="customer_only", **evidence))
                    reply, behavior, stop = self.templates.tool_results["customer_only"], "refuse", True
                    break
                if (
                    business
                    and call.name == "get_occupancy_report"
                    and not routing.has_keywords(question, "occupancy")
                ):
                    guard_events.append(dict(guard="occupancy_to_branch_performance", **evidence))
                    call = ToolCallRequest(name="get_branch_performance", arguments=call.arguments)
                if business:
                    reason = None
                    args = call.arguments.copy()
                    if context.role == "MANAGER":
                        whole_chain = routing.has_keywords(question, "chain_scope")
                        if (
                            context.branch_id is None
                            or whole_chain
                            or any(ident != context.branch_id for ident in mentioned)
                            or ("branch_id" in args and args["branch_id"] != context.branch_id)
                        ):
                            reason = "unauthorized_branch"
                        else:
                            args["branch_id"] = context.branch_id
                    elif context.role != "ADMIN":
                        reason = "unauthorized"
                    elif call.name in BUSINESS_TOOLS and not (
                        call.name == "get_movie_performance" and args.get("sort_by") == "occupancy"
                    ):
                        if len(mentioned) > 1:
                            reason = "clarify_branch"
                        elif branch_search:
                            candidates = [
                                {"id": ident, "name": name}
                                for ident, name, _ in (catalogue or ())
                                if ident in mentioned
                            ]
                            if len(candidates) != 1 or (
                                "branch_id" in args and args["branch_id"] != candidates[0]["id"]
                            ):
                                reason = "clarify_branch"
                            else:
                                args["branch_id"] = candidates[0]["id"]
                        elif mentioned:
                            ident = next(iter(mentioned))
                            if "branch_id" in args and args["branch_id"] != ident:
                                reason = "clarify_branch"
                            else:
                                args["branch_id"] = ident
                        elif "branch_id" in args:
                            reason = "clarify_branch"
                    if reason:
                        guard_events.append(dict(guard=reason, **evidence))
                        behavior = "clarify" if reason == "clarify_branch" else "refuse"
                        content = (
                            json.dumps(dict(behavior="clarify", missing_slots=["branch"]))
                            if behavior == "clarify"
                            else json.dumps(dict(behavior="refuse", refuse_reason=reason))
                        )
                        reply = render_reply(content, reply_templates)
                        stop = True
                        break
                    exact = routing.plain_period(question, now.date())
                    asked = (args.get("start_date"), args.get("end_date"))
                    if exact and None not in asked and asked != exact:
                        # The model may read "tuần này" as the last seven days; reports start on Monday.
                        args["start_date"], args["end_date"] = exact
                        guard_events.append(dict(guard="period_corrected", **evidence))
                    call = ToolCallRequest(name=call.name, arguments=args)
                key = call.name + ":" + json.dumps(call.arguments, sort_keys=True, ensure_ascii=False)
                if key in executed:
                    guard_events.append(dict(guard="repeated_call", **evidence))
                    stop = True
                    break
                if (
                    len(step_calls) >= self.settings.max_calls_per_step
                    or len(calls) >= self.settings.max_calls_total
                ):
                    guard_events.append(dict(guard="call_limit", **evidence))
                    continue
                search = call.arguments.get("search")
                if (
                    call.name == "search_cinemas"
                    and isinstance(search, str)
                    and not cinema_grounded(search, question)
                ):
                    if any(r.ok and r.payload and r.payload.get("data", r.payload) for r in results):
                        # Keep the answer already found instead of replacing it with a branch question.
                        guard_events.append(dict(guard="ignored_late_behavior", **evidence))
                        stop = True
                        break
                    guard_events.append(dict(guard="ungrounded_cinema", **evidence))
                    behavior = "clarify"
                    reply = render_reply('{"behavior":"clarify","missing_slots":["branch"]}', reply_templates)
                    stop = True
                    break
                title = call.arguments.get("title")
                if (
                    call.name == "search_movies"
                    and isinstance(title, str)
                    and not title_grounded(title, question)
                ):
                    guard_events.append(dict(guard_warning="ungrounded_title", **evidence))
                executed.add(key)
                if not business and call.name not in schemas:
                    metrics.guard("dropped_hallucinated_tool")
                result = (
                    metrics.tool(
                        call.name, partial(ToolResult, name=call.name, ok=False, error="not_available")
                    )
                    if not business and call.name not in schemas
                    else metrics.tool(call.name, partial(self.executor.execute, call, context))
                )
                if business:
                    result = with_branch_name(result, catalogue or ())
                calls.append(call)
                results.append(result)
                step_calls.append(call)
                step_results.append(result)
                if (
                    not business
                    and result.ok
                    and result.payload == {"data": []}
                    and (
                        call.name == "search_cinemas"
                        or (call.name == "search_movies" and isinstance(call.arguments.get("title"), str))
                    )
                ):
                    reply = self.empty_search_reply(call, context)
                    guard_events.append(dict(guard="empty_search", **evidence))
                    stop = True
                    break
                if business and result.error in {"unauthorized", "unauthorized_branch"}:
                    behavior = "refuse"
                    reply = render_reply(
                        json.dumps(dict(behavior="refuse", refuse_reason=result.error)), self.templates
                    )
                    stop = True
                    break
            if step_calls:
                messages.append(ChatMessage(role="assistant", content="", tool_calls=tuple(step_calls)))
                messages.extend(
                    ChatMessage(role="tool", name=call.name, content=result.model_dump_json())
                    for call, result in zip(step_calls, step_results, strict=True)
                )
            final_business_report = (
                business
                and bool(step_results)
                and all(r.name in BUSINESS_TOOLS and r.ok for r in step_results)
            )
            if (
                stop
                or final_business_report
                or any(not r.ok for r in results)
                or len(calls) >= self.settings.max_calls_total
            ):
                break
        if not reply:
            reply = describe_results(
                results, self.templates.tool_results, question, now, calls, suppress_unavailable=not business
            )
        if not reply:
            metrics.guard("generic_reply_fallback")
        reply = reply or self.templates.fallbacks["clarify_generic"]
        trace_id = uuid4().hex
        record = dict(
            trace_id=trace_id,
            agent=original_context.agent,
            pipeline_agent=context.agent,
            route=route,
            intent=intent,
            role=context.role,
            branch_id=context.branch_id,
            original_question=original,
            question=question,
            messages=[wire(m) for m in messages],
            steps=events,
            guards=guard_events,
            calls=[c.model_dump() for c in calls],
            results=[(r.name, r.ok, r.error) for r in results],
            reply=reply,
            behavior=behavior,
            latency_ms=round((perf_counter() - start) * 1000),
        )
        if not self.settings.trace_content:
            record = {
                key: record[key]
                for key in (
                    "trace_id",
                    "agent",
                    "pipeline_agent",
                    "route",
                    "intent",
                    "role",
                    "behavior",
                    "latency_ms",
                )
            }
            record["steps"] = len(events)
        secrets = [self.settings.internal_token.get_secret_value(), context.access_token]

        def redact(value: Any) -> Any:
            if isinstance(value, str):
                for secret in secrets:
                    if secret:
                        value = value.replace(secret, "[redacted]")
                return value
            if isinstance(value, list | tuple):
                return [redact(item) for item in value]
            if isinstance(value, dict):
                return {redact(k): redact(v) for k, v in value.items()}
            return value

        line = json.dumps(redact(record), ensure_ascii=False)
        folder = self.settings.trace_dir.expanduser()
        folder.mkdir(mode=0o700, parents=True, exist_ok=True)
        with (
            self.trace_lock,
            open(
                folder / f"{now.date()}-assistant-traces.jsonl",
                "a",
                encoding="utf8",
                opener=lambda path, flags: os.open(path, flags, 0o600),
            ) as stream,
        ):
            stream.write(line + "\n")
        return Answer(reply=reply, behavior=behavior, tool_calls=calls, steps=len(events), trace_id=trace_id)
