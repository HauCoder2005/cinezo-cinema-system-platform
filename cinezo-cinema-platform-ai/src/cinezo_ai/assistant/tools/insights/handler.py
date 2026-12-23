from cinezo_ai.assistant.enums import ToolName
from cinezo_ai.assistant.tools.core import management
from cinezo_ai.assistant.tools.core.client import ApiClient
from cinezo_ai.assistant.tools.core.context import Context
from cinezo_ai.assistant.tools.core.parsing import ReadData
from cinezo_ai.assistant.tools.insights import paths, schemas
from cinezo_ai.llm import ToolCallRequest
from cinezo_ai.mock_tools import ToolResult

SCHEMAS: dict[str, type[ReadData]] = {
    ToolName.GET_LOW_OCCUPANCY_SHOWTIMES: schemas.Windows,
    ToolName.RECOMMEND_SHOWTIME_CHANGES: schemas.Recommendations,
    ToolName.SUGGEST_PROMOTIONS: schemas.Recommendations,
}


def read(api: ApiClient, call: ToolCallRequest, context: Context) -> ToolResult:
    return management.read(api, call, context, paths.INSIGHT_PATHS[call.name], SCHEMAS[call.name])
