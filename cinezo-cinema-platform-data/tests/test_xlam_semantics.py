"""Semantic regressions using four unchanged rows from the local xLAM Parquet."""

import json
from pathlib import Path
from typing import Any

import pyarrow as pa  # type: ignore[import-untyped]
import pyarrow.parquet as pq  # type: ignore[import-untyped]
import pytest

from cinezo_data import processing
from cinezo_data.adapters import XlamAdapter
from cinezo_data.analysis import LoadedTokenizer, compute_features
from cinezo_data.config import Settings
from cinezo_data.quality import RequiredArgumentsPresent, SensitiveCredentials
from cinezo_data.xlam_types import normalize_tool

FIXTURES = Path(__file__).parent / "fixtures"


def real_record(record_id: int) -> dict[str, Any]:
    return json.loads((FIXTURES / f"xlam_{record_id}.json").read_text(encoding="utf-8"))


def sensitive_rule(settings: Settings | None = None) -> SensitiveCredentials:
    settings = settings or Settings()
    return SensitiveCredentials(
        settings.sensitive_parameter_segments,
        settings.sensitive_parameter_exact,
        settings.sensitive_parameter_allowlist,
    )


def test_xlam_3_meaningful_defaults_are_not_required() -> None:
    sample = XlamAdapter(None).parse(real_record(3)).sample
    assert sample is not None
    tool = next(tool for tool in sample.xlam_tools if tool.name == "list_titles")
    required = set(tool.parameters["required"])
    assert not {"genres", "limit", "source_ids", "page"} & required
    assert RequiredArgumentsPresent().check(sample).passed


@pytest.mark.parametrize("default,required", [(0, False), (False, False), ("", True), (None, True)])
def test_required_default_boundary(default: Any, required: bool) -> None:
    tool, _ = normalize_tool({"name": "f", "parameters": {"x": {"type": "int", "default": default}}})
    assert ("x" in tool["parameters"]["required"]) is required


def test_xlam_280_drops_only_unsupported_distractors() -> None:
    result = XlamAdapter(None).parse(real_record(280))
    assert result.sample is not None
    assert set(result.dropped_unsupported_distractors) == {"numerical_derivative"}
    assert "unsupported_type" not in result.warnings
    names = {tool.name for tool in result.sample.xlam_tools}
    assert "bacterial_growth" in names and "numerical_derivative" not in names
    assert result.sample.n_distractor_tools == len(names) - 1
    assert compute_features(result.sample).n_tools == len(names)


def test_xlam_1349_keeps_called_unsupported_tool() -> None:
    result = XlamAdapter(None).parse(real_record(1349))
    assert result.sample is not None
    assert result.dropped_unsupported_distractors == ()
    assert "unsupported_type" in result.warnings
    assert result.sample.xlam_tools[0].name == "numerical_derivative"


def test_xlam_41345_flags_loginuser_password() -> None:
    sample = XlamAdapter(None).parse(real_record(41345)).sample
    assert sample is not None
    result = sensitive_rule().check(sample)
    assert not result.passed
    assert "loginuser.password" in result.message


@pytest.mark.parametrize("name", ["pincode", "max_tokens", "zipcode"])
def test_sensitive_name_does_not_use_substrings(name: str) -> None:
    raw = real_record(41345)
    tools = json.loads(raw["tools"])
    loginuser = next(tool for tool in tools if tool["name"] == "loginuser")
    loginuser["parameters"] = {name: {"type": "str", "description": "A harmless value"}}
    raw["tools"] = json.dumps([loginuser])
    raw["answers"] = json.dumps([{"name": "loginuser", "arguments": {name: "x"}}])
    sample = XlamAdapter(None).parse(raw).sample
    assert sample is not None
    assert sensitive_rule().check(sample).passed


@pytest.mark.parametrize("name", ["api_key", "card_number", "apiKey", "userOTP"])
def test_sensitive_complete_segments_and_names(name: str) -> None:
    raw = real_record(41345)
    tools = json.loads(raw["tools"])
    loginuser = next(tool for tool in tools if tool["name"] == "loginuser")
    loginuser["parameters"] = {name: {"type": "str", "description": "A value"}}
    raw["tools"] = json.dumps([loginuser])
    raw["answers"] = json.dumps([{"name": "loginuser", "arguments": {name: "x"}}])
    sample = XlamAdapter(None).parse(raw).sample
    assert sample is not None
    assert not sensitive_rule().check(sample).passed


def test_sensitive_parameter_allowlist() -> None:
    raw = real_record(41345)
    tools = json.loads(raw["tools"])
    loginuser = next(tool for tool in tools if tool["name"] == "loginuser")
    parameters = (*Settings().sensitive_parameter_allowlist, "nextPageToken", "password")
    loginuser["parameters"] = {name: {"type": "str", "description": "A value"} for name in parameters}
    raw["tools"] = json.dumps([loginuser])
    raw["answers"] = json.dumps([{"name": "loginuser", "arguments": {name: "x" for name in parameters}}])
    sample = XlamAdapter(None).parse(raw).sample
    assert sample is not None
    result = sensitive_rule().check(sample)
    assert not result.passed
    assert result.message == "loginuser.password"


class FakeTokenizer:
    def encode(self, text: str, add_special_tokens: bool = False) -> list[int]:
        return list(range(len(text.split())))

    def apply_chat_template(self, messages: Any, **_: Any) -> list[int]:
        return list(range(10 * len(messages)))


def test_real_rows_end_to_end(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    raw_dir = tmp_path / "raw" / "xlam"
    raw_dir.mkdir(parents=True)
    pq.write_table(
        pa.Table.from_pylist([real_record(i) for i in (3, 280, 1349, 41345)]), raw_dir / "xlam.parquet"
    )
    monkeypatch.setattr(
        processing,
        "load_qwen_tokenizer",
        lambda repo_id, allow_fallback: LoadedTokenizer(FakeTokenizer(), "full", repo_id),
    )
    settings = Settings(raw_dir=tmp_path / "raw", processed_dir=tmp_path / "processed")
    summary = processing.process_xlam(settings)
    valid = {row["id"]: row for row in pq.read_table(settings.processed_dir / "xlam.parquet").to_pylist()}
    bad = {
        row["id"]: row
        for row in pq.read_table(settings.processed_dir / "xlam_quarantine.parquet").to_pylist()
    }
    notes = pq.read_table(settings.processed_dir / "xlam_warnings.parquet").to_pylist()
    assert 3 in valid and 280 in valid and 41345 in valid
    assert 1349 in bad and "out_of_scope:unsupported_type" in json.loads(bad[1349]["rules"])
    assert json.loads(valid[41345]["exclusion_reasons"]) == ["sensitive_credentials"]
    assert valid[41345]["exclude_from_mix"]
    assert any(
        row["id"] == 280 and row["level"] == "INFO" and row["rule"] == "dropped_unsupported_distractor"
        for row in notes
    )
    assert summary["counts"]["sensitive_credentials_valid"] >= 1
