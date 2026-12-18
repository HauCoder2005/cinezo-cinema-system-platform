"""Tính feature (hàm thuần) và phát hiện outlier (Strategy)."""

import json
from collections.abc import Iterable, Mapping, Sequence
from dataclasses import dataclass
from pathlib import Path
from statistics import median
from typing import Any, Literal, Protocol

from pydantic import BaseModel, ConfigDict

from cinezo_data.models import Sample


class SampleFeatures(BaseModel):
    model_config = ConfigDict(frozen=True, extra="forbid")

    sample_id: str
    scenario_id: str
    n_messages: int
    n_tools: int
    n_expected_calls: int
    query_chars: int
    approx_tokens: int
    query_words: int = 0
    n_distractor_tools: int = 0
    has_parallel_calls: bool = False
    arguments_per_call: tuple[int, ...] = ()
    optional_use_ratio: float = 0.0
    description_chars: int = 0
    parameter_types: tuple[str, ...] = ()
    qwen_tokens: int | None = None
    query_tokens: int | None = None


def compute_features(sample: Sample) -> SampleFeatures:
    """Tính feature mô tả của một mẫu. Không I/O, không trạng thái."""
    query = sample.messages[-1].content
    tools = sample.xlam_tools or sample.tools
    tool_by_name = {tool.name: tool for tool in tools}
    optional_used = total_used = 0
    param_types: list[str] = []
    for tool in tools:
        param_types.extend(
            str(p.get("type", "unknown")) for p in tool.parameters.get("properties", {}).values()
        )
    for call in sample.expected_calls:
        called_tool = tool_by_name.get(call.name)
        if called_tool:
            required = set(called_tool.parameters.get("required", []))
            optional_used += len(set(call.arguments) - required)
            total_used += len(call.arguments)
    return SampleFeatures(
        sample_id=sample.sample_id,
        scenario_id=sample.scenario_id,
        n_messages=len(sample.messages),
        n_tools=len(tools),
        n_expected_calls=len(sample.expected_calls),
        query_chars=len(query),
        approx_tokens=max(
            1,
            len(
                json.dumps(
                    {
                        "query": query,
                        "tools": [tool.model_dump() for tool in tools],
                        "calls": [call.model_dump() for call in sample.expected_calls],
                    },
                    ensure_ascii=False,
                )
            )
            // 4,
        ),
        query_words=len(query.split()),
        n_distractor_tools=sample.n_distractor_tools,
        has_parallel_calls=sample.has_parallel_calls,
        arguments_per_call=tuple(len(call.arguments) for call in sample.expected_calls),
        optional_use_ratio=optional_used / total_used if total_used else 0,
        description_chars=sum(len(tool.description) for tool in tools),
        parameter_types=tuple(param_types),
    )


def compute_all(samples: Iterable[Sample]) -> list[SampleFeatures]:
    """Áp dụng ``compute_features`` cho toàn bộ mẫu."""
    return [compute_features(sample) for sample in samples]


def count_qwen_tokens(sample: Sample, tokenizer: Any) -> tuple[int, int]:
    """Count query and rendered conversation/tool tokens using the tokenizer's template."""
    query = sample.messages[-1].content
    query_tokens = len(tokenizer.encode(query, add_special_tokens=False))
    tool_defs = [
        {"name": tool.name, "description": tool.description, "parameters": tool.parameters}
        for tool in sample.xlam_tools or sample.tools
    ]
    messages: list[dict[str, Any]] = [
        message.model_dump(mode="json", exclude_none=True) for message in sample.messages
    ]
    if sample.expected_calls:
        messages.append(
            {
                "role": "assistant",
                "tool_calls": [
                    {"name": call.name, "arguments": call.arguments} for call in sample.expected_calls
                ],
            }
        )
    rendered = tokenizer.apply_chat_template(
        messages, tools=tool_defs, tokenize=True, add_generation_prompt=False
    )
    token_ids = rendered["input_ids"] if isinstance(rendered, Mapping) else rendered
    return query_tokens, len(token_ids)


class TokenizerUnavailableError(RuntimeError):
    """Cache HF thiếu tokenizer đầy đủ và fallback không được bật."""


@dataclass(frozen=True)
class LoadedTokenizer:
    tokenizer: Any
    # "full": AutoTokenizer từ snapshot đầy đủ. "qwen2_bpe_fallback": dựng lại từ vocab/merges,
    # chỉ dùng tham khảo, không phải chuẩn phát hành.
    source: Literal["full", "qwen2_bpe_fallback"]
    repo_id: str


def load_qwen_tokenizer(repo_id: str, *, allow_fallback: bool = False) -> LoadedTokenizer:
    """Nạp tokenizer Qwen chỉ từ cache local (không gọi mạng).

    Mặc định yêu cầu snapshot đầy đủ (``tokenizer.json``/``tokenizer_config.json``) qua ``AutoTokenizer``.
    Khi thiếu: ném ``TokenizerUnavailableError`` nêu rõ file thiếu, trừ khi ``allow_fallback=True``.
    """
    from huggingface_hub import hf_hub_download
    from transformers import AutoTokenizer, Qwen2TokenizerFast  # type: ignore[attr-defined]

    try:
        return LoadedTokenizer(AutoTokenizer.from_pretrained(repo_id, local_files_only=True), "full", repo_id)
    except OSError as exc:
        if not allow_fallback:
            raise TokenizerUnavailableError(
                f"Tokenizer đầy đủ của {repo_id} không có trong cache HF "
                "(thiếu tokenizer.json/tokenizer_config.json). Cần tải snapshot tokenizer, "
                "hoặc đặt CINEZO_DATA_ALLOW_TOKENIZER_FALLBACK=true để dùng Qwen2 BPE (không chuẩn)."
            ) from exc
    vocab = hf_hub_download(repo_id, "vocab.json", local_files_only=True)
    merges = hf_hub_download(repo_id, "merges.txt", local_files_only=True)
    template = hf_hub_download(repo_id, "chat_template.jinja", local_files_only=True)
    tokenizer = Qwen2TokenizerFast(
        vocab=vocab,
        merges=merges,
        chat_template=Path(template).read_text(encoding="utf-8"),
    )
    tokenizer.add_special_tokens(
        {
            "additional_special_tokens": [
                "<|im_start|>",
                "<|im_end|>",
                "<|image_pad|>",
                "<|video_pad|>",
                "<|vision_start|>",
                "<|vision_end|>",
            ]
        }
    )
    return LoadedTokenizer(tokenizer, "qwen2_bpe_fallback", repo_id)


def load_local_qwen_tokenizer(repo_id: str, *, allow_fallback: bool = False) -> Any:
    """Giữ tương thích: trả tokenizer của ``load_qwen_tokenizer``."""
    return load_qwen_tokenizer(repo_id, allow_fallback=allow_fallback).tokenizer


class OutlierDetector(Protocol):
    @property
    def name(self) -> str: ...

    def detect(self, values: Sequence[float]) -> list[bool]:
        """Trả mặt nạ cùng độ dài ``values``; ``True`` là outlier."""
        ...


class IQRDetector:
    """Outlier nếu nằm ngoài ``[Q1 - k·IQR, Q3 + k·IQR]``."""

    name = "iqr"

    def __init__(self, k: float) -> None:
        self.k = k

    def detect(self, values: Sequence[float]) -> list[bool]:
        if not values:
            return []
        ordered = sorted(values)
        q1 = ordered[int((len(ordered) - 1) * 0.25)]
        q3 = ordered[int((len(ordered) - 1) * 0.75)]
        spread = q3 - q1
        return [value < q1 - self.k * spread or value > q3 + self.k * spread for value in values]


class MADDetector:
    """Outlier nếu modified z-score ``0.6745·|x - median| / MAD`` vượt ``threshold``."""

    name = "mad"

    def __init__(self, threshold: float) -> None:
        self.threshold = threshold

    def detect(self, values: Sequence[float]) -> list[bool]:
        if not values:
            return []
        center = median(values)
        mad = median(abs(value - center) for value in values)
        return [
            0.6745 * abs(value - center) / mad > self.threshold if mad else value != center
            for value in values
        ]


class TokenBudgetDetector:
    """Outlier nếu số token vượt ``max_tokens`` (ràng buộc cứng của context window)."""

    name = "token_budget"

    def __init__(self, max_tokens: int) -> None:
        self.max_tokens = max_tokens

    def detect(self, values: Sequence[float]) -> list[bool]:
        return [value > self.max_tokens for value in values]
