from typing import Any

from cinezo_ai.assistant.tools.cinemas import paths, places, schemas
from cinezo_ai.assistant.tools.core.client import ApiClient, attempt
from cinezo_ai.assistant.tools.core.context import Context
from cinezo_ai.assistant.tools.core.errors import PUBLIC_ERRORS
from cinezo_ai.assistant.tools.core.params import rename
from cinezo_ai.assistant.tools.core.parsing import records
from cinezo_ai.llm import ToolCallRequest
from cinezo_ai.mock_tools import ToolResult

DIRECTORY_SIZE = 50


def search(api: ApiClient, call: ToolCallRequest, context: Context) -> ToolResult:
    params = rename({"page": 1, "per_page": 10} | call.arguments, paths.PARAMS)

    def load() -> dict[str, Any]:
        raw = api.get(paths.SEARCH, params, context.customer_token)
        text = call.arguments.get("search")
        if not text or records(raw["data"]) or places.is_exact(text):
            return schemas.cinemas(raw)
        # The backend compares text as typed: "Thành phố Hồ Chí Minh" misses "TP. Hồ Chí Minh".
        every = api.get(paths.SEARCH, {"page": 1, "perPage": DIRECTORY_SIZE}, context.customer_token)
        return schemas.cinemas({"data": [row for row in records(every["data"]) if places.matches(row, text)]})

    return attempt(call.name, load, PUBLIC_ERRORS)
