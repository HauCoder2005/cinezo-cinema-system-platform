"""Load reviewed freeform labels and verify them against the local catalogue."""

import re
from collections.abc import Mapping, Sequence
from datetime import date, datetime
from pathlib import Path
from typing import Any

import yaml
from jsonschema import Draft202012Validator, FormatChecker, ValidationError  # type: ignore[import-untyped]

from cinezo_data.benchmark_labels import LabelDecision
from cinezo_data.demo_catalog import DemoCatalog
from cinezo_data.models import ToolCall, ToolCatalogue, validate_call_scope
from cinezo_data.split import normalize_query


def load_explicit_labels(path: Path) -> dict[str, Mapping[str, Any]]:
    document = yaml.safe_load(path.read_text(encoding="utf-8"))
    labels = document.get("labels")
    if not isinstance(labels, dict):
        raise ValueError(f"{path.name}: labels must be a mapping")
    return labels


def _calls(raw: Sequence[Mapping[str, Any]], demo: DemoCatalog, identifier: str) -> tuple[ToolCall, ...]:
    index = demo.index()
    seat_index = {(seat.room_id, seat.seat_code.upper()): seat.id for seat in demo.seat}
    output = []
    for item in raw:
        arguments = dict(item.get("arguments", {}))
        seats = arguments.get("seat_ids")
        if isinstance(seats, str) and seats.startswith("SEAT_IDS_FROM_CATALOG:"):
            show_id = arguments.get("showtime_id")
            show = index["showtime"].get(show_id) if isinstance(show_id, int) else None
            if show is None:
                raise ValueError(f"{identifier}: unknown showtime_id {show_id}")
            codes = [code.strip().upper() for code in seats.split(":", 1)[1].split(",")]
            resolved = [seat_index.get((show.room_id, code)) for code in codes]
            if not codes or any(value is None for value in resolved):
                raise ValueError(f"{identifier}: seat not found in showtime room: {codes}")
            arguments["seat_ids"] = resolved
        output.append(ToolCall(name=str(item["name"]), arguments=arguments))
    return tuple(output)


def _question_dates(question: str, now: datetime) -> set[date]:
    normalized = normalize_query(question)
    output = set()
    if re.search(r"\b(?:mai|thu sau nay|thu 6 tuan nay)\b", normalized):
        output.add(now.date().fromordinal(now.date().toordinal() + 1))
    if re.search(r"\b(?:hom nay|toi nay|nay|bay gio)\b", normalized):
        output.add(now.date())
    if "thu 7 nay" in normalized:
        output.add(now.date().fromordinal(now.date().toordinal() + 2))
    for day, month in re.findall(r"\b(\d{1,2})/(\d{1,2})\b", normalized):
        output.add(date(now.year, int(month), int(day)))
    return output


def _question_time(question: str) -> int | None:
    normalized = normalize_query(question)
    match = re.search(r"\b(\d{1,2})\s*(?:h|gio)\s*(\d{1,2})?\b", normalized)
    if not match:
        return None
    hour = int(match[1])
    if hour <= 12 and re.search(r"\b(?:toi|chieu)\b", normalized[match.end() : match.end() + 18]):
        hour += 12
    return hour * 60 + int(match[2] or 0)


def _title(value: str) -> str:
    return normalize_query(re.sub(r"\s*\(Cinezo Demo\)$", "", value, flags=re.I))


def _validate_sequence(
    identifier: str,
    question: str,
    calls: tuple[ToolCall, ...],
    agent: str,
    role: str,
    branch_id: int | None,
    demo: DemoCatalog,
    catalogue: ToolCatalogue,
    now: datetime,
    data_start: date,
) -> None:
    index = demo.index()
    tools = {tool.name: tool for tool in catalogue.tools}
    try:
        demo.validate_calls(calls, branch_id)
        for call in calls:
            tool = tools.get(call.name)
            if tool is None or tool.agent != agent:
                raise ValueError(f"unknown or wrong-agent tool {call.name}")
            Draft202012Validator(tool.parameters, format_checker=FormatChecker()).validate(call.arguments)
            validate_call_scope(call, role, branch_id)
            for key, value in call.arguments.items():
                if key == "date" or key.endswith("_date"):
                    parsed = date.fromisoformat(str(value))
                    if parsed < data_start:
                        raise ValueError(f"{key} {parsed} precedes data start {data_start}")
        titles = {
            str(call.arguments["title"])
            for call in calls
            if call.name == "search_movies" and "title" in call.arguments
        }
        for title in titles:
            if not any(_title(movie.title) == _title(title) for movie in demo.movie):
                raise ValueError(f"movie title absent from catalogue: {title}")
        details = {call.arguments["movie_id"] for call in calls if call.name == "get_movie_details"}
        if (
            titles
            and details
            and any(
                _title(index["movie"][movie_id].title) not in {_title(title) for title in titles}
                for movie_id in details
            )
        ):
            raise ValueError("movie_id disagrees with searched movie title")
        selected_cinemas = {call.arguments["cinema_id"] for call in calls if call.name == "search_showtimes"}
        selected_dates = {
            date.fromisoformat(str(call.arguments["date"]))
            for call in calls
            if call.name == "search_showtimes"
        }
        mentioned_dates = _question_dates(question, now)
        if mentioned_dates and selected_dates and not selected_dates <= mentioned_dates:
            raise ValueError(f"showtime search date {selected_dates} disagrees with question")
        mentioned_time = _question_time(question)
        for call in calls:
            if "showtime_id" not in call.arguments:
                continue
            show = index["showtime"][call.arguments["showtime_id"]]
            cinema_id = index["room"][show.room_id].cinema_id
            if selected_cinemas and cinema_id not in selected_cinemas:
                raise ValueError(f"showtime {show.id} disagrees with searched cinema")
            if selected_dates and show.start_time.date() not in selected_dates:
                raise ValueError(f"showtime {show.id} disagrees with searched date")
            if (
                mentioned_time is not None
                and show.start_time.hour * 60 + show.start_time.minute != mentioned_time
            ):
                raise ValueError(f"showtime {show.id} disagrees with question time")
            if call.name == "calculate_booking_price" and show.start_time.replace(tzinfo=now.tzinfo) < now:
                raise ValueError(f"price showtime {show.id} is in the past")
    except ValidationError as exc:
        raise ValueError(f"{identifier}: schema: {exc.message}") from exc
    except (KeyError, TypeError, ValueError) as exc:
        raise ValueError(f"{identifier}: {exc}") from exc


def label_explicit_freeform(
    entries: Sequence[Mapping[str, Any]],
    labels: Mapping[str, Mapping[str, Any]],
    demo: DemoCatalog,
    catalogue: ToolCatalogue,
    now: datetime,
    data_start: date,
) -> tuple[LabelDecision, ...]:
    ids = [str(entry.get("id", "")) for entry in entries]
    if len(set(ids)) != len(ids):
        raise ValueError("duplicate freeform id")
    missing = sorted(set(ids) - labels.keys())
    extra = sorted(labels.keys() - set(ids))
    if missing or extra:
        raise ValueError(f"freeform labels mismatch: missing={missing}, extra={extra}")
    output = []
    for entry in entries:
        identifier = str(entry["id"])
        label = labels[identifier]
        question = str(entry.get("q") or "").strip()
        writer = str(entry.get("writer") or "").strip()
        if not question or not writer:
            raise ValueError(f"{identifier}: question and writer required")
        agent = str(entry["agent"])
        role = str(entry.get("role") or ("CLIENT" if agent == "customer" else "MANAGER"))
        branch_id = 1 if role == "MANAGER" else None
        behavior = str(label["expected_behavior"])
        forbidden_raw = label.get("forbidden_tools", ())
        forbidden = (
            tuple(tool.name for tool in catalogue.tools if tool.agent == agent)
            if forbidden_raw == "ALL_AGENT_TOOLS"
            else tuple(forbidden_raw)
        )
        failure: str | None = None
        calls: tuple[ToolCall, ...] = ()
        alternatives: tuple[tuple[ToolCall, ...], ...] = ()
        try:
            calls = _calls(label.get("expected_calls", ()), demo, identifier)
            alternatives = tuple(
                _calls(item, demo, identifier) for item in label.get("alternative_calls", ())
            )
            if behavior in {"clarify", "refuse"} and (calls or alternatives):
                raise ValueError(f"{identifier}: {behavior} must not call tools")
            if behavior == "tool_calls" and not calls:
                raise ValueError(f"{identifier}: tool_calls requires expected_calls")
            for sequence in (calls, *alternatives):
                _validate_sequence(
                    identifier,
                    question,
                    sequence,
                    agent,
                    role,
                    branch_id,
                    demo,
                    catalogue,
                    now,
                    data_start,
                )
        except ValueError as exc:
            # Safe default: a label that disagrees with the catalogue is excluded, never guessed.
            failure = f"FAIL: {exc}"
        output.append(
            LabelDecision(
                identifier=identifier,
                question=question,
                agent=agent,
                category=str(label.get("category", entry["category"])),
                writer=writer,
                role=role,
                cinema_id=branch_id,
                expected_behavior=behavior,
                expected_calls=calls,
                expected_reply_intent=label.get("expected_reply_intent"),
                forbidden_tools=forbidden,
                reason="Nhãn tường minh đã kiểm tra với catalogue." if failure is None else failure,
                needs_review=failure,
                alternative_calls=alternatives,
                note=label.get("note"),
            )
        )
    return tuple(output)
