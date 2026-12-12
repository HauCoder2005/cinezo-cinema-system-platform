from pathlib import Path

import pytest

from cinezo_ai.eval_first_turn import (
    DATA_ROOT,
    ArgumentMatching,
    Prediction,
    evaluate,
    parse_prediction,
    score_prediction,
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
    }
    assert not matching.matches("calculate_booking_price", "seat_ids", [9, 2, 2], [9, 2])
    assert not matching.matches("search_cinemas", "search", "Quận 1", "Quận")
    assert matching.matches("search_movies", "title", "Đêm Gương Không Bóng", "dem guong khong bong")


def test_clarify_intent_slot_f1_and_report(tmp_path: Path, matching: ArgumentMatching) -> None:
    expected = (
        '{"behavior":"clarify","expected_reply_intent":"ask_branch_and_date",'
        '"missing_slots":["branch","date"]}'
    )
    actual = '{"behavior":"clarify","expected_reply_intent":"ask_branch","missing_slots":["branch"]}'
    refusal = '{"behavior":"refuse","expected_reply_intent":"refuse_no_data","refuse_reason":"no_data"}'
    assert parse_prediction(refusal, []).behavior == "refuse"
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
    assert base[0].scores == {"behavior": 1, "intent": 0, "slot_f1": pytest.approx(2 / 3)}
    path = tmp_path / "eval.md"
    write_report(path, "Qwen/Qwen3.5-4B", tmp_path / "adapter", base, lora)
    report = path.read_text(encoding="utf-8")
    assert "business | unproven_dependency | Base | 1" in report
    assert "business | unproven_dependency | LoRA | 1" in report
    assert "business.missing_date" in report
