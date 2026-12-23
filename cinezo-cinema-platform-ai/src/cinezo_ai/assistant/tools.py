import math
import re
from dataclasses import dataclass, field
from datetime import date
from threading import Lock
from time import monotonic
from typing import Any, Protocol

import httpx
from jsonschema import Draft202012Validator, FormatChecker  # type: ignore[import-untyped]

from cinezo_ai.assistant import metrics
from cinezo_ai.assistant.business_catalogue import NAMES, definitions
from cinezo_ai.assistant.read_api import Policy, Trending, booking_data, occupancy_data, report_data
from cinezo_ai.eval_first_turn import _parameter_value
from cinezo_ai.llm import ToolCallRequest
from cinezo_ai.mock_tools import ToolDefinition, ToolResult


@dataclass(frozen=True)
class Context:
    role: str
    user_id_present: bool
    access_token: str | None = field(default=None, repr=False)
    agent: str = "customer"
    branch_id: int | None = None
    display_name: str | None = None
    routed_customer: bool = False
    period_override: str | None = None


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
    tool = next(
        (t for t in (*catalogue, *definitions()) if t.name == call.name and t.agent == context.agent), None
    )
    error = None
    if tool is None:
        error = "unknown_tool"
    elif call.name == "get_my_bookings" and context.role != "CLIENT":
        error = "customer_only"
    elif not (
        context.routed_customer
        and context.agent == "customer"
        and context.role in {"STAFF", "MANAGER", "ADMIN"}
    ) and (
        context.role not in tool.allowed_roles
        or (context.agent, context.role)
        not in {
            ("customer", "CLIENT"),
            ("business", "ADMIN"),
            ("business", "MANAGER"),
        }
    ):
        error = "unauthorized"
    else:
        checked = coerce_call(call, tool.parameters)
        args = checked.arguments.copy()
        if context.agent == "business" and context.role == "MANAGER":
            if context.branch_id is None or ("branch_id" in args and args["branch_id"] != context.branch_id):
                return ToolResult(name=call.name, ok=False, error="unauthorized_branch")
            args["branch_id"] = context.branch_id
        if not Draft202012Validator(tool.parameters, format_checker=FormatChecker()).is_valid(args):
            error = "invalid_arguments"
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


BUSINESS_REPORTS = {
    "get_revenue_report",
    "compare_revenue_periods",
    "get_branch_performance",
    "get_movie_performance",
    "get_occupancy_report",
}

BUSINESS_TOOLS = (
    BUSINESS_REPORTS
    | {
        "get_occupancy_report",
        "get_promotion_performance",
        "forecast_revenue",
        "predict_occupancy",
    }
    | NAMES
)


def business_metrics(row: dict[str, Any], labels: tuple[str, ...] = ()) -> dict[str, Any]:
    selected = {}
    for key in (*labels, "totalRevenue", "totalTicketsSold", "totalPaidBookings"):
        value = row[key]
        if key.endswith(("Name", "Title")):
            if not isinstance(value, str) or not value.strip():
                raise ValueError("invalid label")
        elif isinstance(value, bool) or not isinstance(value, int | float) or not math.isfinite(value):
            raise ValueError("invalid metric")
        elif value < 0 or (key != "totalRevenue" and not isinstance(value, int)):
            raise ValueError("invalid count")
        selected[key] = value
    return selected


def business_report(raw: Any, start: str, end: str, branch: int | None, movie: int | None) -> dict[str, Any]:
    data = raw["data"]
    scope = data["filter"]
    if (scope["startDate"], scope["endDate"], scope["cinemaId"], scope["movieId"]) != (
        start,
        end,
        branch,
        movie,
    ):
        raise ValueError("report scope mismatch")
    cinemas = [business_metrics(r, ("cinemaId", "cinemaName")) for r in records(data["cinemaRevenueRanking"])]
    movies = [business_metrics(r, ("movieId", "movieTitle")) for r in records(data["movieRevenueRanking"])]
    if branch is not None and any(r["cinemaId"] != branch for r in cinemas):
        raise ValueError("branch scope mismatch")
    if movie is not None and any(r["movieId"] != movie for r in movies):
        raise ValueError("movie scope mismatch")
    return dict(
        startDate=start,
        endDate=end,
        branchName=(cinemas[0]["cinemaName"] if cinemas else f"Chi nhánh #{branch}")
        if branch is not None
        else "Toàn chuỗi",
        summary=business_metrics(data["summary"]),
        movies=movies,
        cinemas=cinemas,
    )


class BackendToolExecutor:
    def __init__(
        self, catalogue: tuple[ToolDefinition, ...], client: httpx.Client, *, draft_timeout_s: float = 120
    ):
        self.catalogue = catalogue
        self.client = client
        self.draft_timeout_s = draft_timeout_s
        self._branches: tuple[tuple[int, str, tuple[str, ...]], ...] = ()
        self._branches_expires = 0.0
        self._branches_lock = Lock()

    def execute(self, call: ToolCallRequest, context: Context) -> ToolResult:
        checked = validated(call, context, self.catalogue)
        if isinstance(checked, ToolResult):
            return checked
        if context.agent == "business":
            return self.business(checked, context)
        name, args = checked.name, checked.arguments.copy()
        headers = (
            {"Authorization": "Bearer " + context.access_token}
            if context.routed_customer and context.access_token
            else {}
        )
        if name in ("get_trending_movies", "search_policy"):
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
        if name == "search_policy":
            path = "/api/public/policies"
        elif name == "get_trending_movies":
            path = "/api/public/movies/trending"
        elif name == "get_movie_details":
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
            if name in ("get_trending_movies", "search_policy"):
                request.headers.pop("authorization", None)
            response = self.client.send(request, follow_redirects=False)
            response.raise_for_status()
            if name == "get_trending_movies":
                rows = [Trending.model_validate(row).model_dump() for row in response.json()["data"]]
                return ToolResult(name=name, ok=True, payload={"data": rows})
            if name == "search_policy":
                policy = Policy.model_validate(response.json()["data"])
                if policy.topic != args["topic"]:
                    raise ValueError("policy mismatch")
                return ToolResult(name=name, ok=True, payload=policy.model_dump())
            return result(name, response.json())
        except httpx.TimeoutException:
            error = "timeout"
        except httpx.HTTPStatusError as exc:
            metrics.http_failure.set("client_error" if exc.response.status_code < 500 else "server_error")
            error = {
                400: "invalid_arguments",
                401: "unauthorized",
                403: "unauthorized",
                404: "not_found",
            }.get(exc.response.status_code, "backend_error")
        except (httpx.HTTPError, ValueError, KeyError, TypeError) as exc:
            if isinstance(exc, httpx.HTTPError):
                metrics.http_failure.set("exception")
            error = "backend_error"
        return ToolResult(name=name, ok=False, error=error)

    def branch_catalogue(self) -> tuple[tuple[int, str, tuple[str, ...]], ...]:
        """Cache a complete, validated public directory for ten minutes per executor."""
        with self._branches_lock:
            if monotonic() < self._branches_expires:
                return self._branches
            try:
                branches: dict[int, tuple[int, str, tuple[str, ...]]] = {}
                for page in range(1, 101):
                    raw = self._business_get("/api/public/cinemas", {"page": page, "perPage": 50}, None)
                    rows = records(raw["data"])
                    for row in rows:
                        ident, name = row["id"], row["name"]
                        if (
                            isinstance(ident, bool)
                            or not isinstance(ident, int)
                            or ident <= 0
                            or not isinstance(name, str)
                            or not name.strip()
                            or ident in branches
                        ):
                            raise ValueError("invalid cinema")
                        name = name.strip()
                        short = re.sub(r"\bCinezo\b", "", name, flags=re.IGNORECASE).strip()
                        aliases = tuple(dict.fromkeys(alias for alias in (name, short) if alias))
                        branches[ident] = (ident, name, aliases)
                    total = raw.get("meta", {}).get("total")
                    if total is not None and (
                        isinstance(total, bool) or not isinstance(total, int) or total < len(branches)
                    ):
                        raise ValueError("invalid cinema total")
                    if (total is not None and len(branches) == total) or (total is None and len(rows) < 50):
                        self._branches = tuple(branches.values())
                        self._branches_expires = monotonic() + 600
                        return self._branches
                    if not rows:
                        raise ValueError("incomplete cinema directory")
                raise ValueError("cinema directory too large")
            except (httpx.HTTPError, ValueError, KeyError, TypeError, AttributeError):
                return ()

    def _business_get(self, path: str, params: dict[str, Any], token: str | None) -> Any:
        headers = {"Authorization": "Bearer " + token} if token else {}
        request = self.client.build_request("GET", path, params=params, headers=headers)
        request.headers.pop("cookie", None)
        response = self.client.send(request, follow_redirects=False)
        response.raise_for_status()
        return response.json()

    def movie_catalogue(self) -> tuple[tuple[int, str], ...]:
        try:
            movies = []
            for page in range(1, 11):
                raw = self._business_get("/api/public/movies", {"page": page, "perPage": 50}, None)
                rows = records(raw["data"])
                for row in rows:
                    if type(row["id"]) is not int or row["id"] < 1 or not isinstance(row["title"], str):
                        raise ValueError("invalid movie")
                    if row.get("status") in {"NOW_SHOWING", "COMING_SOON"}:
                        movies.append((row["id"], row["title"]))
                if len(rows) < 50:
                    return tuple(movies)
            return ()
        except (httpx.HTTPError, ValueError, KeyError, TypeError):
            return ()

    def lookup_booking(self, code: str, context: Context) -> ToolResult:
        name = "lookup_booking"
        if context.agent != "business" or context.role not in {"ADMIN", "MANAGER", "STAFF"}:
            return ToolResult(name=name, ok=False, error="booking_forbidden")
        if not re.fullmatch(r"BK[0-9]{8}", code) or not context.access_token or not context.user_id_present:
            return ToolResult(name=name, ok=False, error="booking_forbidden")
        try:
            raw = self._business_get(f"/api/admin/bookings/assistant/{code}", {}, context.access_token)
            return ToolResult(
                name=name, ok=True, payload=booking_data(raw, code, context.role, context.branch_id)
            )
        except httpx.TimeoutException:
            error = "timeout"
        except httpx.HTTPStatusError as exc:
            metrics.http_failure.set("client_error" if exc.response.status_code < 500 else "server_error")
            error = {404: "booking_not_found", 403: "booking_forbidden", 401: "booking_forbidden"}.get(
                exc.response.status_code, "backend_error"
            )
        except (httpx.HTTPError, ValueError, KeyError, TypeError) as exc:
            if isinstance(exc, httpx.HTTPError):
                metrics.http_failure.set("exception")
            error = "backend_error"
        return ToolResult(name=name, ok=False, error=error)

    def business(self, call: ToolCallRequest, context: Context) -> ToolResult:
        name, args = call.name, call.arguments
        if name in EXTENDED_PATHS:
            return self.extended(call, context)
        if name not in BUSINESS_REPORTS or (
            name == "get_movie_performance" and args.get("sort_by") == "occupancy"
        ):
            return ToolResult(name=name, ok=False, error="not_available")
        if not context.user_id_present or not context.access_token:
            return ToolResult(name=name, ok=False, error="unauthorized")
        try:
            if name == "get_occupancy_report":
                if "movie_id" in args:
                    return ToolResult(name=name, ok=False, error="not_available")
                start, end = args["start_date"], args["end_date"]
                if date.fromisoformat(start) > date.fromisoformat(end):
                    return ToolResult(name=name, ok=False, error="invalid_arguments")
                occupancy_params = {"startDate": start, "endDate": end}
                if "branch_id" in args:
                    occupancy_params["cinemaId"] = args["branch_id"]
                raw = self._business_get(
                    "/api/admin/dashboard/reports/occupancy", occupancy_params, context.access_token
                )
                return ToolResult(
                    name=name, ok=True, payload=occupancy_data(raw, start, end, args.get("branch_id"))
                )
            periods = (
                [
                    (args["first_start_date"], args["first_end_date"]),
                    (args["second_start_date"], args["second_end_date"]),
                ]
                if name == "compare_revenue_periods"
                else [(args["start_date"], args["end_date"])]
            )
            if any(date.fromisoformat(start) > date.fromisoformat(end) for start, end in periods):
                return ToolResult(name=name, ok=False, error="invalid_arguments")
            reports = []
            for start, end in periods:
                params: dict[str, Any] = {"startDate": start, "endDate": end}
                if "branch_id" in args:
                    params["cinemaId"] = args["branch_id"]
                if "movie_id" in args:
                    params["movieId"] = args["movie_id"]
                raw = self._business_get("/api/admin/dashboard/reports/revenue", params, context.access_token)
                reports.append(business_report(raw, start, end, args.get("branch_id"), args.get("movie_id")))
            if name == "get_movie_performance":
                key = (
                    "totalRevenue" if args.get("sort_by", "tickets_sold") == "revenue" else "totalTicketsSold"
                )
                reports[0]["movies"] = sorted(reports[0]["movies"], key=lambda r: (-r[key], r["movieId"]))[
                    : args.get("limit", 10)
                ]
                reports[0].pop("cinemas", None)
            elif name == "get_branch_performance":
                reports[0]["cinemas"] = sorted(
                    reports[0]["cinemas"], key=lambda r: (-r["totalRevenue"], r["cinemaId"])
                )[:20]
                reports[0].pop("movies", None)
            else:
                for report in reports:
                    report.pop("movies", None)
                    report.pop("cinemas", None)
            return ToolResult(name=name, ok=True, payload={"reports": reports})
        except httpx.TimeoutException:
            error = "timeout"
        except httpx.HTTPStatusError as exc:
            metrics.http_failure.set("client_error" if exc.response.status_code < 500 else "server_error")
            error = (
                "occupancy_range"
                if name == "get_occupancy_report" and exc.response.status_code == 400
                else "unauthorized_branch"
                if exc.response.status_code == 403
                else "backend_error"
            )
        except (httpx.HTTPError, ValueError, KeyError, TypeError, OverflowError) as exc:
            if isinstance(exc, httpx.HTTPError):
                metrics.http_failure.set("exception")
            error = "backend_error"
        return ToolResult(name=name, ok=False, error=error)

    def extended(self, call: ToolCallRequest, context: Context) -> ToolResult:
        checked = validated(call, context, self.catalogue)
        if isinstance(checked, ToolResult):
            return checked
        name, args = checked.name, checked.arguments
        if (
            context.role not in {"ADMIN", "MANAGER"}
            or not context.access_token
            or not context.user_id_present
        ):
            return ToolResult(name=name, ok=False, error="unauthorized")
        try:
            if "start_date" in args and "end_date" in args:
                span = (date.fromisoformat(args["end_date"]) - date.fromisoformat(args["start_date"])).days
                if span < 0 or span >= 92:
                    return ToolResult(name=name, ok=False, error="invalid_arguments")
            keys = {
                "branch_id": "cinemaId",
                "movie_id": "movieId",
                "start_date": "startDate",
                "end_date": "endDate",
                "promotion_code": "code",
                "horizon_days": "horizonDays",
            }
            params = {keys.get(k, k): v for k, v in args.items()}
            if name == "draft_marketing_copy":
                request = self.client.build_request(
                    "POST",
                    EXTENDED_PATHS[name],
                    timeout=self.draft_timeout_s,
                    json=params,
                    headers={"Authorization": "Bearer " + context.access_token},
                )
                request.headers.pop("cookie", None)
                response = self.client.send(request, follow_redirects=False)
                response.raise_for_status()
                from cinezo_ai.assistant.marketing import MODELS, NOTICE
                from cinezo_ai.assistant.read_api import Brief

                raw = response.json()["data"]
                brief = Brief.model_validate(raw["brief"])
                if brief.cinemaId != args.get("branch_id") or brief.movie.movieId != args["movie_id"]:
                    raise ValueError("draft scope mismatch")
                draft = MODELS[args["channel"]].model_validate(raw["drafts"]).model_dump()
                source = raw["source"]
                if source not in {"model", "template"}:
                    raise ValueError("invalid draft source")
                payload = {"drafts": draft, "brief": brief.model_dump(), "notice": NOTICE, "source": source}
            else:
                raw = self._business_get(EXTENDED_PATHS[name], params, context.access_token)
                payload = report_data(name, raw, args)
            return ToolResult(name=name, ok=True, payload=payload)
        except httpx.TimeoutException:
            error = "timeout"
        except httpx.HTTPStatusError as exc:
            metrics.http_failure.set("client_error" if exc.response.status_code < 500 else "server_error")
            error = {
                400: "invalid_arguments",
                403: "unauthorized_branch",
                401: "unauthorized",
                404: "not_found",
                429: "rate_limit",
            }.get(exc.response.status_code, "backend_error")
        except (httpx.HTTPError, ValueError, KeyError, TypeError, OverflowError):
            error = "backend_error"
        return ToolResult(name=name, ok=False, error=error)


EXTENDED_PATHS = {
    "get_promotion_performance": "/api/admin/dashboard/reports/promotions",
    "forecast_revenue": "/api/admin/dashboard/reports/revenue-forecast",
    "predict_occupancy": "/api/admin/dashboard/reports/occupancy-forecast",
    "get_low_occupancy_showtimes": "/api/admin/dashboard/insights/low-occupancy",
    "recommend_showtime_changes": "/api/admin/dashboard/insights/showtime-recommendations",
    "suggest_promotions": "/api/admin/dashboard/insights/promotion-suggestions",
    "get_concession_performance": "/api/admin/dashboard/reports/concessions",
    "get_marketing_brief": "/api/admin/marketing/brief",
    "draft_marketing_copy": "/api/admin/marketing/drafts",
}
