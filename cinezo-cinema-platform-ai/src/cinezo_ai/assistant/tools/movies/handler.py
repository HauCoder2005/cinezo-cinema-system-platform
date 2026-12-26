from cinezo_ai.assistant.tools.core.client import ApiClient, attempt
from cinezo_ai.assistant.tools.core.context import Context
from cinezo_ai.assistant.tools.core.errors import PUBLIC_ERRORS
from cinezo_ai.assistant.tools.core.params import rename
from cinezo_ai.assistant.tools.movies import paths, schemas
from cinezo_ai.llm import ToolCallRequest
from cinezo_ai.mock_tools import ToolResult


def search(api: ApiClient, call: ToolCallRequest, context: Context) -> ToolResult:
    params = rename({"page": 1, "per_page": 10} | call.arguments, paths.PARAMS)
    return attempt(
        call.name,
        lambda: schemas.movies(api.get(paths.SEARCH, params, context.customer_token)),
        PUBLIC_ERRORS,
    )


def details(api: ApiClient, call: ToolCallRequest, context: Context) -> ToolResult:
    path = paths.DETAILS.format(movie_id=call.arguments["movie_id"])
    return attempt(
        call.name, lambda: schemas.movie_details(api.get(path, token=context.customer_token)), PUBLIC_ERRORS
    )


def trending(api: ApiClient, call: ToolCallRequest, _: Context) -> ToolResult:
    return attempt(
        call.name, lambda: schemas.trending(api.get(paths.TRENDING, call.arguments)), PUBLIC_ERRORS
    )
