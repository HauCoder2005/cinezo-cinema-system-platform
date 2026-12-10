"""Kiểm tra cấu hình hiện có và ranh giới module."""

import ast
from pathlib import Path

import yaml

from cinezo_ai.config import ExperimentConfig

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
