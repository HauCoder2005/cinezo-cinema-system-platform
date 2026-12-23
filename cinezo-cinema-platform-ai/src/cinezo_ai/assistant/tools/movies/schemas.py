"""Movie data shown to customers."""

from typing import Any

from pydantic import PositiveInt

from cinezo_ai.assistant.tools.core.parsing import ReadData, project, records


class Trending(ReadData):
    rank: PositiveInt
    movieId: PositiveInt
    title: str
    poster: str | None
    status: str


def movies(raw: Any) -> dict[str, Any]:
    fields = ("id", "title", "durationMinutes", "status")
    return {"data": [project(row, fields) for row in records(raw["data"])[:20]]}


def movie_details(raw: Any) -> dict[str, Any]:
    return {"data": project(raw["data"], ("id", "title", "description", "durationMinutes", "status"))}


def trending(raw: Any) -> dict[str, Any]:
    return {"data": [Trending.model_validate(row).model_dump() for row in raw["data"]]}
