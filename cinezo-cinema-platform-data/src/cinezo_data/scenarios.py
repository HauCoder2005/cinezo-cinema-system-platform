"""Hợp đồng YAML và các Specification cho kịch bản Cinezo."""

import re
from collections.abc import Iterator, Mapping, Sequence
from datetime import date, timedelta
from itertools import product
from pathlib import Path
from typing import Any, Literal

import yaml
from jsonschema import Draft202012Validator, FormatChecker  # type: ignore[import-untyped]
from pydantic import Field, model_validator

from cinezo_data.config import Settings
from cinezo_data.models import BACKEND_ROLES, ToolCall, ToolCatalogue, _Frozen
from cinezo_data.quality import NoEntityIdInQuery

Behavior = Literal["tool_calls", "clarify", "refuse", "policy_answer"]
Difficulty = Literal["easy", "medium", "hard"]
Category = Literal[
    "single_tool",
    "multi_tool",
    "clarify",
    "policy_answer",
    "distractor",
    "numeric",
    "security",
    "out_of_scope",
]
_FIELD = re.compile(r"\{([a-z][a-z0-9_]*(?:\.[a-z][a-z0-9_]*)*)\}")
_CHAT = re.compile(r"\b(ko|dc|q\d+|vs|bn)\b", re.IGNORECASE)


class VariantValue(_Frozen):
    text: str = Field(min_length=1)
    value: Any


class ScenarioAuth(_Frozen):
    role: str
    cinema_id: int | None = Field(default=None, gt=0)

    @model_validator(mode="after")
    def validate_scope(self) -> "ScenarioAuth":
        if self.role not in BACKEND_ROLES:
            raise ValueError("role must be a backend authority")
        if self.role == "MANAGER" and self.cinema_id is None:
            raise ValueError("MANAGER requires cinema_id")
        if self.role == "CLIENT" and self.cinema_id is not None:
            raise ValueError("CLIENT cannot have cinema_id")
        return self


class ExpectedCalls(_Frozen):
    ordered: bool = False
    calls: tuple[ToolCall, ...] = ()


class ScenarioSpec(_Frozen):
    scenario_id: str = Field(pattern=r"^[a-z][a-z0-9]*(?:_[a-z0-9]+)*$", max_length=110)
    agent: Literal["customer", "business"]
    category: Category
    difficulty: Difficulty
    description: str = Field(min_length=1)
    auth_context: ScenarioAuth
    expected_behavior: Behavior
    templates: tuple[str, ...] = Field(min_length=3)
    slots: dict[str, tuple[VariantValue, ...]] = Field(default_factory=dict)
    expected_calls: ExpectedCalls = Field(default_factory=ExpectedCalls)
    alternative_calls: tuple[tuple[ToolCall, ...], ...] = ()
    forbidden_tools: tuple[str, ...] = ()
    expected_reply_intent: str | None = None
    notes: str = ""

    @model_validator(mode="after")
    def validate_shape(self) -> "ScenarioSpec":
        if any(
            not re.fullmatch(r"[a-z][a-z0-9_]*", name) or not values for name, values in self.slots.items()
        ):
            raise ValueError("slots require valid names and nonempty alternatives")
        if any(not t.strip() for t in self.templates) or len(set(self.templates)) != len(self.templates):
            raise ValueError("templates must be nonempty and distinct")
        if self.category == "out_of_scope" and self.expected_behavior != "refuse":
            raise ValueError("out_of_scope requires refuse")
        if self.expected_behavior in {"clarify", "refuse"}:
            if (
                self.expected_calls.calls
                or self.alternative_calls
                or not (self.expected_reply_intent or "").strip()
            ):
                raise ValueError("clarify/refuse require reply intent and zero calls")
        elif not self.expected_calls.calls or any(not calls for calls in self.alternative_calls):
            raise ValueError("tool_calls/policy_answer require nonempty call sequences")
        return self

    def assignments(self) -> Iterator[dict[str, VariantValue]]:
        names = sorted(self.slots)
        for values in product(*(self.slots[name] for name in names)):
            yield dict(zip(names, values, strict=True))


def load_scenarios(root: Path) -> list[ScenarioSpec]:
    scenarios = []
    for group in ("customer", "business", "security"):
        for path in sorted((*(root / group).glob("*.yaml"), *(root / group).glob("*.yml"))):
            for document in yaml.safe_load_all(path.read_text(encoding="utf-8")):
                for item in document if isinstance(document, list) else [document]:
                    scenario = ScenarioSpec.model_validate(item)
                    if (group == "security") != (scenario.category == "security") or (
                        group != "security" and scenario.agent != group
                    ):
                        raise ValueError(f"{path.name}: scenario in wrong group")
                    scenarios.append(scenario)
    return scenarios


def _resolve_date(value: Any, reference: date) -> Any:
    if isinstance(value, dict):
        if value.keys() == {"days_from_reference"}:
            if type(value["days_from_reference"]) is not int:
                raise ValueError("days_from_reference must be an integer")
            return (reference + timedelta(days=value["days_from_reference"])).isoformat()
        return {key: _resolve_date(item, reference) for key, item in value.items()}
    if isinstance(value, list):
        return [_resolve_date(item, reference) for item in value]
    return value


def render(value: Any, slots: Mapping[str, VariantValue], reference: date, *, question: bool = False) -> Any:
    """Giữ kiểu native nếu tham số là một placeholder nguyên vẹn."""
    if isinstance(value, dict):
        return {key: render(item, slots, reference, question=question) for key, item in value.items()}
    if isinstance(value, list):
        return [render(item, slots, reference, question=question) for item in value]
    if not isinstance(value, str):
        return value

    def lookup(expression: str) -> Any:
        name, *parts = expression.split(".")
        if name not in slots or (question and parts):
            raise ValueError(f"unknown placeholder {{{expression}}}")
        slot = slots[name]
        if question:
            return slot.text
        if not parts or parts[0] != "value":
            raise ValueError(f"argument placeholder must use .value: {{{expression}}}")
        result = slot.value
        for part in parts[1:]:
            if not isinstance(result, dict) or part not in result:
                raise ValueError(f"unknown placeholder path {{{expression}}}")
            result = result[part]
        return _resolve_date(result, reference)

    whole = _FIELD.fullmatch(value)
    if whole and not question:
        return lookup(whole[1])
    text = _FIELD.sub(lambda match: str(lookup(match[1])), value)
    if "{" in text or "}" in text:
        raise ValueError(f"unresolved placeholder: {value}")
    return text


def render_calls(
    calls: Sequence[ToolCall], slots: Mapping[str, VariantValue], reference: date
) -> tuple[ToolCall, ...]:
    return tuple(
        ToolCall(name=call.name, arguments=render(call.arguments, slots, reference)) for call in calls
    )


def validate_scenarios(
    scenarios: Sequence[ScenarioSpec], catalogue: ToolCatalogue, settings: Settings
) -> None:
    tools = {tool.name: tool for tool in catalogue.tools}
    validators = {
        name: Draft202012Validator(tool.parameters, format_checker=FormatChecker())
        for name, tool in tools.items()
    }
    seen: set[str] = set()
    for spec in scenarios:
        try:
            if spec.scenario_id in seen:
                raise ValueError("duplicate scenario_id")
            seen.add(spec.scenario_id)
            if not any(t.isascii() or _CHAT.search(t) for t in spec.templates):
                raise ValueError("at least one accent-free or chat template is required")
            sequences = (spec.expected_calls.calls, *spec.alternative_calls)
            called = {call.name for calls in sequences for call in calls}
            if unknown := (called | set(spec.forbidden_tools)) - tools.keys():
                raise ValueError(f"unknown tool: {sorted(unknown)}")
            if called.intersection(spec.forbidden_tools):
                raise ValueError("expected calls include a forbidden tool")
            for name in called:
                tool = tools[name]
                if tool.agent != spec.agent or spec.auth_context.role not in tool.allowed_roles:
                    raise ValueError(f"authorization for {name}")
                if tool.status == "needs_ml" and (spec.difficulty != "hard" or not spec.notes.strip()):
                    raise ValueError(f"{name} needs_ml requires hard difficulty and notes")
            for assignment in spec.assignments():
                for template in spec.templates:
                    text = render(template, assignment, settings.reference_date, question=True)
                    if match := NoEntityIdInQuery.find(text):
                        raise ValueError(f"no_entity_id_in_query: {match}")
                for calls in sequences:
                    for call in render_calls(calls, assignment, settings.reference_date):
                        if error := next(validators[call.name].iter_errors(call.arguments), None):
                            raise ValueError(f"{call.name} arguments: {error.message}")
                        if spec.auth_context.role == "MANAGER" and (
                            call.arguments.get("branch_id", spec.auth_context.cinema_id)
                            != spec.auth_context.cinema_id
                        ):
                            raise ValueError("MANAGER arguments violate branch scope")
        except ValueError as exc:
            raise ValueError(f"{spec.scenario_id}: {exc}") from exc
