"""Price queries with explicit show dates must refer to future showtimes."""

import re

import yaml

from cinezo_data.adapters import ScenarioAdapter
from cinezo_data.config import Settings
from cinezo_data.models import ToolCatalogue
from cinezo_data.scenarios import load_scenarios


def test_ticket_price_showtime_is_not_in_past() -> None:
    settings = Settings()
    for spec in load_scenarios(settings.scenarios_dir):
        if spec.expected_behavior not in {"tool_calls", "clarify"}:
            continue
        if not any(call.name == "calculate_booking_price" for call in spec.expected_calls.calls):
            continue
        for template in spec.templates:
            dates = re.findall(r"\b(\d{1,2})/(\d{1,2})(?:/(\d{4}))?\b", template)
            times = re.findall(r"\b(\d{1,2}):(\d{2})\b", template)
            for day, month, year in dates:
                for hour, minute in times:
                    showtime = settings.reference_now.replace(
                        year=int(year) if year else settings.reference_now.year,
                        month=int(month),
                        day=int(day),
                        hour=int(hour),
                        minute=int(minute),
                    )
                    assert showtime >= settings.reference_now, (spec.scenario_id, template)


def test_generated_templates_keep_grammar_and_count() -> None:
    settings = Settings()
    catalogue = ToolCatalogue.model_validate(
        yaml.safe_load((settings.contracts_dir / "tools.yaml").read_text(encoding="utf-8"))
    )
    rows = [
        row
        for spec in load_scenarios(settings.scenarios_dir)
        for row in ScenarioAdapter(tuple(catalogue.tools), settings).expand(spec)
    ]
    assert len(rows) == 1011
    bad = re.compile(r"\b(?:trong|của) (?:vào|đúng)\b|\bHôm ngày\b|\bsuất vào ngày mai của\b", re.I)
    assert not [row.sample_id for row in rows if bad.search(row.messages[-1].content)]
