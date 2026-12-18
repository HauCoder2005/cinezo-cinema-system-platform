"""Business routing without changing the trained prompt or trusting model-selected roles."""

import re
from functools import cache
from typing import Any, cast

import yaml

from cinezo_ai.assistant.guards import contains_phrase, normalized_words
from cinezo_ai.assistant.settings import CONFIG


@cache
def config() -> dict[str, Any]:
    return cast(dict[str, Any], yaml.safe_load((CONFIG / "business_routing.yaml").read_text()))


def has_keywords(question: str, group: str) -> bool:
    plain = " ".join(normalized_words(question))
    return any(contains_phrase(" ".join(normalized_words(word)), plain) for word in config()[group])


def booking_code(question: str) -> str | None:
    match = re.search(config()["booking_code"], question, flags=re.IGNORECASE)
    return match[0].upper() if match else None
