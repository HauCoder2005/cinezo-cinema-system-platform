import json
from dataclasses import dataclass, field
from typing import Any, Protocol

import httpx
from jsonschema import Draft202012Validator, FormatChecker  # type: ignore[import-untyped]

from cinezo_ai.eval_first_turn import _parameter_value
from cinezo_ai.llm import ToolCallRequest
from cinezo_ai.mock_tools import ToolDefinition, ToolResult


@dataclass(frozen=True)
class Context:
    role: str
    user_id_present: bool
    access_token: str | None = field(default=None, repr=False)


class Executor(Protocol):
    def execute(self, call: ToolCallRequest, context: Context) -> ToolResult: ...


def coerce_call(call: ToolCallRequest, parameters: dict[str, Any]) -> ToolCallRequest:
    props = parameters.get("properties", {})
    return ToolCallRequest(
        name=call.name,
        arguments={
            k: _parameter_value(v, props.get(k, {})) if isinstance(v, str) else v
            for k, v in call.arguments.items()
        },
    )


def validated(
    call: ToolCallRequest, context: Context, catalogue: tuple[ToolDefinition, ...]
) -> ToolCallRequest | ToolResult:
    tool = next((t for t in catalogue if t.name == call.name and t.agent == "customer"), None)
    error = None
    if tool is None:
        error = "unknown_tool"
    elif context.role != "CLIENT" or context.role not in tool.allowed_roles:
        error = "unauthorized"
    else:
        checked = coerce_call(call, tool.parameters)
        args = checked.arguments
        if not Draft202012Validator(tool.parameters, format_checker=FormatChecker()).is_valid(args):
            error = "invalid_arguments"
        elif call.name in ("search_policy", "get_trending_movies"):
            error = "not_available"
        else:
            return ToolCallRequest(name=call.name, arguments=args)
    return ToolResult(name=call.name, ok=False, error=error)


def records(value: Any) -> list[dict[str, Any]]:
    if not isinstance(value, list) or not all(isinstance(row, dict) for row in value):
        raise ValueError("expected records")
    return value


def project(row: dict[str, Any], fields: tuple[str, ...]) -> dict[str, Any]:
    numbers = {
        "id",
        "movieId",
        "durationMinutes",
        "basePrice",
        "seatExtraPrice",
        "comboPrice",
        "productPrice",
        "holidaySurcharge",
        "discountAmount",
        "totalPrice",
    }
    selected = {}
    for key in fields:
        value = row[key]
        if key in numbers:
            if isinstance(value, bool) or not isinstance(value, (int, float)):
                raise ValueError("invalid numeric field")
        elif not isinstance(value, str):
            raise ValueError("invalid text field")
        selected[key] = value
    return selected


def result(name: str, raw: Any) -> ToolResult:
    """Validate required display fields before passing backend data to the model."""
    try:
        data: dict[str, Any]
        fields = {
            "search_movies": ("id", "title", "durationMinutes", "status"),
            "search_cinemas": ("id", "name", "address"),
            "get_my_bookings": ("movieTitle", "bookingCode", "status"),
        }
        if name in fields:
            rows = raw["data"]
            if not isinstance(rows, list):
                raise ValueError
            data = {"data": [project(r, fields[name]) for r in records(rows)[:20]]}
        elif name == "get_movie_details":
            data = {"data": project(raw["data"], ("id", "title", "description", "durationMinutes", "status"))}
        elif name == "search_showtimes":
            if not isinstance(raw, list):
                raise ValueError
            data = {
                "data": [
                    {
                        **project(g, ("movieTitle", "movieId")),
                        "showtimes": [
                            project(s, ("id", "startTime", "roomName")) for s in records(g["showtimes"])[:20]
                        ],
                    }
                    for g in records(raw)[:20]
                ]
            }
        elif name == "get_available_seats":
            available = [
                s for row in records(raw["rows"]) for s in records(row["seats"]) if s["status"] == "AVAILABLE"
            ]
            data = {
                "availableCount": len(available),
                "availableSeats": [project(s, ("id", "code")) for s in available[:20]],
            }
        else:
            data = project(raw, ("basePrice", "seatExtraPrice", "comboPrice", "totalPrice"))
            for k in ("productPrice", "holidaySurcharge", "discountAmount"):
                if k in raw:
                    data.update(project(raw, (k,)))
        return ToolResult(name=name, ok=True, payload=data)
    except (KeyError, TypeError, ValueError):
        return ToolResult(name=name, ok=False, error="backend_error")


class BackendToolExecutor:
    def __init__(self, catalogue: tuple[ToolDefinition, ...], client: httpx.Client):
        self.catalogue = catalogue
        self.client = client

    def execute(self, call: ToolCallRequest, context: Context) -> ToolResult:
        checked = validated(call, context, self.catalogue)
        if isinstance(checked, ToolResult):
            return checked
        name, args = checked.name, checked.arguments.copy()
        headers = {}
        if name in ("calculate_booking_price", "get_my_bookings"):
            if not context.user_id_present or not context.access_token:
                return ToolResult(name=name, ok=False, error="unauthorized")
            headers["Authorization"] = "Bearer " + context.access_token
        paths = {
            "search_movies": "/api/public/movies",
            "search_cinemas": "/api/public/cinemas",
            "search_showtimes": "/api/showtimes/public",
            "get_my_bookings": "/api/users/me/bookings",
            "calculate_booking_price": "/api/bookings/calculate",
        }
        if name == "get_movie_details":
            path = f"/api/public/movie-detail/{args.pop('movie_id')}"
        elif name == "get_available_seats":
            path = f"/api/showtimes/{args.pop('showtime_id')}/seats"
        else:
            path = paths[name]
        if name in ("search_movies", "search_cinemas", "get_my_bookings"):
            args.setdefault("page", 1)
            args.setdefault("per_page", 10)
        keys = {
            "per_page": "perPage",
            "movie_id": "movieId",
            "cinema_id": "cinemaId",
            "seat_ids": "seatIds",
            "showtime_id": "showtimeId",
            "voucher_code": "voucherCode",
        }
        params = {keys.get(k, k): v for k, v in args.items()}
        try:
            if name == "calculate_booking_price":
                request = self.client.build_request("POST", path, json=params, headers=headers)
            else:
                request = self.client.build_request("GET", path, params=params, headers=headers)
            request.headers.pop("cookie", None)
            response = self.client.send(request, follow_redirects=False)
            response.raise_for_status()
            return result(name, response.json())
        except httpx.TimeoutException:
            error = "timeout"
        except httpx.HTTPStatusError as exc:
            error = {401: "unauthorized", 403: "unauthorized", 404: "not_found"}.get(
                exc.response.status_code, "backend_error"
            )
        except (httpx.HTTPError, json.JSONDecodeError, UnicodeError):
            error = "backend_error"
        return ToolResult(name=name, ok=False, error=error)
