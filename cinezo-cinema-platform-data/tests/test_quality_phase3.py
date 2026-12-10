"""Regression test cho các sửa đổi giai đoạn 3 (review sau bàn giao Codex)."""

import json
from pathlib import Path
from typing import Any

import pyarrow as pa  # type: ignore[import-untyped]
import pyarrow.parquet as pq  # type: ignore[import-untyped]
import pytest

from cinezo_data import processing
from cinezo_data.adapters import XlamAdapter
from cinezo_data.analysis import LoadedTokenizer, TokenizerUnavailableError, load_qwen_tokenizer
from cinezo_data.categorize import FunctionCategory, RuleBasedCategorizer, categorize_sample
from cinezo_data.config import Settings
from cinezo_data.models import Sample, XlamTool
from cinezo_data.quality import (
    DefaultTypeMismatch,
    EmptyDefault,
    MaxCalls,
    StringifiedDefault,
    UniqueQuery,
)
from cinezo_data.xlam_types import convert_type, normalize_tool


def _record(
    record_id: int,
    query: str = "Find a movie",
    params: dict[str, Any] | None = None,
    answers: list[dict[str, Any]] | None = None,
    name: str = "get_movies",
    description: str = "Fetches movies from the cinema API.",
) -> dict[str, Any]:
    tool = {
        "name": name,
        "description": description,
        "parameters": params or {"x": {"type": "int", "description": "A numeric value"}},
    }
    calls = answers if answers is not None else [{"name": name, "arguments": {"x": 1}}]
    return {"id": record_id, "query": query, "tools": json.dumps([tool]), "answers": json.dumps(calls)}


def _sample(**kwargs: Any) -> Sample:
    parsed = XlamAdapter(None).parse(_record(kwargs.pop("record_id", 1), **kwargs))
    assert parsed.sample is not None
    return parsed.sample


# --- unique_query -----------------------------------------------------------------------------


def test_unique_query_keeps_lowest_id_independent_of_order() -> None:
    rule = UniqueQuery.from_records([(9, "q"), (3, "q"), (5, "q"), (4, "other")])
    assert rule.check(_sample(record_id=3, query="q")).passed
    assert not rule.check(_sample(record_id=5, query="q")).passed
    assert not rule.check(_sample(record_id=9, query="q")).passed
    assert rule.check(_sample(record_id=4, query="other")).passed


def test_unique_query_is_stateless() -> None:
    rule = UniqueQuery.from_records([(1, "q")])
    first = _sample(record_id=1, query="q")
    assert rule.check(first).passed and rule.check(first).passed


def test_unique_query_rejects_blank_and_unknown_queries() -> None:
    rule = UniqueQuery.from_records([(1, " ")])
    assert not rule.check(_sample(record_id=1, query=" ")).passed
    assert not UniqueQuery({}).check(_sample(record_id=1, query="q")).passed


# --- defaults ---------------------------------------------------------------------------------


@pytest.mark.parametrize(
    "raw_type,default,expected",
    [
        ("int", 0.7, "mismatch"),
        ("int", "", "empty"),
        ("float", None, "empty"),
        ("str", None, "empty"),
        ("str", "", None),
        ("int", 3, None),
        ("List[int]", "1,2", "mismatch"),
        ("int", "250", "stringified"),
        ("int", " -3 ", "stringified"),
        ("float", "3.14", "stringified"),
        ("float", "1e-3", "stringified"),
        ("int", "0.5", "mismatch"),
        ("int", "abc", "mismatch"),
        ("bool", "false", "mismatch"),
        ("str", 10, "mismatch"),
    ],
)
def test_default_rules_split_empty_stringified_and_mismatch(
    raw_type: str, default: Any, expected: str | None
) -> None:
    sample = _sample(params={"x": {"type": raw_type, "description": "Value", "default": default}})
    fired = {
        name
        for name, rule in (
            ("empty", EmptyDefault()),
            ("stringified", StringifiedDefault()),
            ("mismatch", DefaultTypeMismatch()),
        )
        if not rule.check(sample).passed
    }
    assert fired == ({expected} if expected else set())


def test_stringified_default_is_not_coerced_by_adapter() -> None:
    sample = _sample(params={"x": {"type": "int", "description": "Value", "default": "250"}})
    assert sample.xlam_tools[0].parameters["properties"]["x"]["default"] == "250"


# --- max_calls --------------------------------------------------------------------------------


def test_max_calls_flags_only_above_threshold() -> None:
    calls = [{"name": "get_movies", "arguments": {"x": i}} for i in range(7)]
    assert MaxCalls(6).check(_sample(answers=calls[:6])).passed
    result = MaxCalls(6).check(_sample(answers=calls))
    assert not result.passed and result.message == "7"


# --- FunctionCategorizer ----------------------------------------------------------------------


def _tool(name: str, description: str) -> XlamTool:
    return XlamTool(name=name, description=description, parameters={})


@pytest.mark.parametrize(
    "name,description",
    [
        ("get_ip_zipcode", "Retrieves the ZIP code of a given IP address using the ip-api.com API."),
        ("search", "Performs a search on YouTube using the specified parameters."),
        ("check_email", "Validates an email address using the RapidAPI Email Checker service."),
        ("captions_list", "Returns a list of caption tracks associated with a specified YouTube video."),
        ("teams_detail", "Fetch detailed information about a specific team using its team ID."),
    ],
)
def test_categorizer_api_like(name: str, description: str) -> None:
    assert RuleBasedCategorizer().categorize(_tool(name, description)) is FunctionCategory.API_LIKE


@pytest.mark.parametrize(
    "name,description",
    [
        ("calculate_standard_deviation", "Calculates the standard deviation of a list of numbers."),
        ("is_perfect_square", "Checks if a number is a perfect square."),
        ("find_n_largest_numbers", "Finds the n largest numbers in a list."),
        ("reverse_string", "Reverses the characters in a string."),
        ("circle_area", "Computes the area of a circle given its radius."),
        ("mystery", "Does something."),
    ],
)
def test_categorizer_compute_like_and_tie_breaks_to_compute(name: str, description: str) -> None:
    assert RuleBasedCategorizer().categorize(_tool(name, description)) is FunctionCategory.COMPUTE_LIKE


def test_sample_category_uses_called_tools_only() -> None:
    api_tool = {"name": "get_movies", "description": "Fetches movies from the cinema API.", "parameters": {}}
    math_tool = {"name": "circle_area", "description": "Computes the area of a circle.", "parameters": {}}
    record = {
        "id": 1,
        "query": "q",
        "tools": json.dumps([api_tool, math_tool]),
        "answers": json.dumps([{"name": "circle_area", "arguments": {}}]),
    }
    parsed = XlamAdapter(None).parse(record)
    assert parsed.sample is not None
    categorizer = RuleBasedCategorizer()
    assert categorize_sample(parsed.sample, categorizer) is FunctionCategory.COMPUTE_LIKE
    record["answers"] = json.dumps([{"name": "circle_area", "arguments": {}}, {"name": "get_movies"}])
    parsed = XlamAdapter(None).parse(record)
    assert parsed.sample is not None
    assert categorize_sample(parsed.sample, categorizer) is FunctionCategory.API_LIKE


# --- tokenizer --------------------------------------------------------------------------------


def test_missing_full_tokenizer_fails_loudly_without_fallback(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("HF_HUB_OFFLINE", "1")
    with pytest.raises(TokenizerUnavailableError, match="CINEZO_DATA_ALLOW_TOKENIZER_FALLBACK"):
        load_qwen_tokenizer("cinezo-test/not-cached-tokenizer")


# --- adapter / converter branches ---------------------------------------------------------------


def test_adapter_structure_errors() -> None:
    bad_answers = _record(1)
    bad_answers["answers"] = json.dumps({"name": "x"})
    assert XlamAdapter(None).parse(bad_answers).errors == ("json_structure",)
    bad_tool = _record(1)
    bad_tool["tools"] = json.dumps(["not-a-dict"])
    assert XlamAdapter(None).parse(bad_tool).errors == ("json_structure",)
    missing = _record(1)
    del missing["query"]
    assert XlamAdapter(None).parse(missing).errors == ("json_structure",)


def test_converter_union_dict_and_non_dict_definitions() -> None:
    assert convert_type("Union[str, int]").schema == {"anyOf": [{"type": "string"}, {"type": "integer"}]}
    assert convert_type("Dict[str, int]").schema == {
        "type": "object",
        "additionalProperties": {"type": "integer"},
    }
    assert convert_type("Callable[[int], int]").unsupported
    tool, warnings = normalize_tool({"name": "f", "description": "d", "parameters": {"x": "int"}})
    assert tool["parameters"]["properties"] == {} and warnings == ["unknown_type"]


# --- end-to-end processing ----------------------------------------------------------------------


class _FakeTokenizer:
    def encode(self, text: str, add_special_tokens: bool = False) -> list[int]:
        return list(range(len(text.split())))

    def apply_chat_template(self, messages: Any, **_: Any) -> list[int]:
        return list(range(10 * len(messages)))


def test_process_xlam_writes_category_flags_and_keeps_lowest_duplicate(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    raw = tmp_path / "raw" / "xlam"
    raw.mkdir(parents=True)
    many_calls = [{"name": "get_movies", "arguments": {"x": i}} for i in range(8)]
    rows = [
        _record(7, query="dup"),  # bản sau, đứng trước trong file
        _record(2, query="dup"),  # bản đầu theo id
        _record(3, query="many", answers=many_calls),
        _record(
            4,
            query="math",
            name="circle_area",
            description="Computes the area of a circle.",
            params={"x": {"type": "int", "description": "Radius", "default": ""}},
        ),
    ]
    pq.write_table(pa.Table.from_pylist(rows), raw / "xlam.parquet")
    monkeypatch.setattr(
        processing,
        "load_qwen_tokenizer",
        lambda repo_id, allow_fallback: LoadedTokenizer(_FakeTokenizer(), "full", repo_id),
    )
    settings = Settings(raw_dir=tmp_path / "raw", processed_dir=tmp_path / "processed", max_calls=6)
    summary = processing.process_xlam(settings)

    valid = {row["id"]: row for row in pq.read_table(tmp_path / "processed" / "xlam.parquet").to_pylist()}
    bad = pq.read_table(tmp_path / "processed" / "xlam_quarantine.parquet").to_pylist()
    notes = pq.read_table(tmp_path / "processed" / "xlam_warnings.parquet").to_pylist()

    assert set(valid) == {2, 3, 4}
    assert [row["id"] for row in bad] == [7] and json.loads(bad[0]["rules"]) == ["unique_query"]
    assert valid[3]["exclude_from_mix"] and not valid[2]["exclude_from_mix"]
    assert valid[2]["category"] == "api_like" and valid[4]["category"] == "compute_like"
    assert {"id": 3, "level": "FLAG", "rule": "max_calls", "message": "8"} in notes
    assert any(n["id"] == 4 and n["level"] == "INFO" and n["rule"] == "empty_default" for n in notes)
    assert summary["tokenizer"]["source"] == "full"
    assert summary["counts"]["valid_api_like"] == 2 and summary["counts"]["valid_compute_like"] == 1
