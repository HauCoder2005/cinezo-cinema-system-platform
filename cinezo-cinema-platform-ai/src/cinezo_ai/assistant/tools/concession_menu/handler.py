from typing import Any

from cinezo_ai.assistant.tools.concession_menu import paths, schemas
from cinezo_ai.assistant.tools.core.client import ApiClient, attempt
from cinezo_ai.assistant.tools.core.context import Context
from cinezo_ai.assistant.tools.core.parsing import records
from cinezo_ai.llm import ToolCallRequest
from cinezo_ai.mock_tools import ToolResult

PAGE_SIZE = 32


def read(api: ApiClient, call: ToolCallRequest, context: Context) -> ToolResult:
    def load() -> dict[str, Any]:
        selected: list[dict[str, Any]] = []
        for kind in ("COMBO", "SINGLE"):
            for page in range(1, 21):
                raw = api.get(paths.MENU, {"page": page, "perPage": PAGE_SIZE, "filterType": kind})
                selected.extend(schemas.available(raw, kind))
                if len(selected) >= 8:
                    return {"data": selected[:8]}
                if len(records(raw["data"])) < PAGE_SIZE:
                    break
        return {"data": selected[:8]}

    return attempt(call.name, load, {})
