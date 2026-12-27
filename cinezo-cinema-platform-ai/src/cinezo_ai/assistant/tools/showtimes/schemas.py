from datetime import date, datetime, time
from typing import Any

from cinezo_ai.assistant.tools.core.parsing import project, records


def _showtime(row: dict[str, Any], day: date | None) -> dict[str, Any]:
    selected = project(row, ("id", "startTime", "roomName"))
    value = selected["startTime"]
    # The public API returns HH:mm; rendering and expiry filtering need the queried date too.
    if "T" in value or " " in value:
        start = datetime.fromisoformat(value)
    else:
        if day is None:
            raise ValueError("clock-only showtime requires the query date")
        start = datetime.combine(day, time.fromisoformat(value))
    selected["startTime"] = start.isoformat()
    return selected


def showtimes(raw: Any, requested_date: str | None = None) -> dict[str, Any]:
    day = date.fromisoformat(requested_date) if requested_date is not None else None
    return {
        "data": [
            {
                **project(group, ("movieTitle", "movieId")),
                "showtimes": [_showtime(show, day) for show in records(group["showtimes"])[:20]],
            }
            for group in records(raw)[:20]
        ]
    }


def available_seats(raw: Any) -> dict[str, Any]:
    available = [
        seat
        for row in records(raw["rows"])
        for seat in records(row["seats"])
        if seat["status"] == "AVAILABLE"
    ]
    return {
        "availableCount": len(available),
        "availableSeats": [project(seat, ("id", "code")) for seat in available[:20]],
    }
