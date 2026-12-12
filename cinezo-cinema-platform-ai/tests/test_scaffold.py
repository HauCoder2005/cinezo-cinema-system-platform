"""Kiểm tra cấu hình hiện có và ranh giới module."""

import ast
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


def test_reply_templates_cover_active_intents() -> None:
    contract = ROOT.parent / "cinezo-cinema-platform-data/contracts/reply_intents.yaml"
    taxonomy = yaml.safe_load(contract.read_text(encoding="utf-8"))
    active = {intent for group in taxonomy["intents"].values() for intent in group}
    active.difference_update(taxonomy["deprecated"])
    templates = ReplyTemplates.load(ROOT / "configs/reply_templates.yaml")
    assert active <= {intent for intent, text in templates.intents.items() if text.strip()}
    assert set(taxonomy["slots"]) <= templates.slots.keys()
    assert set(taxonomy["refuse_reasons"]) <= templates.refuse_reasons.keys()


def test_render_structured_reply_and_fallback() -> None:
    templates = ReplyTemplates.load(ROOT / "configs/reply_templates.yaml")
    assert (
        render_reply(
            '{"behavior":"clarify","expected_reply_intent":"ask_branch","missing_slots":["branch"]}',
            templates,
        )
        == templates.intents["ask_branch"]
    )
    assert render_reply('{"behavior":"clarify","missing_slots":["branch"]}', templates) == (
        "Bạn cho mình thêm thông tin về chi nhánh nhé?"
    )
    assert (
        render_reply('{"behavior":"refuse","refuse_reason":"credentials"}', templates)
        == (templates.refuse_reasons["credentials"])
    )
    for content in (" Xin chào! ", '{"behavior":"tool_calls"}'):
        assert render_reply(content, templates) == content


@pytest.mark.parametrize("content", ['{"behavior":', '{"behavior":"refuse","refuse_reason":1}'])
def test_render_invalid_json_fails_clearly(content: str) -> None:
    templates = ReplyTemplates.load(ROOT / "configs/reply_templates.yaml")
    with pytest.raises(ValueError, match="invalid assistant JSON"):
        render_reply(content, templates)
