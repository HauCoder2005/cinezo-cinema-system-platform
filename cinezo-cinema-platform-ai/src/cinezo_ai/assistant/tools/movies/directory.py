"""Titles a manager may name in a marketing request."""

import httpx

from cinezo_ai.assistant.enums import MovieStatus
from cinezo_ai.assistant.tools.core.client import ApiClient
from cinezo_ai.assistant.tools.core.parsing import records
from cinezo_ai.assistant.tools.movies import paths

PAGE_SIZE = 50
MAX_PAGES = 10


def movie_directory(api: ApiClient) -> tuple[tuple[int, str], ...]:
    try:
        movies = []
        for page in range(1, MAX_PAGES + 1):
            rows = records(api.get(paths.SEARCH, {"page": page, "perPage": PAGE_SIZE})["data"])
            for row in rows:
                if type(row["id"]) is not int or row["id"] < 1 or not isinstance(row["title"], str):
                    raise ValueError("invalid movie")
                if row.get("status") in {MovieStatus.NOW_SHOWING, MovieStatus.COMING_SOON}:
                    movies.append((row["id"], row["title"]))
            if len(rows) < PAGE_SIZE:
                return tuple(movies)
        return ()
    except (httpx.HTTPError, ValueError, KeyError, TypeError):
        return ()
