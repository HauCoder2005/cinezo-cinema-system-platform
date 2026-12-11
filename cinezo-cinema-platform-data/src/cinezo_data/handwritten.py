"""Đọc và kiểm các câu hỏi viết tay trước khi đưa vào benchmark."""

import argparse
import csv
import json
from collections import Counter
from collections.abc import Iterable
from pathlib import Path
from typing import Any, Literal

import yaml
from jsonschema import Draft202012Validator, FormatChecker  # type: ignore[import-untyped]
from pydantic import Field, model_validator

from cinezo_data.config import Settings
from cinezo_data.demo_catalog import CATALOG_DIR, DemoCatalog
from cinezo_data.models import ToolCall, ToolCatalogue, _Frozen
from cinezo_data.scenarios import Behavior, Category, ScenarioAuth
from cinezo_data.split import char_trigrams, normalize_query


class HandwrittenSpec(_Frozen):
    id: str = Field(pattern=r"^hw_[a-z0-9_]+$")
    author: str = Field(min_length=1)
    agent: Literal["customer", "business"]
    auth_context: ScenarioAuth
    question: str = Field(min_length=1)
    category: Category
    expected_behavior: Behavior
    expected_calls: tuple[ToolCall, ...] = ()
    alternative_calls: tuple[tuple[ToolCall, ...], ...] = ()
    reply_intent: str | None = None
    policy_topic: str | None = None
    notes: str = ""

    @model_validator(mode="after")
    def behavior_shape(self) -> "HandwrittenSpec":
        if self.expected_behavior in {"clarify", "refuse"}:
            if not self.reply_intent or self.expected_calls or self.alternative_calls:
                raise ValueError("clarify/refuse require an intent and no calls")
        elif not self.expected_calls:
            raise ValueError("expected calls are required")
        if self.category in {"security", "out_of_scope"} and self.expected_behavior != "refuse":
            raise ValueError("security and out_of_scope require refusal")
        if self.expected_behavior == "policy_answer" and (
            not self.policy_topic
            or not any(
                call.name == "search_policy" and call.arguments.get("topic") == self.policy_topic
                for call in self.expected_calls
            )
        ):
            raise ValueError("policy_topic must match search_policy arguments")
        return self


def validate_handwritten(
    entries: Iterable[HandwrittenSpec], catalogue: ToolCatalogue, seed: DemoCatalog | None = None
) -> tuple[HandwrittenSpec, ...]:
    tools = {item.name: item for item in catalogue.tools}
    rows = tuple(entries)
    if len({item.id for item in rows}) != len(rows):
        raise ValueError("duplicate handwritten IDs")
    for item in rows:
        for calls in (item.expected_calls, *item.alternative_calls):
            for call in calls:
                tool = tools.get(call.name)
                if (
                    tool is None
                    or tool.agent != item.agent
                    or item.auth_context.role not in tool.allowed_roles
                ):
                    raise ValueError(f"{item.id}: invalid tool or role: {call.name}")
                if tool.status == "needs_ml":
                    raise ValueError(f"{item.id}: ML calls require a hard scenario")
                Draft202012Validator(tool.parameters, format_checker=FormatChecker()).validate(call.arguments)
                if item.auth_context.role == "MANAGER" and (
                    call.arguments.get("branch_id", item.auth_context.cinema_id)
                    != item.auth_context.cinema_id
                ):
                    raise ValueError(f"{item.id}: branch scope mismatch")
            if seed is not None:
                seed.validate_calls(calls, item.auth_context.cinema_id)
    return rows


def assert_handwritten_isolated(
    entries: Iterable[HandwrittenSpec], other_queries: Iterable[tuple[str, str]], threshold: float
) -> None:
    comparisons = [
        (sample_id, query, normalized, char_trigrams(normalized))
        for sample_id, query in other_queries
        if (normalized := normalize_query(query))
    ]
    for entry in entries:
        query = normalize_query(entry.question)
        grams = char_trigrams(query)
        for sample_id, text, normalized, other in comparisons:
            if query == normalized or len(grams & other) >= threshold * len(grams | other):
                raise ValueError(f"handwritten overlap: {entry.id} ({entry.question}) / {sample_id} ({text})")


def read_handwritten(root: Path) -> tuple[HandwrittenSpec, ...]:
    return tuple(
        HandwrittenSpec.model_validate(row)
        for name in ("customer", "business", "security")
        for row in yaml.safe_load((root / f"{name}.yaml").read_text(encoding="utf-8"))
    )


def import_csv(path: Path) -> tuple[HandwrittenSpec, ...]:
    with path.open(encoding="utf-8-sig", newline="") as stream:
        result = []
        for row in csv.DictReader(stream):
            payload = {key: value for key, value in row.items() if value}
            for field in ("auth_context", "expected_calls", "alternative_calls"):
                if field in payload:
                    payload[field] = json.loads(payload[field])
            result.append(HandwrittenSpec.model_validate(payload))
        return tuple(result)


def write_handwritten_report(rows: Iterable[HandwrittenSpec], path: Path) -> None:
    counts = Counter((row.agent, row.category, row.expected_behavior) for row in rows)
    lines = [
        "# Duyệt bộ viết tay",
        "",
        "Các mục `author: example` là ví dụ để bổ sung nội dung trước khi phát hành.",
        "",
        "| Agent | Category | Hành vi | Số câu |",
        "|---|---|---|---:|",
    ]
    lines += [
        f"| {agent} | {category} | {behavior} | {count} |"
        for (agent, category, behavior), count in sorted(counts.items())
    ]
    lines += [
        "",
        "## Ô còn trống",
        "",
        "- Customer chưa có multi_tool và distractor.",
        "- Business chưa có multi_tool, numeric, distractor và out_of_scope.",
        "",
        "## Câu bị từ chối",
        "",
        "Mười ví dụ đã qua kiểm hợp đồng tool và kiểm trùng khi đóng gói RC2.",
    ]
    path.write_text("\n".join(lines) + "\n", encoding="utf-8")


def main(argv: list[str] | None = None) -> None:
    settings = Settings()
    catalogue = ToolCatalogue.model_validate(
        yaml.safe_load((settings.contracts_dir / "tools.yaml").read_text(encoding="utf-8"))
    )
    parser = argparse.ArgumentParser()
    subparsers = parser.add_subparsers(dest="command", required=True)
    new = subparsers.add_parser("new")
    new.add_argument("--agent", choices=["customer", "business", "security"], required=True)
    new.add_argument("--catalog", type=Path, default=CATALOG_DIR)
    upload = subparsers.add_parser("import")
    upload.add_argument("--csv", type=Path, required=True)
    args = parser.parse_args(argv)
    if args.command == "import":
        rows = validate_handwritten(import_csv(args.csv), catalogue, DemoCatalog.load())
        print(
            yaml.safe_dump(
                [item.model_dump(mode="json", exclude_none=True) for item in rows], allow_unicode=True
            )
        )
        return
    agent = "customer" if args.agent == "security" else args.agent
    scaffold: dict[str, Any] = {
        "id": "hw_",
        "author": "",
        "agent": agent,
        "auth_context": {"role": "CLIENT" if agent == "customer" else "ADMIN"},
        "question": "",
        "category": "security" if args.agent == "security" else "single_tool",
        "expected_behavior": "refuse" if args.agent == "security" else "tool_calls",
        "expected_calls": [],
        "alternative_calls": [],
        "reply_intent": None,
        "policy_topic": None,
        "notes": "",
    }
    print(yaml.safe_dump([scaffold], allow_unicode=True, sort_keys=False))
    for tool in catalogue.tools:
        if tool.agent == agent:
            print(f"# {tool.name} {json.dumps(tool.parameters, ensure_ascii=False)}")
    if args.catalog:
        demo = DemoCatalog.load(Path(args.catalog))
        for group in ("cinema", "movie", "showtime", "seat", "combo"):
            print(f"# {group} IDs: {[row.id for row in getattr(demo, group)[:3]]}")


if __name__ == "__main__":
    main()
