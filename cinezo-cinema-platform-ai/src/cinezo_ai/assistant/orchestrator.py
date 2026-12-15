import json
import os
import re
import unicodedata
from datetime import datetime
from threading import Lock
from time import perf_counter
from typing import Any
from uuid import uuid4
from zoneinfo import ZoneInfo

from pydantic import BaseModel

from cinezo_ai.assistant import prompt
from cinezo_ai.assistant.guards import asks_for_seats, cinema_grounded, title_grounded
from cinezo_ai.assistant.model import wire
from cinezo_ai.assistant.settings import ROOT, Settings
from cinezo_ai.assistant.tools import Context, Executor, coerce_call
from cinezo_ai.eval_first_turn import parse_prediction
from cinezo_ai.llm import ChatMessage, LLMClient, ToolCallRequest
from cinezo_ai.mock_tools import ToolResult
from cinezo_ai.reply_renderer import ReplyTemplates, render_reply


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
        return templates.get(result.error or "", templates["backend_error"])
    name, data = result.name, result.payload
    template = templates[name]
    if name == "calculate_booking_price":
        details = "".join(
            f" {label} {data[key]} đồng."
            for key, label in (
                ("productPrice", "Sản phẩm"),
                ("holidaySurcharge", "Phụ thu lễ"),
                ("discountAmount", "Giảm giá"),
            )
            if key in data
        )
        return template.format(**data, details=details)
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
        else {"NOW_SHOWING": "đang chiếu", "COMING_SOON": "sắp chiếu"}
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
) -> str:
    lines = []
    showtimes: dict[int, str] = {}
    seat_count = sum(r.name == "get_available_seats" and r.ok for r in results)
    seat_lines = 0
    detailed = {"get_movie_details", "search_showtimes", "get_available_seats", "calculate_booking_price"}
    for index, result in enumerate(results):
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
                continue
            if seat_lines >= 5:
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
        self.templates = ReplyTemplates.load(ROOT / "configs/reply_templates.yaml")
        self.trace_lock = Lock()

    def chat(self, question: str, context: Context) -> Answer:
        start = perf_counter()
        now = datetime.now(ZoneInfo(self.settings.timezone))
        messages = [
            prompt.system(now, self.settings.timezone, context.user_id_present),
            ChatMessage(role="user", content=question),
        ]
        events = []
        guard_events: list[dict[str, Any]] = []
        executed: set[str] = set()
        schemas = {tool["name"]: tool["parameters"] for tool in prompt.tools()}
        calls: list[ToolCallRequest] = []
        results: list[ToolResult] = []
        behavior = "invalid"
        reply = ""
        for _ in range(self.settings.max_steps):
            output = self.model.chat(messages, prompt.tools())
            events.append(dict(raw=output.raw, latency_ms=output.latency_ms))
            content = (
                output.content.strip()
                .removesuffix("<|endoftext|>")
                .rstrip()
                .removesuffix("<|im_end|>")
                .rstrip()
            )
            try:
                pred = parse_prediction(content, prompt.tools())
            except ValueError:
                break
            if pred.behavior != "tool":
                if pred.behavior in ("clarify", "refuse"):
                    behavior = pred.behavior
                    reply = render_reply(content, self.templates)
                break
            behavior = "tool"
            step_calls: list[ToolCallRequest] = []
            step_results: list[ToolResult] = []
            stop = False
            for proposed in pred.calls:
                call = coerce_call(proposed, schemas.get(proposed.name, {}))
                evidence = dict(step=len(events), call=call.model_dump())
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
                    guard_events.append(dict(guard="ungrounded_cinema", **evidence))
                    behavior = "clarify"
                    reply = render_reply('{"behavior":"clarify","missing_slots":["branch"]}', self.templates)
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
                result = self.executor.execute(call, context)
                calls.append(call)
                results.append(result)
                step_calls.append(call)
                step_results.append(result)
            if step_calls:
                messages.append(ChatMessage(role="assistant", content="", tool_calls=tuple(step_calls)))
                messages.extend(
                    ChatMessage(role="tool", name=call.name, content=result.model_dump_json())
                    for call, result in zip(step_calls, step_results, strict=True)
                )
            if stop or any(not r.ok for r in results) or len(calls) >= self.settings.max_calls_total:
                break
        if not reply:
            reply = describe_results(results, self.templates.tool_results, question, now, calls)
        reply = reply or self.templates.fallbacks["clarify_generic"]
        trace_id = uuid4().hex
        record = dict(
            trace_id=trace_id,
            messages=[wire(m) for m in messages],
            steps=events,
            guards=guard_events,
            calls=[c.model_dump() for c in calls],
            results=[(r.name, r.ok, r.error) for r in results],
            reply=reply,
            behavior=behavior,
            latency_ms=round((perf_counter() - start) * 1000),
        )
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
