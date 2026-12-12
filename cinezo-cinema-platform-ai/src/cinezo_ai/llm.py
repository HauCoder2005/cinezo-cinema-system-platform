"""Protocol ``LLMClient``: đổi Ollama sang transformers/vLLM không sửa evaluator."""

import re
from collections.abc import Mapping, Sequence
from typing import Any, Literal, Protocol

from pydantic import BaseModel, ConfigDict, Field


class _Frozen(BaseModel):
    model_config = ConfigDict(frozen=True, extra="forbid")


class ToolCallRequest(_Frozen):
    name: str
    arguments: dict[str, Any] = Field(default_factory=dict)


_QWEN_TOOL_CALL = re.compile(
    r"<tool_call>\s*<function=([\w.-]+)>\s*(.*?)\s*</function>\s*</tool_call>", re.DOTALL
)
_QWEN_PARAMETER = re.compile(r"<parameter=([\w.-]+)>[ \t]*\r?\n(.*?)\r?\n[ \t]*</parameter>", re.DOTALL)


def parse_qwen_tool_calls(content: str) -> list[ToolCallRequest]:
    """Decode Qwen's tool call delimiters, leaving parameter types to the tool schema."""
    if "<tool_call" not in content and "<function=" not in content:
        return []
    start = content.find("<tool_call>")
    if start < 0 or "<function=" in content[:start]:
        raise ValueError("invalid Qwen tool call")
    calls = []
    remaining = content[start:].strip()
    while remaining:
        match = _QWEN_TOOL_CALL.match(remaining)
        if match is None:
            raise ValueError("invalid Qwen tool call")
        parameters = match[2].strip()
        arguments: dict[str, Any] = {}
        while parameters:
            parameter = _QWEN_PARAMETER.match(parameters)
            if parameter is None or parameter[1] in arguments:
                raise ValueError(f"invalid parameter in Qwen tool call {match[1]}")
            arguments[parameter[1]] = parameter[2]
            parameters = parameters[parameter.end() :].strip()
        calls.append(ToolCallRequest(name=match[1], arguments=arguments))
        remaining = remaining[match.end() :].strip()
    return calls


class ChatMessage(_Frozen):
    role: Literal["system", "user", "assistant", "tool"]
    content: str
    tool_calls: tuple[ToolCallRequest, ...] | None = None
    name: str | None = None


class LLMResponse(_Frozen):
    content: str
    tool_calls: tuple[ToolCallRequest, ...]
    # Output thô để phân tích lỗi khi model sinh tool call sai định dạng.
    raw: str
    latency_ms: float
    prompt_tokens: int | None = None
    completion_tokens: int | None = None


class LLMClient(Protocol):
    @property
    def model_name(self) -> str: ...

    def chat(self, messages: Sequence[ChatMessage], tools: Sequence[Mapping[str, Any]]) -> LLMResponse:
        """Gửi hội thoại + định nghĩa tool (định dạng function của OpenAI/Qwen), nhận phản hồi."""
        ...


class OllamaClient:
    """Gọi Ollama ``/api/chat`` với ``tools``."""

    def __init__(
        self, base_url: str, model: str, temperature: float, max_tokens: int, timeout: float
    ) -> None:
        self._base_url = base_url
        self._model = model
        self._temperature = temperature
        self._max_tokens = max_tokens
        self._timeout = timeout

    @property
    def model_name(self) -> str:
        return self._model

    def chat(self, messages: Sequence[ChatMessage], tools: Sequence[Mapping[str, Any]]) -> LLMResponse:
        raise NotImplementedError
