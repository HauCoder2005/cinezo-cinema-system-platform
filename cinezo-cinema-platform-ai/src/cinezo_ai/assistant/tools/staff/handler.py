from cinezo_ai.assistant.enums import ToolName
from cinezo_ai.assistant.tools.core import management
from cinezo_ai.assistant.tools.core.client import ApiClient
from cinezo_ai.assistant.tools.core.context import Context
from cinezo_ai.assistant.tools.staff import paths, schemas
from cinezo_ai.llm import ToolCallRequest
from cinezo_ai.mock_tools import ToolResult


def read(api: ApiClient, call: ToolCallRequest, context: Context) -> ToolResult:
    return management.read(
        api, call, context, paths.STAFF_PATHS[ToolName.GET_STAFF_ON_SHIFT], schemas.StaffOnShift
    )
