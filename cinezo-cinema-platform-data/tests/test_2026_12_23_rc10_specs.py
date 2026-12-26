import json
from pathlib import Path

import yaml

from cinezo_data.config import Settings
from cinezo_data.models import ToolCatalogue
from cinezo_data.scenarios import load_scenarios, validate_scenarios

ROOT = Path(__file__).resolve().parents[1]


def test_rc10_candidate_contract_and_all_scenario_variations():
    catalogue = ToolCatalogue.model_validate(yaml.safe_load((ROOT / "contracts/rc10/tools.yaml").read_text()))
    scenarios = load_scenarios(ROOT / "scenarios/rc10")
    validate_scenarios(scenarios, catalogue, Settings())
    assert len(scenarios) >= 13
    called = {c.name for s in scenarios for c in s.expected_calls.calls}
    assert {
        "get_low_occupancy_showtimes",
        "recommend_showtime_changes",
        "suggest_promotions",
        "get_concession_performance",
        "get_marketing_brief",
        "draft_marketing_copy",
    } <= called
    ai = json.loads(
        (
            ROOT.parent / "cinezo-cinema-platform-ai/configs/serving/2026-12-23-rc10-serving-contract.json"
        ).read_text()
    )
    specs = {t.name: t.parameters for t in catalogue.tools}
    assert all(specs[t["name"]] == t["parameters"] for t in ai["tools"]["business"][-6:])


def test_rc10_reply_intents_use_existing_taxonomy():
    from cinezo_data.reply_intents import load_reply_intents

    declared = load_reply_intents(ROOT / "contracts/rc10")
    for spec in load_scenarios(ROOT / "scenarios/rc10"):
        if spec.expected_reply_intent:
            assert spec.expected_reply_intent in declared
