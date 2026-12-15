from pathlib import Path

import pytest

from cinezo_ai.eval_first_turn import (
    DATA_ROOT,
    ArgumentMatching,
    CaseResult,
    Prediction,
    case_errors,
    evaluate,
    parse_prediction,
    score_prediction,
    write_predictions,
    write_report,
)
from cinezo_ai.llm import ToolCallRequest
from cinezo_ai.train_sft import FirstTurnSample


@pytest.fixture
def matching() -> ArgumentMatching:
    return ArgumentMatching.load(
        DATA_ROOT / "contracts/argument_matching.yaml", DATA_ROOT / "demo/catalog/v2"
    )


def test_xml_decodes_typed_arguments_and_preserves_text() -> None:
    tool = {
        "name": "example",
        "parameters": {"properties": {"seats": {"type": "array"}, "code": {"type": "string"}}},
    }
    output = (
        "<tool_call>\n<function=example>\n<parameter=seats>\n[1, 3]\n</parameter>\n"
        "<parameter=code>\n007\n</parameter>\n</function>\n</tool_call><|im_end|>"
    )
    assert parse_prediction(output, [tool]) == Prediction(
        "tool", calls=(ToolCallRequest(name="example", arguments={"seats": [1, 3], "code": "007"}),)
    )
    with pytest.raises(ValueError, match="invalid Qwen tool call"):
        parse_prediction(output.removesuffix("</tool_call><|im_end|>"), [tool])
    assert parse_prediction("Bạn muốn xem phim nào?", []).behavior == "invalid"


def test_tool_metrics_resolve_entities_and_match_unordered_arguments(matching: ArgumentMatching) -> None:
    expected = Prediction(
        "tool",
        calls=(
            ToolCallRequest(name="search_cinemas", arguments={"search": "Cinezo Bình Thạnh"}),
            ToolCallRequest(name="calculate_booking_price", arguments={"seat_ids": [9, 2, 2], "code": "VIP"}),
        ),
    )
    booking = ToolCallRequest(
        name="calculate_booking_price", arguments={"code": "vip", "seat_ids": [2, 2, 9]}
    )
    alias = ToolCallRequest(name="search_cinemas", arguments={"search": "B.Thạnh"})
    assert score_prediction(expected, Prediction("tool", (booking, alias)), matching) == {
        "behavior": 1,
        "tool_set": 1,
        "arguments": 1,
        "partial_progress": 1,
    }
    partial = score_prediction(expected, Prediction("tool", (alias,)), matching)
    assert partial == {"behavior": 1, "tool_set": 0, "arguments": 0, "partial_progress": 1}
    duplicate = Prediction("tool", (alias, alias))
    assert score_prediction(expected, duplicate, matching)["tool_set"] == 0
    assert not matching.matches("calculate_booking_price", "seat_ids", [9, 2, 2], [9, 2])
    assert not matching.matches("search_cinemas", "search", "Quận 1", "Quận")
    assert matching.matches("search_movies", "title", "Đêm Gương Không Bóng", "dem guong khong bong")


def test_clarify_slots_refuse_reason_and_prediction_report(
    tmp_path: Path, matching: ArgumentMatching
) -> None:
    expected = '{"behavior":"clarify","missing_slots":["branch","date"]}'
    actual = '{"behavior":"clarify","missing_slots":["branch"]}'
    refusal = '{"behavior":"refuse","refuse_reason":"no_data"}'
    assert parse_prediction(refusal, []).behavior == "refuse"
    assert score_prediction(
        Prediction("refuse", refuse_reason="no_data"),
        Prediction("refuse", refuse_reason="write_operation"),
        matching,
    ) == {"behavior": 1, "refuse_reason": 0}
    sample = FirstTurnSample(
        sample_id="business.missing_date",
        agent="business",
        split="test",
        messages=[{"role": "user", "content": "Kết quả?"}, {"role": "assistant", "content": expected}],
        tools=[],
        unproven_dependency=True,
    )
    base = evaluate([sample], lambda _: actual, matching)
    lora = evaluate([sample], lambda _: expected, matching)
    assert base[0].scores == {"behavior": 1, "slot_f1": pytest.approx(2 / 3)}
    path = tmp_path / "eval.md"
    write_report(path, "Qwen/Qwen3.5-4B", tmp_path / "adapter", {"Base": base, "LoRA": lora}, matching)
    report = path.read_text(encoding="utf-8")
    assert "business | unproven_dependency | Base | 1" in report
    assert "business | unproven_dependency | LoRA | 1" in report
    assert "business.missing_date" in report
    assert report.startswith("# Đánh giá lượt đầu trên tập test")
    benchmark = tmp_path / "benchmark.md"
    write_report(
        benchmark, "Qwen/Qwen3.5-4B", tmp_path / "adapter", {"LoRA": lora}, matching, split="benchmark"
    )
    assert benchmark.read_text(encoding="utf-8").startswith("# Đánh giá lượt đầu trên tập benchmark")
    predictions = tmp_path / "predictions.jsonl"
    write_predictions(predictions, {"Base": base, "LoRA": lora}, matching)
    import json

    rows = [json.loads(line) for line in predictions.read_text(encoding="utf-8").splitlines()]
    assert len(rows) == 2
    assert rows[0]["raw_output"] == actual
    assert rows[0]["prediction"]["missing_slots"] == ["branch"]
    assert rows[0]["label"]["missing_slots"] == ["branch", "date"]
    assert rows[0]["errors"] == [{"reason": "missing_slot", "parameter": "date"}]


def test_parameter_errors_identify_mismatched_and_missing_values(matching: ArgumentMatching) -> None:
    sample = FirstTurnSample(
        sample_id="business.argument_case",
        agent="business",
        split="test",
        messages=[{"role": "user", "content": "Doanh thu?"}, {"role": "assistant", "tool_calls": []}],
        tools=[],
        unproven_dependency=False,
    )
    expected = Prediction(
        "tool",
        (
            ToolCallRequest(
                name="get_revenue_report",
                arguments={
                    "branch_id": 4,
                    "start_date": "2026-12-01",
                    "end_date": "2026-12-10",
                },
            ),
        ),
    )
    actual = Prediction(
        "tool",
        (
            ToolCallRequest(
                name="get_revenue_report",
                arguments={
                    "branch_id": 5,
                    "start_date": "2026-12-01",
                },
            ),
        ),
    )
    case = CaseResult(sample, expected, actual, score_prediction(expected, actual, matching))
    errors = case_errors(case, matching)
    assert {item["reason"] for item in errors} == {"missing_parameter", "value_mismatch"}
    assert {item["parameter"] for item in errors} == {"branch_id", "end_date"}
