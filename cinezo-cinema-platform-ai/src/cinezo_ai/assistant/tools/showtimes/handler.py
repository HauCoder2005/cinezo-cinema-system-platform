from cinezo_ai.assistant.tools.core.client import ApiClient, attempt
from cinezo_ai.assistant.tools.core.context import Context
from cinezo_ai.assistant.tools.core.errors import PUBLIC_ERRORS
from cinezo_ai.assistant.tools.core.params import rename
from cinezo_ai.assistant.tools.showtimes import paths, schemas
from cinezo_ai.llm import ToolCallRequest
from cinezo_ai.mock_tools import ToolResult


def search(api: ApiClient, call: ToolCallRequest, context: Context) -> ToolResult:
    params = rename(call.arguments, paths.PARAMS)
    return attempt(
        call.name,
        lambda: schemas.showtimes(api.get(paths.SEARCH, params, context.customer_token), params["date"]),
        PUBLIC_ERRORS,
    )


def available_seats(api: ApiClient, call: ToolCallRequest, context: Context) -> ToolResult:
    path = paths.SEATS.format(showtime_id=call.arguments["showtime_id"])
    return attempt(
        call.name, lambda: schemas.available_seats(api.get(path, token=context.customer_token)), PUBLIC_ERRORS
    )
