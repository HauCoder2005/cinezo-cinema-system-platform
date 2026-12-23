"""Entry point: check the call, then hand it to the category that owns the tool."""

import httpx

from cinezo_ai.assistant.enums import ToolError
from cinezo_ai.assistant.tools.bookings import handler as bookings
from cinezo_ai.assistant.tools.cinemas.directory import Branch, BranchDirectory
from cinezo_ai.assistant.tools.core.client import ApiClient
from cinezo_ai.assistant.tools.core.context import Context
from cinezo_ai.assistant.tools.core.validation import validated
from cinezo_ai.assistant.tools.movies.directory import movie_directory
from cinezo_ai.assistant.tools.registry import HANDLERS
from cinezo_ai.llm import ToolCallRequest
from cinezo_ai.mock_tools import ToolDefinition, ToolResult


class BackendToolExecutor:
    def __init__(
        self, catalogue: tuple[ToolDefinition, ...], client: httpx.Client, *, draft_timeout_s: float = 120
    ) -> None:
        self.catalogue = catalogue
        self._api = ApiClient(client, draft_timeout_s=draft_timeout_s)
        self._directory = BranchDirectory(self._api)

    def execute(self, call: ToolCallRequest, context: Context) -> ToolResult:
        checked = validated(call, context, self.catalogue)
        if isinstance(checked, ToolResult):
            return checked
        handler = HANDLERS[context.agent].get(checked.name)
        if handler is None:
            return ToolResult(name=checked.name, ok=False, error=ToolError.NOT_AVAILABLE)
        return handler(self._api, checked, context)

    def branch_catalogue(self) -> tuple[Branch, ...]:
        return self._directory.branches()

    def movie_catalogue(self) -> tuple[tuple[int, str], ...]:
        return movie_directory(self._api)

    def lookup_booking(self, code: str, context: Context) -> ToolResult:
        return bookings.lookup(self._api, code, context)
