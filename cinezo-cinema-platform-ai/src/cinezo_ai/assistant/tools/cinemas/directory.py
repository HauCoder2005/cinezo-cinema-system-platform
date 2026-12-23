"""Branch names and IDs, so "Hai Bà Trưng" maps to exactly one cinema."""

import re
from threading import Lock
from time import monotonic
from typing import Any

import httpx

from cinezo_ai.assistant.tools.cinemas import paths
from cinezo_ai.assistant.tools.core.client import ApiClient
from cinezo_ai.assistant.tools.core.parsing import records

Branch = tuple[int, str, tuple[str, ...]]
PAGE_SIZE = 50
MAX_PAGES = 100
CACHE_SECONDS = 600


class BranchDirectory:
    def __init__(self, api: ApiClient) -> None:
        self._api = api
        self._branches: tuple[Branch, ...] = ()
        self._expires = 0.0
        self._lock = Lock()

    def branches(self) -> tuple[Branch, ...]:
        """Cache a complete, validated public directory for ten minutes per executor."""
        with self._lock:
            if monotonic() < self._expires:
                return self._branches
            try:
                self._branches = self._load()
                self._expires = monotonic() + CACHE_SECONDS
                return self._branches
            except (httpx.HTTPError, ValueError, KeyError, TypeError, AttributeError):
                return ()

    def _load(self) -> tuple[Branch, ...]:
        found: dict[int, Branch] = {}
        for page in range(1, MAX_PAGES + 1):
            raw = self._api.get(paths.SEARCH, {"page": page, "perPage": PAGE_SIZE})
            rows = records(raw["data"])
            for row in rows:
                branch = parse_branch(row)
                if branch[0] in found:
                    raise ValueError("invalid cinema")
                found[branch[0]] = branch
            total = raw.get("meta", {}).get("total")
            if total is not None and (type(total) is not int or total < len(found)):
                raise ValueError("invalid cinema total")
            if (total is not None and len(found) == total) or (total is None and len(rows) < PAGE_SIZE):
                return tuple(found.values())
            if not rows:
                raise ValueError("incomplete cinema directory")
        raise ValueError("cinema directory too large")


def parse_branch(row: dict[str, Any]) -> Branch:
    ident, name = row["id"], row["name"]
    if type(ident) is not int or ident <= 0 or not isinstance(name, str) or not name.strip():
        raise ValueError("invalid cinema")
    name = name.strip()
    short = re.sub(r"\bCinezo\b", "", name, flags=re.IGNORECASE).strip()
    return ident, name, tuple(dict.fromkeys(alias for alias in (name, short) if alias))
