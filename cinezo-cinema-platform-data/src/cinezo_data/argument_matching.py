"""Reference strategies for the portable argument-matching contract."""

import json
import re
import unicodedata
from collections.abc import Mapping
from pathlib import Path
from typing import Any, Protocol

import yaml

from cinezo_data.demo_catalog import DemoCatalog


def normalize_entity(value: str) -> str:
    plain = unicodedata.normalize("NFD", value.casefold())
    plain = "".join(char for char in plain if unicodedata.category(char) != "Mn")
    plain = plain.replace("đ", "d")
    plain = re.sub(r"[^a-z0-9]+", " ", plain)
    return " ".join(
        token for token in plain.split() if token not in {"cinezo", "rap", "chi", "nhanh", "phim"}
    )


class ArgumentMatcher(Protocol):
    def matches(self, expected: Any, predicted: Any) -> bool: ...


class ExactMatcher:
    def matches(self, expected: Any, predicted: Any) -> bool:
        if isinstance(expected, str) and isinstance(predicted, str):
            return expected.casefold() == predicted.casefold()
        return type(expected) is type(predicted) and expected == predicted


class SetMatcher:
    def matches(self, expected: Any, predicted: Any) -> bool:
        if not isinstance(expected, list) or not isinstance(predicted, list):
            return False

        def canonical(items: list[Any]) -> list[str]:
            return sorted(json.dumps(item, sort_keys=True) for item in items)

        return canonical(expected) == canonical(predicted)


class EntityResolveMatcher:
    def __init__(self, catalog: DemoCatalog, entity: str) -> None:
        if entity not in {"cinema", "movie"}:
            raise ValueError(f"unsupported entity: {entity}")
        self._names: dict[int, set[str]] = {}
        for row in getattr(catalog, entity):
            label = row.name if entity == "cinema" else row.title
            self._names[row.id] = {normalize_entity(label)}
        if entity == "cinema":
            for cinema_id, alias in catalog.cinema_alias:
                self._names[cinema_id].add(normalize_entity(alias))

    def resolve(self, value: Any) -> int | None:
        if not isinstance(value, str):
            return None
        query = normalize_entity(value)
        if not query:
            return None
        matches = {
            identifier
            for identifier, names in self._names.items()
            if any(
                query == name or query in name.split(" ") or name.startswith(query + " ") for name in names
            )
        }
        return next(iter(matches)) if len(matches) == 1 else None

    def matches(self, expected: Any, predicted: Any) -> bool:
        identifier = self.resolve(expected)
        return identifier is not None and self.resolve(predicted) == identifier


class ArgumentMatcherRegistry:
    def __init__(self, contract: Mapping[str, Any], catalog: DemoCatalog) -> None:
        if contract.get("default") != "exact":
            raise ValueError("argument matching default must be exact")
        self._rules: dict[str, ArgumentMatcher] = {}
        for key, rule in contract.get("arguments", {}).items():
            name = rule["strategy"]
            if name == "entity_resolve":
                self._rules[key] = EntityResolveMatcher(catalog, rule["entity"])
            elif name == "set":
                self._rules[key] = SetMatcher()
            else:
                raise ValueError(f"unknown argument matching strategy: {name}")
        self._exact = ExactMatcher()

    @classmethod
    def load(cls, path: Path, catalog: DemoCatalog) -> "ArgumentMatcherRegistry":
        return cls(yaml.safe_load(path.read_text(encoding="utf-8")), catalog)

    def matches(self, tool: str, argument: str, expected: Any, predicted: Any) -> bool:
        return self._rules.get(f"{tool}.{argument}", self._exact).matches(expected, predicted)
