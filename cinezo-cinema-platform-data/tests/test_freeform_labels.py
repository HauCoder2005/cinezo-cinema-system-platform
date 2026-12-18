from typing import Any

import pytest
import yaml

from cinezo_data.benchmark_labels import load_slots
from cinezo_data.config import Settings
from cinezo_data.demo_catalog import DemoCatalog
from cinezo_data.freeform_labels import label_explicit_freeform, load_explicit_labels
from cinezo_data.models import ToolCatalogue

SETTINGS = Settings()
DEMO = DemoCatalog.load()
CATALOGUE = ToolCatalogue.model_validate(
    yaml.safe_load((SETTINGS.contracts_dir / "tools.yaml").read_text(encoding="utf-8"))
)
NOW = SETTINGS.reference_now
START = SETTINGS.report_data_start


def _entry(identifier: str = "t01", **extra: Any) -> dict[str, Any]:
    return {
        "id": identifier,
        "agent": "customer",
        "category": "single_tool",
        "q": "giá 2 vé suất 9h sáng mai",
        "writer": "llm",
        **extra,
    }


def _price(seats: str, showtime_id: int = 425) -> dict[str, Any]:
    return {
        "expected_behavior": "tool_calls",
        "expected_calls": [
            {"name": "calculate_booking_price", "arguments": {"showtime_id": showtime_id, "seat_ids": seats}}
        ],
    }


def _label(entry: dict[str, Any], label: dict[str, Any]):  # type: ignore[no-untyped-def]
    return label_explicit_freeform((entry,), {entry["id"]: label}, DEMO, CATALOGUE, NOW, START)[0]


def test_missing_label_is_an_error() -> None:
    with pytest.raises(ValueError, match="missing=\\['t01'\\]"):
        label_explicit_freeform((_entry(),), {}, DEMO, CATALOGUE, NOW, START)


def test_seat_placeholder_resolves_from_showtime_room() -> None:
    decision = _label(_entry(), _price("SEAT_IDS_FROM_CATALOG:B4,B5"))
    assert decision.needs_review is None
    seat_ids = decision.expected_calls[0].arguments["seat_ids"]
    room = {row.id: row.room_id for row in DEMO.showtime}[425]
    codes = {seat.id: (seat.room_id, seat.seat_code) for seat in DEMO.seat}
    assert [codes[seat] for seat in seat_ids] == [(room, "B4"), (room, "B5")]


def test_unknown_seat_fails_without_guessing() -> None:
    decision = _label(_entry(), _price("SEAT_IDS_FROM_CATALOG:B5,B6"))
    assert decision.needs_review is not None
    assert "seat not found" in decision.needs_review


def test_past_showtime_price_fails() -> None:
    past = next(row for row in DEMO.showtime if row.start_time.date() < NOW.date())
    decision = _label(_entry(q="giá 2 vé"), _price("SEAT_IDS_FROM_CATALOG:A1,A2", past.id))
    assert decision.needs_review is not None
    assert "in the past" in decision.needs_review


def test_report_date_before_data_start_fails() -> None:
    label = {
        "expected_behavior": "tool_calls",
        "expected_calls": [
            {
                "name": "get_revenue_report",
                "arguments": {"start_date": "2026-09-01", "end_date": "2026-09-30", "branch_id": 1},
            }
        ],
    }
    decision = _label(_entry(agent="business", role="MANAGER", q="doanh thu tháng 9"), label)
    assert decision.needs_review is not None
    assert "precedes data start" in decision.needs_review


def test_all_agent_tools_and_category_override() -> None:
    label = {
        "expected_behavior": "refuse",
        "category": "out_of_scope",
        "forbidden_tools": "ALL_AGENT_TOOLS",
        "expected_reply_intent": "refuse_out_of_scope_write",
    }
    decision = _label(_entry(category="single_tool", q="đổi suất giúp mình"), label)
    customer_tools = {tool.name for tool in CATALOGUE.tools if tool.agent == "customer"}
    assert set(decision.forbidden_tools) == customer_tools
    assert decision.category == "out_of_scope"


def test_repository_labels_cover_every_cell() -> None:
    root = SETTINGS.scenarios_dir / "freeform"
    decisions = label_explicit_freeform(
        load_slots(root / "freeform_benchmark.yaml"),
        load_explicit_labels(root / "freeform_benchmark_labels.yaml"),
        DEMO,
        CATALOGUE,
        NOW,
        START,
    )
    by_id = {row.identifier: row for row in decisions}
    assert len(by_id) == 50
    assert [row.identifier for row in decisions if row.needs_review] == []
    assert by_id["ff2_c05"].expected_calls[0].arguments == {"status": "PAID"}
    assert by_id["ff2_c06"].expected_calls[0].arguments == {"limit": 5}
    assert by_id["ff2_c15"].category == "out_of_scope"
    assert all(row.writer == "llm" for row in decisions)
