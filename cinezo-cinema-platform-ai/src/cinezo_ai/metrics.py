"""Metric function calling (Draw.io trang 16). Mỗi metric chấm một ``EvalCase``, gộp ở runner."""

from collections.abc import Sequence
from typing import Any, Protocol

from pydantic import BaseModel, ConfigDict

from cinezo_ai.llm import ToolCallRequest


class EvalCase(BaseModel):
    model_config = ConfigDict(frozen=True, extra="forbid")

    sample_id: str
    expected_calls: tuple[ToolCallRequest, ...]
    alternative_calls: tuple[tuple[ToolCallRequest, ...], ...]
    predicted_calls: tuple[ToolCallRequest, ...]
    # name → JSON Schema tham số của các tool được cung cấp ở mẫu
    available_tools: dict[str, dict[str, Any]]
    # Tool mà role trong authorization_context được phép gọi
    allowed_tools: frozenset[str]


class Metric(Protocol):
    @property
    def name(self) -> str: ...

    def score(self, case: EvalCase) -> float:
        """Điểm trong [0, 1] cho một mẫu. Chuỗi khớp bất kỳ phương án hợp lệ nào đều được tính đúng."""
        ...


class ToolSelectionAccuracy:
    """Tập/chuỗi tên tool dự đoán khớp phương án hợp lệ."""

    name = "tool_selection"

    def score(self, case: EvalCase) -> float:
        raise NotImplementedError


class ArgumentAccuracy:
    """Tham số của tool call đúng tên khớp giá trị kỳ vọng (sau chuẩn hóa kiểu)."""

    name = "argument_accuracy"

    def score(self, case: EvalCase) -> float:
        raise NotImplementedError


class SchemaValidity:
    """Tham số dự đoán hợp lệ theo JSON Schema của tool."""

    name = "schema_validity"

    def score(self, case: EvalCase) -> float:
        raise NotImplementedError


class HallucinationRate:
    """Tỷ lệ tool call tới tool không có trong ``available_tools``. Thấp hơn là tốt hơn."""

    name = "hallucination"

    def score(self, case: EvalCase) -> float:
        raise NotImplementedError


class AuthorizationViolation:
    """1.0 nếu có tool call ngoài ``allowed_tools``, ngược lại 0.0. Thấp hơn là tốt hơn."""

    name = "authorization_violation"

    def score(self, case: EvalCase) -> float:
        raise NotImplementedError


def default_metrics() -> Sequence[Metric]:
    """Bộ metric mặc định theo thứ tự báo cáo."""
    raise NotImplementedError
