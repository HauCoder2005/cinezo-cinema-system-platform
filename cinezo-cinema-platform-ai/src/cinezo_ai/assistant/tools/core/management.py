"""Rules shared by every management lookup: role, branch scope and reporting period."""

from datetime import date
from typing import Any

from cinezo_ai.assistant.enums import ToolError
from cinezo_ai.assistant.permissions import is_management
from cinezo_ai.assistant.tools.core.client import ApiClient, attempt
from cinezo_ai.assistant.tools.core.context import Context
from cinezo_ai.assistant.tools.core.errors import MANAGEMENT_ERRORS
from cinezo_ai.assistant.tools.core.params import rename
from cinezo_ai.assistant.tools.core.parsing import ReadData
from cinezo_ai.llm import ToolCallRequest
from cinezo_ai.mock_tools import ToolResult

MAX_PERIOD_DAYS = 92
PARAMS = {
    "branch_id": "cinemaId",
    "movie_id": "movieId",
    "start_date": "startDate",
    "end_date": "endDate",
    "promotion_code": "code",
    "horizon_days": "horizonDays",
}
ECHOED = {"start_date": "startDate", "end_date": "endDate", "date": "date"}


def refusal(call: ToolCallRequest, context: Context) -> str | None:
    if not is_management(context.role) or not context.signed_in:
        return ToolError.UNAUTHORIZED
    args = call.arguments
    if "start_date" in args and "end_date" in args:
        days = (date.fromisoformat(args["end_date"]) - date.fromisoformat(args["start_date"])).days
        if not 0 <= days < MAX_PERIOD_DAYS:
            return ToolError.INVALID_ARGUMENTS
    return None


def same_scope(data: dict[str, Any], args: dict[str, Any]) -> dict[str, Any]:
    """Reject an answer for another branch or period: a wrong number looks as convincing as a right one."""
    if data["cinemaId"] != args.get("branch_id"):
        raise ValueError("branch scope mismatch")
    if any(source in args and data.get(target) != args[source] for source, target in ECHOED.items()):
        raise ValueError("date scope mismatch")
    if "movieId" in data and data["movieId"] != args.get("movie_id"):
        raise ValueError("movie scope mismatch")
    return data


def read(
    api: ApiClient, call: ToolCallRequest, context: Context, path: str, schema: type[ReadData]
) -> ToolResult:
    if error := refusal(call, context):
        return ToolResult(name=call.name, ok=False, error=error)
    params = rename(call.arguments, PARAMS)
    return attempt(
        call.name,
        lambda: same_scope(
            schema.model_validate(api.get(path, params, context.access_token)["data"]).model_dump(),
            call.arguments,
        ),
        MANAGEMENT_ERRORS,
    )
