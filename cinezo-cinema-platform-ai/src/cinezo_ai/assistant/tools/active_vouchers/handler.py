from cinezo_ai.assistant.tools.active_vouchers import paths, schemas
from cinezo_ai.assistant.tools.core.client import ApiClient, attempt
from cinezo_ai.assistant.tools.core.context import Context
from cinezo_ai.llm import ToolCallRequest
from cinezo_ai.mock_tools import ToolResult


def read(api: ApiClient, call: ToolCallRequest, context: Context) -> ToolResult:
    return attempt(call.name, lambda: schemas.offers(api.get(paths.OFFERS)), {})
