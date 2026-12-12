from pathlib import Path

import pytest

from cinezo_ai.data import BenchmarkLeakageError, Purpose
from cinezo_ai.train_sft import IGNORE_INDEX, FirstTurnSample, encode_sample, load_first_turn


def test_training_rejects_benchmark_before_reading_manifest(tmp_path: Path) -> None:
    with pytest.raises(BenchmarkLeakageError):
        load_first_turn(tmp_path, "customer", "benchmark", Purpose.TRAINING)


def test_qwen_template_supervises_only_tool_call_and_eos() -> None:
    transformers = pytest.importorskip("transformers")
    try:
        tokenizer = transformers.AutoTokenizer.from_pretrained("Qwen/Qwen3.5-4B", local_files_only=True)
    except OSError:
        pytest.skip("Qwen3.5 tokenizer is not cached")
    sample = FirstTurnSample(
        sample_id="customer.tool",
        agent="customer",
        split="train",
        messages=[
            {"role": "system", "content": "Bạn là trợ lý Cinezo."},
            {"role": "user", "content": "Tìm rạp Quận 1."},
            {
                "role": "assistant",
                "tool_calls": [{"name": "search_cinemas", "arguments": {"search": "Quận 1"}}],
            },
        ],
        tools=[{"name": "search_cinemas", "parameters": {"type": "object"}}],
        unproven_dependency=False,
    )
    row = encode_sample(sample, tokenizer, 2304)
    supervised = [token for token in row["labels"] if token != IGNORE_INDEX]
    start = row["labels"].index(supervised[0])
    assert "<think>\n\n</think>" in tokenizer.decode(row["input_ids"][:start])
    assert tokenizer.decode(supervised) == (
        "<tool_call>\n<function=search_cinemas>\n<parameter=search>\nQuận 1\n"
        "</parameter>\n</function>\n</tool_call><|im_end|>"
    )
    with pytest.raises(ValueError, match="tokens exceed"):
        encode_sample(sample, tokenizer, 20)
