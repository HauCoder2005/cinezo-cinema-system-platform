import json
from datetime import datetime
from functools import cache
from typing import Any, cast
from zoneinfo import ZoneInfo

from cinezo_ai.assistant.settings import DATA, RC9
from cinezo_ai.llm import ChatMessage


@cache
def tools() -> list[dict[str, Any]]:
    with (RC9 / "train.jsonl").open() as stream:
        return cast(list[dict[str, Any]], json.loads(next(stream))["tools"])


@cache
def template() -> str:
    return (DATA / "contracts/system_prompts/customer.v1.md").read_text().strip()


def system(now: datetime, timezone: str, signed_in: bool) -> ChatMessage:
    content = template().format(
        now=now.astimezone(ZoneInfo(timezone)).isoformat(timespec="seconds"),
        timezone=timezone,
        role="CLIENT",
        user_id_present=str(signed_in).lower(),
    )
    return ChatMessage(role="system", content=content)
