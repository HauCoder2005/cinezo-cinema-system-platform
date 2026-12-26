"""The only module that talks HTTP. Turns transport failures into tool errors."""

from collections.abc import Callable, Mapping
from typing import Any

import httpx

from cinezo_ai.assistant import metrics
from cinezo_ai.assistant.enums import ToolError
from cinezo_ai.mock_tools import ToolResult

INVALID_DATA = (ValueError, KeyError, TypeError, OverflowError)


class ApiClient:
    def __init__(self, http: httpx.Client, *, draft_timeout_s: float) -> None:
        self.http = http
        self.draft_timeout_s = draft_timeout_s

    def get(self, path: str, params: Mapping[str, Any] | None = None, token: str | None = None) -> Any:
        return self._send(self.http.build_request("GET", path, params=dict(params or {})), token)

    def post(
        self, path: str, body: Mapping[str, Any], token: str | None, *, timeout_s: float | None = None
    ) -> Any:
        timeout = httpx.USE_CLIENT_DEFAULT if timeout_s is None else timeout_s
        return self._send(self.http.build_request("POST", path, json=dict(body), timeout=timeout), token)

    def _send(self, request: httpx.Request, token: str | None) -> Any:
        # Only the caller's own token may leave: never a shared cookie or a client-level header.
        request.headers.pop("cookie", None)
        request.headers.pop("authorization", None)
        if token:
            request.headers["Authorization"] = "Bearer " + token
        response = self.http.send(request, follow_redirects=False)
        response.raise_for_status()
        return response.json()


def attempt(name: str, load: Callable[[], dict[str, Any]], errors: Mapping[int, str]) -> ToolResult:
    """Run one lookup; errors maps the HTTP statuses that have their own reply."""
    error: str
    try:
        return ToolResult(name=name, ok=True, payload=load())
    except httpx.TimeoutException:
        error = ToolError.TIMEOUT
    except httpx.HTTPStatusError as exc:
        status = exc.response.status_code
        metrics.http_failure.set("client_error" if status < 500 else "server_error")
        error = errors.get(status, ToolError.BACKEND_ERROR)
    except httpx.HTTPError:
        metrics.http_failure.set("exception")
        error = ToolError.BACKEND_ERROR
    except INVALID_DATA:
        error = ToolError.BACKEND_ERROR
    return ToolResult(name=name, ok=False, error=error)
