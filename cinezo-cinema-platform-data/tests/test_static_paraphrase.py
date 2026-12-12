"""Static paraphrases must preserve the canonical train sample and reject unsafe lines."""

from pathlib import Path

from cinezo_data.config import Settings
from cinezo_data.models import Agent, DataOrigin, Message, Sample, Split, ToolCall
from cinezo_data.paraphrase import (
    StaticFileParaphraseProvider,
    clone_static_paraphrase,
    validate_static_records,
)


def _source(
    calls: tuple[ToolCall, ...] | None = None, question: str = "Suất 18:00 ngày 11/12 ở Quận 1?"
) -> Sample:
    if calls is None:
        calls = (ToolCall(name="search_showtimes", arguments={"cinema_id": 1, "date": "2026-12-11"}),)
    return Sample(
        sample_id="source.001",
        scenario_id="source",
        agent=Agent.CUSTOMER,
        category="single_tool",
        data_origin=DataOrigin.CINEZO_SCENARIO,
        split=Split.TRAIN,
        language="vi",
        messages=(Message(role="user", content=question),),
        tools=(),
        expected_calls=calls,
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
        "generator": "llm",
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
        "entity_date_missing",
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


def test_codex_prompt_version_is_preserved_in_release_provenance() -> None:
    source = _source()
    record = _record("para.codex", "Quận 1 ngày 11/12 còn suất 6h tối không?")
    record.update({"generator": "codex-2026-12-13", "prompt_version": "codex-2026-12-13"})
    decision = validate_static_records([record], {source.sample_id: source}, (), Settings())[0]
    assert decision.reason is None
    clone = clone_static_paraphrase(source, decision.record)
    assert clone.provenance is not None
    assert clone.provenance.generator == "codex-2026-12-13"
    assert clone.provenance.prompt_version == "codex-2026-12-13"


def _reasons(source: Sample, *queries: str) -> list[str | None]:
    records = [_record(f"para.{index:03d}", query) for index, query in enumerate(queries, 1)]
    return [
        item.reason for item in validate_static_records(records, {source.sample_id: source}, (), Settings())
    ]


def test_relative_dates_resolve_against_source_calls() -> None:
    tomorrow = _source()
    assert _reasons(tomorrow, "Quận 1 thứ sáu này còn suất 18h?", "q1 mai co suat 18h ko") == [None, None]
    assert _reasons(tomorrow, "Quận 1 hôm nay còn suất 18h?") == ["entity_date"]

    window = _source(
        (
            ToolCall(
                name="get_promotion_performance",
                arguments={"start_date": "2026-12-01", "end_date": "2026-12-10"},
            ),
        ),
        "Mã BAPNUOC dùng bao nhiêu lượt từ 1 đến 10/12?",
    )
    assert _reasons(
        window,
        "BAPNUOC từ đầu tháng dùng bao nhiêu lượt",
        "luot ap ma bapnuoc thang nay",
        "BAPNUOC 10 ngày đầu tháng mấy lượt",
        "BAPNUOC tuần trước mấy lượt",
        "BAPNUOC dùng bao nhiêu lượt",
    ) == [None, None, None, "entity_date", "entity_date_missing"]
    weekend = _source(
        (
            ToolCall(
                name="get_promotion_performance",
                arguments={"start_date": "2026-12-05", "end_date": "2026-12-06"},
            ),
        ),
        "Mã CUOITUAN dùng bao nhiêu lượt cuối tuần 5–6/12?",
    )
    assert _reasons(weekend, "cuoituan cuoi tuan truoc may luot", "CUOITUAN cuối tuần này mấy lượt") == [
        None,
        "entity_date",
    ]


def test_v2_cinema_alias_preserves_entity_in_paraphrase() -> None:
    source = _source(question="Cinezo Quận 1 ngày 11/12 còn suất 18h?")
    decision = validate_static_records(
        [_record("para.alias", "q1 ngay 11/12 con suat 18h ko")],
        {source.sample_id: source},
        (),
        Settings(),
        ("Cinezo Quận 1",),
    )[0]
    assert decision.reason is None


def test_dateless_calls_do_not_require_a_date() -> None:
    source = _source(
        (ToolCall(name="search_movies", arguments={"status": "NOW_SHOWING"}),), "Hôm nay chiếu phim gì?"
    )
    assert _reasons(source, "Đang chiếu phim gì vậy?") == [None]


def test_forecast_horizon_must_match() -> None:
    source = _source(
        (ToolCall(name="forecast_revenue", arguments={"horizon_days": 7}),), "Dự báo doanh thu 7 ngày tới"
    )
    assert _reasons(source, "du bao doanh thu mot tuan toi", "du bao doanh thu 3 ngay toi") == [
        None,
        "entity_horizon",
    ]
