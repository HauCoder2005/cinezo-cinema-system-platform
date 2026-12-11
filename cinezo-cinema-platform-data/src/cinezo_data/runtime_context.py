"""Compose trusted runtime input separately from the labelled tool calls."""

from pathlib import Path

from cinezo_data.config import Settings
from cinezo_data.models import Agent, Message, Role, RuntimeContext, Sample

SYSTEM_PROMPT_VERSION = "v1"


def load_system_prompts(contracts_dir: Path) -> dict[Agent, str]:
    return {
        agent: (contracts_dir / "system_prompts" / f"{agent.value}.{SYSTEM_PROMPT_VERSION}.md")
        .read_text(encoding="utf-8")
        .strip()
        for agent in (Agent.CUSTOMER, Agent.BUSINESS)
    }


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
    system = Message(
        role="system",
        content=prompt.format(
            now=context.now.isoformat(),
            timezone=context.timezone,
            role=context.role,
            branches=branches,
            user_id_present=str(context.user_id_present).lower(),
        ),
    )
    return sample.model_copy(update={"runtime_context": context, "messages": (system, *sample.messages)})
