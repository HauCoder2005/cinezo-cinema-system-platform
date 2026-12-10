"""Offline fixtures for xLAM conversion, adapter, rules and outliers."""

import json
from pathlib import Path

import pytest

from cinezo_data.adapters import XlamAdapter
from cinezo_data.analysis import (
    IQRDetector,
    MADDetector,
    TokenBudgetDetector,
    compute_features,
    count_qwen_tokens,
)
from cinezo_data.quality import (
    ArgumentsKnown,
    ArgumentTypesMatch,
    DefaultTypeMismatch,
    EmptyDefault,
    ExpectedToolsAvailable,
    JsonFieldsParseable,
    KnownTypes,
    LastMessageIsUser,
    MeaningfulDescriptions,
    RequiredArgumentsPresent,
    TokenBudget,
    UniqueQuery,
)
from cinezo_data.xlam_types import convert_type


def record(tools=None, answers=None, query="Find a movie", record_id=1):
    return {
        "id": record_id,
        "query": query,
        "tools": json.dumps(
            tools
            or [
                {
                    "name": "f",
                    "description": "Find a movie now",
                    "parameters": {"x": {"type": "int", "description": "A numeric value"}},
                }
            ]
        ),
        "answers": json.dumps(answers if answers is not None else [{"name": "f", "arguments": {"x": 2}}]),
    }


def sample(**kwargs):
    parsed = XlamAdapter(None).parse(record(**kwargs))
    assert parsed.sample is not None
    return parsed.sample


def test_every_observed_type_is_accounted_for():
    doc = (Path(__file__).resolve().parents[1] / "docs/xlam-schema.md").read_text()
    observed = [
        line.split("`")[1]
        for line in doc.splitlines()
        if line.startswith("| `")
        and " | " in line
        and line.split("`")[1] not in {"id", "query", "tools", "answers"}
    ]
    for raw_type in observed:
        result = convert_type(raw_type)
        assert result.schema or result.warning
        if raw_type.startswith("Callable"):
            assert result.unsupported
        else:
            assert not result.unsupported


@pytest.mark.parametrize(
    "raw,expected",
    [
        ("str", {"type": "string"}),
        ("int", {"type": "integer"}),
        ("float", {"type": "number"}),
        ("bool", {"type": "boolean"}),
        ("List[int]", {"type": "array", "items": {"type": "integer"}}),
        (
            "Tuple[float, float]",
            {
                "type": "array",
                "prefixItems": [{"type": "number"}, {"type": "number"}],
                "minItems": 2,
                "maxItems": 2,
            },
        ),
        ("set", {"type": "array", "uniqueItems": True}),
        ("Union[int, float]", {"type": "number"}),
        ("Dict", {"type": "object"}),
    ],
)
def test_type_mapping(raw, expected):
    assert convert_type(raw).schema == expected


def test_embedded_default_and_unknown():
    converted = convert_type("str, optional, default='20'")
    assert converted.optional and converted.schema["default"] == "20"
    assert converted.schema["x-original-type"] == "str, optional, default='20'"
    assert convert_type("UnknownThing").warning == "unknown_type"


def test_adapter_json_error_and_parallel():
    broken = record()
    broken["tools"] = "["
    assert XlamAdapter(None).parse(broken).errors == ("json_parse",)
    assert not JsonFieldsParseable().check(broken).passed
    assert JsonFieldsParseable().check(record()).passed
    good = sample(answers=[{"name": "f", "arguments": {"x": 1}}, {"name": "f", "arguments": {"x": 2}}])
    assert good.has_parallel_calls and good.n_distractor_tools == 0


def test_error_rules():
    assert not ExpectedToolsAvailable().check(sample(answers=[{"name": "z", "arguments": {}}])).passed
    assert not ArgumentsKnown().check(sample(answers=[{"name": "f", "arguments": {"z": 1}}])).passed
    assert not RequiredArgumentsPresent().check(sample(answers=[{"name": "f", "arguments": {}}])).passed
    assert not ArgumentTypesMatch().check(sample(answers=[{"name": "f", "arguments": {"x": "bad"}}])).passed
    rule = UniqueQuery.from_records([(1, "Find a movie")])
    assert rule.check(sample()).passed
    assert not rule.check(sample(record_id=2)).passed


def test_warning_rules_and_features():
    s = sample(
        tools=[{"name": "f", "description": "python", "parameters": {"x": {"type": "int", "default": 0.7}}}]
    )
    assert not DefaultTypeMismatch().check(s).passed
    assert EmptyDefault().check(s).passed
    assert not MeaningfulDescriptions().check(s).passed
    features = compute_features(s)
    assert features.n_tools == 1 and features.query_words == 3


def test_unknown_type_and_empty_query_rules():
    s = sample(
        tools=[{"name": "f", "description": "A useful description", "parameters": {"x": {"type": "Mystery"}}}]
    )
    assert not KnownTypes().check(s).passed
    empty = sample(query=" ")
    assert not LastMessageIsUser().check(empty).passed


def test_token_budget_with_fake_tokenizer():
    s = sample()

    class FakeTokenizer:
        def encode(self, text, add_special_tokens=False):
            return list(text)

        def apply_chat_template(self, messages, tools, tokenize, add_generation_prompt):
            return list(range(20))

    query_tokens, total_tokens = count_qwen_tokens(s, FakeTokenizer())
    assert query_tokens == len("Find a movie") and total_tokens == 20
    assert not TokenBudget(10, lambda _: total_tokens).check(s).passed
    assert not TokenBudget(10).check_count(s.sample_id, total_tokens).passed
    assert TokenBudget(10).check(s).passed


def test_outlier_detectors():
    assert IQRDetector(1.5).detect([1, 2, 2, 3, 100])[-1]
    assert MADDetector(3.5).detect([1, 2, 2, 3, 100])[-1]
    assert TokenBudgetDetector(10).detect([1, 11]) == [False, True]
