"""Protocol ``LLMClient``: đổi Ollama sang transformers/vLLM không sửa evaluator."""

from collections.abc import Mapping, Sequence
from typing import Any, Literal, Protocol

from pydantic import BaseModel, ConfigDict, Field


class _Frozen(BaseModel):
    model_config = ConfigDict(frozen=True, extra="forbid")


class ToolCallRequest(_Frozen):
    name: str
    arguments: dict[str, Any] = Field(default_factory=dict)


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
