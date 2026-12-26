"""Who is asking. No HTTP, no API paths."""

from dataclasses import dataclass, field
from typing import Protocol

from cinezo_ai.assistant.enums import Agent, Role
from cinezo_ai.llm import ToolCallRequest
from cinezo_ai.mock_tools import ToolResult


@dataclass(frozen=True)
class Context:
    role: Role
    user_id_present: bool
    access_token: str | None = field(default=None, repr=False)
    agent: Agent = Agent.CUSTOMER
    branch_id: int | None = None
    display_name: str | None = None
    routed_customer: bool = False
    period_override: str | None = None
    area_answer: str | None = None

    @property
    def signed_in(self) -> bool:
        return self.user_id_present and bool(self.access_token)

    @property
    def customer_token(self) -> str | None:
        """Public lookups carry a token only for staff routed to the customer assistant."""
        return self.access_token if self.routed_customer else None


class Executor(Protocol):
    def execute(self, call: ToolCallRequest, context: Context) -> ToolResult: ...
