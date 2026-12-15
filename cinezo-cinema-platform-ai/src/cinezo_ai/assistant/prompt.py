import csv
import json
from datetime import datetime
from functools import cache
from typing import Any, cast
from zoneinfo import ZoneInfo

from cinezo_ai.assistant.settings import DATA, RC9
from cinezo_ai.llm import ChatMessage


@cache
def tools(agent: str = "customer") -> list[dict[str, Any]]:
    with (RC9.parent / agent / "train.jsonl").open() as stream:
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


@cache
def branch_catalogue() -> tuple[tuple[int, str, tuple[str, ...]], ...]:
    """Demo directory for mock execution and exact training-prompt tests only."""
    catalog = DATA / "demo/catalog/v2"
    aliases: dict[int, list[str]] = {}
    with (catalog / "cinema_alias.csv").open(encoding="utf-8-sig", newline="") as stream:
        for row in csv.DictReader(stream):
            aliases.setdefault(int(row["cinema_id"]), []).append(row["alias"])
    with (catalog / "cinema.csv").open(encoding="utf-8-sig", newline="") as stream:
        return tuple(
            (int(row["id"]), row["name"], tuple(aliases.get(int(row["id"]), [])))
            for row in csv.DictReader(stream)
        )


@cache
def business_template() -> str:
    return (DATA / "contracts/system_prompts/2026-12-13-business-v2.md").read_text().strip()


def business_system(
    now: datetime,
    timezone: str,
    role: str,
    branch_id: int | None,
    catalogue: tuple[tuple[int, str, tuple[str, ...]], ...] | None = None,
) -> ChatMessage:
    visible = {branch_id} if role == "MANAGER" and branch_id is not None else set()
    branches = str(branch_id) if visible else ("toàn chuỗi" if role == "ADMIN" else "không có")
    directory = "\n".join(
        f"- {ident}: {name} (alias: {', '.join(aliases)})"
        for ident, name, aliases in (branch_catalogue() if catalogue is None else catalogue)
        if role == "ADMIN" or ident in visible
    )
    return ChatMessage(
        role="system",
        content=business_template().format(
            now=now.astimezone(ZoneInfo(timezone)).isoformat(),
            timezone=timezone,
            role=role,
            branches=branches,
            branch_directory=directory,
        ),
    )
