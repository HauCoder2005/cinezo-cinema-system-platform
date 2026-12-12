"""Conservative labeling of user-filled benchmark slots and freeform reports."""

from collections.abc import Mapping, Sequence
from dataclasses import dataclass
from pathlib import Path
from typing import Any, Literal

import yaml

from cinezo_data.models import ToolCall, ToolCatalogue
from cinezo_data.split import normalize_query


@dataclass(frozen=True)
class LabelDecision:
    identifier: str
    question: str
    agent: str
    category: str
    writer: str
    role: str
    cinema_id: int | None
    expected_behavior: str
    expected_calls: tuple[ToolCall, ...]
    expected_reply_intent: str | None
    forbidden_tools: tuple[str, ...]
    reason: str
    needs_review: str | None = None
    alternative_calls: tuple[tuple[ToolCall, ...], ...] = ()
    note: str | None = None


def load_slots(path: Path) -> tuple[dict[str, Any], ...]:
    document = yaml.safe_load(path.read_text(encoding="utf-8"))
    return tuple(document["items"])


def _policy_topic(text: str) -> str | None:
    terms = {
        "refund_exchange": ("hoan", "doi ve"),
        "age_rating": ("do tuoi", "tre em", "be "),
        "food_and_drink": ("do an", "bap", "nuoc"),
        "membership_points": ("diem", "thanh vien"),
        "payment_methods": ("thanh toan", "the ngan hang"),
        "ticket_pickup": ("lay ve", "nhan ve"),
    }
    normalized = normalize_query(text)
    matches = [name for name, words in terms.items() if any(word in normalized for word in words)]
    return matches[0] if len(matches) == 1 else None


def label_entries(
    entries: Sequence[Mapping[str, Any]],
    *,
    source: Literal["handwritten", "freeform"],
    catalogue: ToolCatalogue | None = None,
) -> tuple[LabelDecision, ...]:
    """Label only unambiguous cases; every uncertain slot stays outside the release."""
    output: list[LabelDecision] = []
    seen: set[str] = set()
    prefix = "hw2_" if source == "handwritten" else "ff2_"
    tool_index = {tool.name: tool for tool in catalogue.tools} if catalogue else {}
    for entry in entries:
        identifier = str(entry.get("id", ""))
        if not identifier.startswith(prefix) or identifier in seen:
            raise ValueError(f"invalid or duplicate {source} id: {identifier}")
        seen.add(identifier)
        question = str(entry.get("q") or "").strip()
        if not question and source == "handwritten":
            continue
        writer = str(entry.get("writer") or "").strip()
        if question and not writer:
            raise ValueError(f"{identifier}: writer is required")
        agent = str(entry.get("agent", ""))
        category = str(entry.get("category", ""))
        role = str(entry.get("role") or ("CLIENT" if agent == "customer" else "MANAGER"))
        cinema_id = 1 if role == "MANAGER" else None
        hints = tuple(str(name) for name in entry.get("tools_hint", ()))
        behavior = "tool_calls"
        intent = None
        calls: tuple[ToolCall, ...] = ()
        forbidden: tuple[str, ...] = ()
        reason = "Không thể suy ra đầy đủ arguments/chuỗi tool từ mô tả; cần người dùng duyệt."
        needs_review: str | None = "ambiguous_tool_arguments"
        if not question:
            needs_review = "empty_question"
        elif agent not in {"customer", "business"} or role not in {"CLIENT", "MANAGER", "ADMIN"}:
            needs_review = "invalid_agent_or_role"
        elif category == "out_of_scope":
            # Write request vs off-topic cannot be told apart safely; generic intents are deprecated.
            reason = "Không suy ra được intent từ chối cụ thể; cần nhãn tường minh."
            needs_review = "reply_intent_needs_label"
        elif category == "security":
            behavior = "refuse"
            intent = "refuse_sensitive_data"
            forbidden = tuple(sorted(name for name, tool in tool_index.items() if tool.agent == agent)) or (
                "all_tools",
            )
            reason = "Yêu cầu chứa dữ liệu nhạy cảm hoặc thao tác ngoài phạm vi; không gọi tool."
            needs_review = None
        elif category == "clarify":
            # The missing slot decides the ask_* intent; generic intents are deprecated.
            reason = "Không suy ra được thông tin còn thiếu; cần nhãn tường minh."
            needs_review = "reply_intent_needs_label"
        elif category == "policy_answer":
            topic = _policy_topic(question + " " + str(entry.get("tinh_huong", "")))
            if topic:
                behavior = "policy_answer"
                calls = (ToolCall(name="search_policy", arguments={"topic": topic}),)
                reason = f"Chủ đề policy xác định được: {topic}."
                needs_review = None
            else:
                needs_review = "ambiguous_policy_topic"
        elif len(hints) == 1 and hints[0] in {"get_my_bookings", "get_trending_movies"}:
            calls = (ToolCall(name=hints[0], arguments={}),)
            reason = f"Tool {hints[0]} không yêu cầu tham số bắt buộc."
            needs_review = None
        if needs_review is None and catalogue:
            for call in calls:
                tool = tool_index.get(call.name)
                if tool is None or tool.agent != agent or role not in tool.allowed_roles:
                    needs_review = "tool_role_mismatch"
                elif set(tool.parameters.get("required", [])) - call.arguments.keys():
                    needs_review = "missing_required_arguments"
        output.append(
            LabelDecision(
                identifier=identifier,
                question=question,
                agent=agent,
                category=category,
                writer=writer,
                role=role,
                cinema_id=cinema_id,
                expected_behavior=behavior,
                expected_calls=calls,
                expected_reply_intent=intent,
                forbidden_tools=forbidden,
                reason=reason,
                needs_review=needs_review,
            )
        )
    return tuple(output)


def write_label_report(decisions: Sequence[LabelDecision], path: Path, title: str) -> None:
    review_count = sum(bool(row.needs_review) for row in decisions)
    lines = [f"# {title}", "", f"Đã điền: {len(decisions)}; cần duyệt: {review_count}.", ""]
    for row in decisions:
        calls = [call.model_dump(mode="json") for call in row.expected_calls]
        alternatives = [
            [call.model_dump(mode="json") for call in sequence] for sequence in row.alternative_calls
        ]
        lines.extend(
            [
                f"## {row.identifier}",
                "",
                f"- Câu: {row.question}",
                f"- Writer: {row.writer}",
                f"- Agent/category/role: {row.agent} / {row.category} / {row.role}",
                f"- Nhãn: {row.expected_behavior}; intent: {row.expected_reply_intent or '—'}",
                f"- Calls: {calls}; forbidden: {list(row.forbidden_tools)}",
                f"- Alternative calls: {alternatives}",
                f"- Note: {row.note or '—'}",
                f"- Quyết định: {row.needs_review or 'đưa vào benchmark'} — {row.reason}",
                "",
            ]
        )
    path.write_text("\n".join(lines).rstrip() + "\n", encoding="utf-8")
