"""Render structured first-turn replies as Vietnamese text."""

import json
from pathlib import Path
from typing import Any

import yaml
from pydantic import BaseModel


class ReplyTemplates(BaseModel):
    intents: dict[str, str]
    slots: dict[str, str]
    refuse_reasons: dict[str, str]
    fallbacks: dict[str, str]

    @classmethod
    def load(cls, path: Path) -> "ReplyTemplates":
        return cls.model_validate(yaml.safe_load(path.read_text(encoding="utf-8")))


def parse_structured_reply(content: str) -> dict[str, Any] | None:
    if not content.lstrip().startswith(("{", "[")):
        return None
    try:
        value = json.loads(content)
    except json.JSONDecodeError as exc:
        raise ValueError(f"invalid assistant JSON: {exc.msg}") from exc
    if not isinstance(value, dict) or value.get("behavior") not in ("clarify", "refuse"):
        return None
    intent = value.get("expected_reply_intent")
    if intent is not None and (not isinstance(intent, str) or not intent.strip()):
        raise ValueError("invalid assistant JSON: expected_reply_intent must be a non-empty string")
    if value["behavior"] == "clarify":
        slots = value.get("missing_slots")
        if not isinstance(slots, list) or any(not isinstance(slot, str) or not slot for slot in slots):
            raise ValueError("invalid assistant JSON: missing_slots must be a list of slot names")
    else:
        reason = value.get("refuse_reason")
        if not isinstance(reason, str) or not reason.strip():
            raise ValueError("invalid assistant JSON: refuse_reason must be a non-empty string")
    return value


def render_reply(content: str, templates: ReplyTemplates) -> str:
    reply = parse_structured_reply(content)
    if reply is None:
        return content
    if template := templates.intents.get(reply.get("expected_reply_intent", "")):
        return template
    if reply["behavior"] == "refuse":
        return templates.refuse_reasons.get(reply["refuse_reason"], templates.fallbacks["refuse"])
    labels = [templates.slots[slot] for slot in reply["missing_slots"] if slot in templates.slots]
    if labels:
        return templates.fallbacks["clarify"].format(slots=", ".join(labels))
    return templates.fallbacks["clarify_generic"]
