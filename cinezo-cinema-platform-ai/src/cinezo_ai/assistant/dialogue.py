"""Small, exact conversational intents; residual lookup content always goes to the model."""

import re
from functools import cache
from typing import Any, cast

import yaml

from cinezo_ai.assistant.enums import Behavior, Role
from cinezo_ai.assistant.guards import contains_phrase, normalized_words
from cinezo_ai.assistant.settings import CONFIG
from cinezo_ai.assistant.tools import Context, Executor


@cache
def config() -> dict[str, Any]:
    return cast(dict[str, Any], yaml.safe_load((CONFIG / "dialogue_intents.yaml").read_text()))


def self_info_safe(question: str, *, require_topic: bool = True) -> bool:
    rules = config()["self_info"]
    words = normalized_words(question)
    if any(re.search(pattern, question, re.IGNORECASE) for pattern in rules["blocked_patterns"]):
        return False
    subjects = set(rules["subjects"])
    if not subjects.intersection(words):
        return False
    plain = " ".join(words)
    if any(contains_phrase(" ".join(normalized_words(term)), plain) for term in rules["blocked"]):
        return False
    ignored = set(rules["fillers"]) | subjects
    remaining = [word for word in words if word not in ignored]
    topics = sorted(
        ([word for word in normalized_words(topic) if word not in ignored] for topic in rules["topics"]),
        key=len,
        reverse=True,
    )
    found = False
    index = 0
    while index < len(remaining):
        for topic in topics:
            if topic and remaining[index : index + len(topic)] == topic:
                index += len(topic)
                found = True
                break
        else:
            return False
    return found or not require_topic


def self_info_fallback(
    question: str, behavior: str, reason: str | None, slots: frozenset[str], known_slots: set[str]
) -> bool:
    eligible = (behavior == Behavior.REFUSE and reason in config()["self_info"]["fallback_refusals"]) or (
        behavior == Behavior.CLARIFY and (not slots or not slots <= known_slots)
    )
    return eligible and self_info_safe(question, require_topic=False)


def detect(question: str) -> str | None:
    if self_info_safe(question):
        return "whoami"
    words = normalized_words(question)
    rules = config()
    patterns = sorted(
        [
            (normalized_words(text), intent)
            for intent, phrases in rules["intents"].items()
            for text in phrases
        ],
        key=lambda item: len(item[0]),
        reverse=True,
    )
    found = set()
    remaining = []
    index = 0
    while index < len(words):
        for phrase, intent in patterns:
            if words[index : index + len(phrase)] == phrase:
                found.add(intent)
                index += len(phrase)
                break
        else:
            remaining.append(words[index])
            index += 1
    fillers = {word for text in rules["fillers"] for word in normalized_words(text)}
    if "whoami" in found and not self_info_safe(question):
        found.discard("whoami")
    if any(word not in fillers for word in remaining):
        return None
    return next((intent for intent in rules["intents"] if intent in found), None)


def reply(intent: str, context: Context, executor: Executor, templates: dict[str, Any]) -> str:
    if intent in {"greeting", "about_bot"}:
        return str(templates[intent][context.role])
    if intent != "whoami":
        return str(templates[intent])
    name = context.display_name or ""
    name = re.sub(r"\S+@\S+|\+?\d[\d\s().-]{6,}\d", "", name)
    if context.access_token:
        name = name.replace(context.access_token, "")
    name = name.strip()[:80]
    scope = ""
    if context.role in {Role.MANAGER, Role.STAFF}:
        provider = getattr(executor, "branch_catalogue", None)
        catalogue = provider() if provider else ()
        branch = next((name for ident, name, _ in catalogue if ident == context.branch_id), None)
        scope = (
            templates["staff_unassigned"]
            if context.role == Role.STAFF and context.branch_id is None
            else templates["staff_scope" if context.role == Role.STAFF else "manager_scope"].format(
                branch=branch or templates["unknown_branch"]
            )
        )
    elif context.role == Role.ADMIN:
        scope = templates["admin_scope"]
    return str(templates["whoami"]).format(
        name=templates["display_name"].format(name=name) if name else "",
        role=templates["roles"][context.role],
        scope=scope,
        permissions=templates["permissions"][context.role],
    )
