"""Compose trusted runtime input separately from the labelled tool calls."""

import csv
from collections import defaultdict
from pathlib import Path

from cinezo_data.config import MODULE_ROOT, Settings
from cinezo_data.models import Agent, Message, Role, RuntimeContext, Sample

SYSTEM_PROMPT_VERSION = "v2"


def load_system_prompts(contracts_dir: Path) -> dict[Agent, str]:
    prompts = {}
    for agent in (Agent.CUSTOMER, Agent.BUSINESS):
        filename = (
            "customer.v1.md" if agent == Agent.CUSTOMER else f"2026-12-13-business-{SYSTEM_PROMPT_VERSION}.md"
        )
        prompts[agent] = (contracts_dir / "system_prompts" / filename).read_text(encoding="utf-8").strip()
    return prompts


def attach_runtime_context(sample: Sample, settings: Settings, prompt: str) -> Sample:
    auth = sample.authorization_context
    if auth is None:
        raise ValueError(f"{sample.sample_id}: missing trusted authorization context")
    context = RuntimeContext(
        now=settings.reference_now,
        timezone="Asia/Ho_Chi_Minh",
        role=auth.role,
        branch_ids=auth.branch_ids,
        user_id_present=auth.role == Role.CLIENT,
    )
    branches = ", ".join(map(str, context.branch_ids)) or (
        "toàn chuỗi" if context.role == Role.ADMIN else "không có"
    )
    directory = ""
    if sample.agent == Agent.BUSINESS:
        catalog = MODULE_ROOT / "demo/catalog" / settings.catalog_version
        with (catalog / "cinema_alias.csv").open(encoding="utf-8", newline="") as stream:
            aliases: dict[int, list[str]] = defaultdict(list)
            for row in csv.DictReader(stream):
                aliases[int(row["cinema_id"])].append(row["alias"])
        with (catalog / "cinema.csv").open(encoding="utf-8", newline="") as stream:
            visible = set(context.branch_ids)
            directory = "\n".join(
                f"- {row['id']}: {row['name']} (alias: {', '.join(aliases[int(row['id'])])})"
                for row in csv.DictReader(stream)
                if context.role == Role.ADMIN or int(row["id"]) in visible
            )
    system = Message(
        role="system",
        content=prompt.format(
            now=context.now.isoformat(),
            timezone=context.timezone,
            role=context.role,
            branches=branches,
            user_id_present=str(context.user_id_present).lower(),
            branch_directory=directory,
        ),
    )
    return sample.model_copy(update={"runtime_context": context, "messages": (system, *sample.messages)})
