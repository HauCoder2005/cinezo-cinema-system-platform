import csv
import json
from datetime import datetime
from functools import cache
from pathlib import Path
from typing import Any, cast
from zoneinfo import ZoneInfo

from cinezo_ai.assistant.enums import Agent, Role
from cinezo_ai.assistant.settings import DATA, SERVING_CONTRACT
from cinezo_ai.llm import ChatMessage


@cache
def contract(path: Path = SERVING_CONTRACT) -> dict[str, Any]:
    return cast(dict[str, Any], json.loads(path.read_text()))


@cache
def tools(agent: str = Agent.CUSTOMER, path: Path = SERVING_CONTRACT) -> list[dict[str, Any]]:
    return cast(list[dict[str, Any]], contract(path)["tools"][agent])


@cache
def template(path: Path = SERVING_CONTRACT) -> str:
    return str(contract(path)["templates"]["customer"])


def system(now: datetime, timezone: str, signed_in: bool, path: Path = SERVING_CONTRACT) -> ChatMessage:
    content = template(path).format(
        now=now.astimezone(ZoneInfo(timezone)).isoformat(timespec="seconds"),
        timezone=timezone,
        role=Role.CLIENT,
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
def business_template(path: Path = SERVING_CONTRACT) -> str:
    return str(contract(path)["templates"]["business"])


def business_system(
    now: datetime,
    timezone: str,
    role: str,
    branch_id: int | None,
    catalogue: tuple[tuple[int, str, tuple[str, ...]], ...] | None = None,
    path: Path = SERVING_CONTRACT,
) -> ChatMessage:
    visible = {branch_id} if role == Role.MANAGER and branch_id is not None else set()
    branches = str(branch_id) if visible else ("toàn chuỗi" if role == Role.ADMIN else "không có")
    directory = "\n".join(
        f"- {ident}: {name} (alias: {', '.join(aliases)})"
        for ident, name, aliases in (branch_catalogue() if catalogue is None else catalogue)
        if role == Role.ADMIN or ident in visible
    )
    return ChatMessage(
        role="system",
        content=business_template(path).format(
            now=now.astimezone(ZoneInfo(timezone)).isoformat(),
            timezone=timezone,
            role=role,
            branches=branches,
            branch_directory=directory,
        ),
    )
