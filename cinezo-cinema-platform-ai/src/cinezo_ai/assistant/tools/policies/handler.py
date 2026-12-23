from cinezo_ai.assistant.tools.core.client import ApiClient, attempt
from cinezo_ai.assistant.tools.core.context import Context
from cinezo_ai.assistant.tools.core.errors import PUBLIC_ERRORS
from cinezo_ai.assistant.tools.policies import paths, schemas
from cinezo_ai.llm import ToolCallRequest
from cinezo_ai.mock_tools import ToolResult


def search(api: ApiClient, call: ToolCallRequest, _: Context) -> ToolResult:
    topic = call.arguments["topic"]
    return attempt(
        call.name, lambda: schemas.policy(api.get(paths.SEARCH, call.arguments), topic), PUBLIC_ERRORS
    )
