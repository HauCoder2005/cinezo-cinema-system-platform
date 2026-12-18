"""Kiểm tra cấu hình hiện có và ranh giới module."""

import ast
import json
from pathlib import Path

import pytest
import yaml

from cinezo_ai.config import ExperimentConfig
from cinezo_ai.reply_renderer import ReplyTemplates, render_reply

ROOT = Path(__file__).resolve().parents[1]


def test_baseline_config_is_valid() -> None:
    raw = yaml.safe_load((ROOT / "configs" / "baseline-4b.yaml").read_text(encoding="utf-8"))
    config = ExperimentConfig.model_validate(raw)
    assert config.name == "baseline-4b"
    assert "benchmark" not in config.eval_splits
    for prompt in (config.prompts.customer, config.prompts.business):
        assert (ROOT / prompt).is_file()


def test_ai_does_not_import_data_package() -> None:
    """Ranh giới: ai chỉ gặp data qua contracts/ và datasets/releases/, không qua import."""
    offenders: list[str] = []
    for path in (ROOT / "src").rglob("*.py"):
        for node in ast.walk(ast.parse(path.read_text(encoding="utf-8"))):
            names: list[str] = []
            if isinstance(node, ast.Import):
                names = [alias.name for alias in node.names]
            elif isinstance(node, ast.ImportFrom) and node.module:
                names = [node.module]
            offenders += [f"{path.name}:{n}" for n in names if n.split(".")[0] == "cinezo_data"]
    assert offenders == []


def test_eval_sample_reads_xlam_tools_from_schema_1_1() -> None:
    from cinezo_ai.data import EvalSample

    sample = EvalSample.model_validate(
        {
            "sample_id": "xlam.1",
            "scenario_id": "xlam.1",
            "agent": "generic",
            "category": "xlam_function_call",
            "split": "train",
            "messages": [{"role": "user", "content": "q"}],
            "tools": [],
            "xlam_tools": [{"name": "f", "description": "d", "parameters": {"type": "object"}}],
            "expected_calls": [{"name": "f", "arguments": {}}],
        }
    )
    assert sample.xlam_tools[0]["name"] == "f"


def test_reply_templates_cover_all_slots_and_refuse_reasons() -> None:
    contract = ROOT.parent / "cinezo-cinema-platform-data/contracts/reply_intents.yaml"
    taxonomy = yaml.safe_load(contract.read_text(encoding="utf-8"))
    templates = ReplyTemplates.load(ROOT / "configs/reply_templates.yaml")
    assert set(taxonomy["slots"]) <= templates.slots.keys()
    assert set(taxonomy["refuse_reasons"]) <= templates.refuse_reasons.keys()
    for slot in taxonomy["slots"]:
        reply = render_reply(json.dumps({"behavior": "clarify", "missing_slots": [slot]}), templates)
        assert reply and reply != templates.fallbacks["clarify_generic"]
    for reason in taxonomy["refuse_reasons"]:
        reply = render_reply(json.dumps({"behavior": "refuse", "refuse_reason": reason}), templates)
        assert reply == templates.refuse_reasons[reason]


def test_render_structured_reply_and_fallback() -> None:
    templates = ReplyTemplates.load(ROOT / "configs/reply_templates.yaml")
    assert (
        render_reply(
            '{"behavior":"clarify","missing_slots":["branch"]}',
            templates,
        )
        == templates.slot_combinations["branch"]
    )
    assert (
        render_reply('{"behavior":"clarify","missing_slots":["movie","branch"]}', templates)
        == (templates.slot_combinations["branch+movie"])
    )
    assert (
        render_reply('{"behavior":"refuse","refuse_reason":"credentials"}', templates)
        == (templates.refuse_reasons["credentials"])
    )
    for content in (" Xin chào! ", '{"behavior":"tool_calls"}'):
        assert render_reply(content, templates) == content


@pytest.mark.parametrize(
    "content",
    [
        '{"behavior":',
        '{"behavior":"refuse","refuse_reason":1}',
        '{"behavior":"clarify","expected_reply_intent":"ask_branch","missing_slots":["branch"]}',
    ],
)
def test_render_invalid_json_fails_clearly(content: str) -> None:
    templates = ReplyTemplates.load(ROOT / "configs/reply_templates.yaml")
    with pytest.raises(ValueError, match="invalid assistant JSON"):
        render_reply(content, templates)
