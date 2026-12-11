"""Static paraphrases must preserve the canonical train sample and reject unsafe lines."""

from pathlib import Path

from cinezo_data.config import Settings
from cinezo_data.models import Agent, DataOrigin, Message, Sample, Split
from cinezo_data.paraphrase import (
    StaticFileParaphraseProvider,
    clone_static_paraphrase,
    validate_static_records,
)


def _source() -> Sample:
    return Sample(
        sample_id="source.001",
        scenario_id="source",
        agent=Agent.CUSTOMER,
        category="single_tool",
        data_origin=DataOrigin.CINEZO_SCENARIO,
        split=Split.TRAIN,
        language="vi",
        messages=(Message(role="user", content="Suất 18:00 ngày 11/12 ở Quận 1?"),),
        tools=(),
        expected_calls=(),
        expected_reply_intent="answer",
    )


def _record(identifier: str, query: str) -> dict[str, str]:
    return {
        "paraphrase_id": identifier,
        "scenario_id": "source",
        "source_sample_id": "source.001",
        "agent": "customer",
        "split": "train",
        "data_origin": "cinezo_paraphrase",
        "generator": "claude",
        "generated_at": "2026-12-12",
        "style": "accented",
        "query": query,
    }


def test_static_validator_isolates_bad_lines_and_clone_preserves_truth() -> None:
    source = _source()
    records = [
        _record("para.001", "Quận 1 ngày 11/12 còn suất 6h tối không?"),
        _record("para.002", "Cinezo Demo Quận 1 ngày 11/12 còn suất 6h tối?"),
        _record("para.003", "Quận 1 ngày 9/12 còn suất 6h tối không?"),
        _record("para.004", "Quận 1 ngày 11/12 còn suất 6h tối không?"),
        _record("para.005", "Quận 1 ngày 11 tháng 12 còn suất 18h không?"),
        _record("para.006", "Quận 1 còn suất 18h không?"),
    ]
    decisions = validate_static_records(records, {source.sample_id: source}, (), Settings())
    assert [item.reason for item in decisions] == [
        None,
        "demo_name",
        "entity_date",
        "duplicate_query",
        None,
        "entity_date",
    ]
    clone = clone_static_paraphrase(source, decisions[0].record)
    assert clone.sample_id == "para.001"
    assert clone.scenario_id == source.scenario_id
    assert clone.expected_calls == source.expected_calls
    assert clone.messages[-1].content == records[0]["query"]
    assert clone.provenance.source_sample_id == source.sample_id


def test_static_provider_reads_file_without_network(tmp_path: Path) -> None:
    path = tmp_path / "paraphrases.jsonl"
    path.write_text('{"scenario_id":"source","query":"Câu một"}\nnot json\n', encoding="utf-8")
    records, errors = StaticFileParaphraseProvider(path).read()
    assert len(records) == 1
    assert errors == ((2, "invalid_json"),)
