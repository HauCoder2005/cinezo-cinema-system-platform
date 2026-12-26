from datetime import date
from typing import Any

from cinezo_ai.assistant.enums import ToolError, ToolName
from cinezo_ai.assistant.tools.core import management
from cinezo_ai.assistant.tools.core.client import ApiClient, attempt
from cinezo_ai.assistant.tools.core.context import Context
from cinezo_ai.assistant.tools.core.params import rename
from cinezo_ai.assistant.tools.core.parsing import ReadData
from cinezo_ai.assistant.tools.reports import paths, schemas
from cinezo_ai.llm import ToolCallRequest
from cinezo_ai.mock_tools import ToolResult

SCHEMAS: dict[str, type[ReadData]] = {
    ToolName.GET_PROMOTION_PERFORMANCE: schemas.Promotions,
    ToolName.FORECAST_REVENUE: schemas.RevenueForecast,
    ToolName.PREDICT_OCCUPANCY: schemas.OccupancyForecast,
    ToolName.GET_CONCESSION_PERFORMANCE: schemas.Concessions,
}
REVENUE_ERRORS = {403: ToolError.UNAUTHORIZED_BRANCH}
OCCUPANCY_ERRORS = {400: ToolError.OCCUPANCY_RANGE, 403: ToolError.UNAUTHORIZED_BRANCH}
MAX_BRANCHES = 20


def extended(api: ApiClient, call: ToolCallRequest, context: Context) -> ToolResult:
    return management.read(api, call, context, paths.REPORT_PATHS[call.name], SCHEMAS[call.name])


def occupancy(api: ApiClient, call: ToolCallRequest, context: Context) -> ToolResult:
    name, args = call.name, call.arguments
    start, end = args["start_date"], args["end_date"]
    if context.signed_in and "movie_id" in args:
        return ToolResult(name=name, ok=False, error=ToolError.NOT_AVAILABLE)
    if error := refusal(context, [(start, end)]):
        return ToolResult(name=name, ok=False, error=error)
    params = rename(args, management.PARAMS)
    return attempt(
        name,
        lambda: schemas.occupancy_data(
            api.get(paths.OCCUPANCY, params, context.access_token), start, end, args.get("branch_id")
        ),
        OCCUPANCY_ERRORS,
    )


def revenue(api: ApiClient, call: ToolCallRequest, context: Context) -> ToolResult:
    name, args = call.name, call.arguments
    if name == ToolName.GET_MOVIE_PERFORMANCE and args.get("sort_by") == "occupancy":
        return ToolResult(name=name, ok=False, error=ToolError.NOT_AVAILABLE)
    periods = (
        [
            (args["first_start_date"], args["first_end_date"]),
            (args["second_start_date"], args["second_end_date"]),
        ]
        if name == ToolName.COMPARE_REVENUE_PERIODS
        else [(args["start_date"], args["end_date"])]
    )
    if error := refusal(context, periods):
        return ToolResult(name=name, ok=False, error=error)
    branch, movie = args.get("branch_id"), args.get("movie_id")
    scope = rename({key: args[key] for key in ("branch_id", "movie_id") if key in args}, management.PARAMS)

    def load() -> dict[str, Any]:
        reports = []
        for start, end in periods:
            params = {"startDate": start, "endDate": end} | scope
            raw = api.get(paths.REVENUE, params, context.access_token)
            reports.append(
                only_requested(name, args, schemas.business_report(raw, start, end, branch, movie))
            )
        return {"reports": reports}

    return attempt(name, load, REVENUE_ERRORS)


def refusal(context: Context, periods: list[tuple[str, str]]) -> str | None:
    if not context.signed_in:
        return ToolError.UNAUTHORIZED
    if any(date.fromisoformat(start) > date.fromisoformat(end) for start, end in periods):
        return ToolError.INVALID_ARGUMENTS
    return None


def only_requested(name: str, args: dict[str, Any], report: dict[str, Any]) -> dict[str, Any]:
    """Keep the ranking that was asked for, so the reply cannot mix movies and branches."""
    movies, cinemas = report.pop("movies"), report.pop("cinemas")
    if name == ToolName.GET_MOVIE_PERFORMANCE:
        key = "totalRevenue" if args.get("sort_by") == "revenue" else "totalTicketsSold"
        report["movies"] = sorted(movies, key=lambda r: (-r[key], r["movieId"]))[: args.get("limit", 10)]
    elif name == ToolName.GET_BRANCH_PERFORMANCE:
        report["cinemas"] = sorted(cinemas, key=lambda r: (-r["totalRevenue"], r["cinemaId"]))[:MAX_BRANCHES]
    return report
