"""Interim deterministic tools; never added to the RC9 model prompt."""

import json
from typing import Any

from cinezo_ai.assistant.enums import Agent, Role, ToolName
from cinezo_ai.assistant.settings import CONFIG
from cinezo_ai.mock_tools import ToolDefinition

NAMES = frozenset(
    [
        ToolName.GET_LOW_OCCUPANCY_SHOWTIMES,
        ToolName.RECOMMEND_SHOWTIME_CHANGES,
        ToolName.SUGGEST_PROMOTIONS,
        ToolName.GET_CONCESSION_PERFORMANCE,
        ToolName.GET_MARKETING_BRIEF,
        ToolName.DRAFT_MARKETING_COPY,
        ToolName.GET_STAFF_ON_SHIFT,
    ]
)
PUBLIC_READ_TOOLS = frozenset({ToolName.GET_ACTIVE_VOUCHERS, ToolName.GET_CONCESSION_MENU})


def definitions() -> tuple[ToolDefinition, ...]:
    raw: dict[str, Any] = json.loads((CONFIG / "serving/2026-12-23-rc10-serving-contract.json").read_text())
    business = tuple(
        ToolDefinition(
            name=t["name"],
            agent=Agent.BUSINESS,
            description=t["description"],
            parameters=t["parameters"],
            allowed_roles=(Role.ADMIN, Role.MANAGER),
        )
        for t in raw["tools"]["business"]
        if t["name"] in NAMES
    )
    public_reads = tuple(
        ToolDefinition(
            name=name,
            agent=agent,
            description="Tra cứu ưu đãi hoặc thực đơn đang bán từ API công khai.",
            parameters={"type": "object", "properties": {}, "additionalProperties": False},
            allowed_roles=tuple(Role),
        )
        for name in sorted(PUBLIC_READ_TOOLS)
        for agent in Agent
    )
    return business + public_reads
