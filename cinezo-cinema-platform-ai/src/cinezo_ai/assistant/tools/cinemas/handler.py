from cinezo_ai.assistant.tools.cinemas import paths, schemas
from cinezo_ai.assistant.tools.core.client import ApiClient, attempt
from cinezo_ai.assistant.tools.core.context import Context
from cinezo_ai.assistant.tools.core.errors import PUBLIC_ERRORS
from cinezo_ai.assistant.tools.core.params import rename
from cinezo_ai.llm import ToolCallRequest
from cinezo_ai.mock_tools import ToolResult


def search(api: ApiClient, call: ToolCallRequest, context: Context) -> ToolResult:
    params = rename({"page": 1, "per_page": 10} | call.arguments, paths.PARAMS)
    return attempt(
        call.name,
        lambda: schemas.cinemas(api.get(paths.SEARCH, params, context.customer_token)),
        PUBLIC_ERRORS,
    )
