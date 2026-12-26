from typing import Any

from cinezo_ai.assistant.tools.core.parsing import project, records


def showtimes(raw: Any) -> dict[str, Any]:
    return {
        "data": [
            {
                **project(group, ("movieTitle", "movieId")),
                "showtimes": [
                    project(show, ("id", "startTime", "roomName"))
                    for show in records(group["showtimes"])[:20]
                ],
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
