"""Interim deterministic tools; never added to the RC9 model prompt."""

import json
from typing import Any

from cinezo_ai.assistant.settings import CONFIG
from cinezo_ai.mock_tools import ToolDefinition

NAMES = frozenset(
    [
        "get_low_occupancy_showtimes",
        "recommend_showtime_changes",
        "suggest_promotions",
        "get_concession_performance",
        "get_marketing_brief",
        "draft_marketing_copy",
    ]
)


def definitions() -> tuple[ToolDefinition, ...]:
    raw: dict[str, Any] = json.loads((CONFIG / "serving/2026-12-23-rc10-serving-contract.json").read_text())
    return tuple(
        ToolDefinition(
            name=t["name"],
            agent="business",
            description=t["description"],
            parameters=t["parameters"],
            allowed_roles=("ADMIN", "MANAGER"),
        )
        for t in raw["tools"]["business"]
        if t["name"] in NAMES
    )
