import pytest
import yaml

from cinezo_data.benchmark_labels import label_entries, load_slots
from cinezo_data.config import Settings
from cinezo_data.demo_catalog import DemoCatalog
from cinezo_data.freeform import FreeformAdapter, load_freeform
from cinezo_data.freeform_labels import label_explicit_freeform, load_explicit_labels
from cinezo_data.handwritten import read_handwritten
from cinezo_data.models import ToolCatalogue
from cinezo_data.reply_intents import load_reply_intents
from cinezo_data.scenarios import load_scenarios

SETTINGS = Settings()
INTENTS = load_reply_intents(SETTINGS.contracts_dir)
GENERIC = {"ask_missing_information", "refuse_out_of_scope"}


def _source_intents() -> dict[str, str]:
    catalogue = ToolCatalogue.model_validate(
        yaml.safe_load((SETTINGS.contracts_dir / "tools.yaml").read_text(encoding="utf-8"))
    )
    demo = DemoCatalog.load()
    root = SETTINGS.scenarios_dir
    found: dict[str, str] = {}
    for spec in load_scenarios(root):
        if spec.expected_reply_intent:
            found[spec.scenario_id] = spec.expected_reply_intent
    for item in read_handwritten(root / "handwritten"):
        if item.reply_intent:
            found[item.id] = item.reply_intent
    adapter = FreeformAdapter(catalogue, demo)
    for row in load_freeform(root / "freeform/claude_freeform_v1.yaml"):
        mapping = adapter.adapt(row)
        if mapping.reply_intent and mapping.needs_review is None:
            found[row.id] = mapping.reply_intent
    explicit = label_explicit_freeform(
        load_slots(root / "freeform/freeform_benchmark.yaml"),
        load_explicit_labels(root / "freeform/freeform_benchmark_labels.yaml"),
        demo,
        catalogue,
        SETTINGS.reference_now,
        SETTINGS.report_data_start,
    )
    human = label_entries(load_slots(root / "handwritten/human_written.yaml"), source="handwritten")
    for decision in (*explicit, *human):
        if decision.expected_reply_intent and decision.needs_review is None:
            found[decision.identifier] = decision.expected_reply_intent
    return found


def test_taxonomy_excludes_generic_intents() -> None:
    assert not GENERIC & INTENTS


def test_every_source_intent_is_declared() -> None:
    unknown = {key: value for key, value in _source_intents().items() if value not in INTENTS}
    assert unknown == {}


@pytest.mark.parametrize("category", ["clarify", "out_of_scope"])
def test_inferred_labels_never_use_generic_intent(category: str) -> None:
    entry = {"id": "hw2_x", "agent": "customer", "category": category, "q": "cho mình hỏi", "writer": "u"}
    decision = label_entries((entry,), source="handwritten")[0]
    assert decision.expected_reply_intent not in GENERIC
    assert decision.needs_review is not None
