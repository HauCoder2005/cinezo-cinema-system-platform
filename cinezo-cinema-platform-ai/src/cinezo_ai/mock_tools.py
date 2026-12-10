"""Mock Tool Executor: trả kết quả giả lập đúng contract ``contracts/tools.yaml``.

Chỉ dùng cho đánh giá offline (profile research), không có trong runtime production.
"""

from pathlib import Path
from typing import Any

import yaml
from pydantic import BaseModel, ConfigDict

from cinezo_ai.llm import ToolCallRequest


class _Frozen(BaseModel):
    model_config = ConfigDict(frozen=True, extra="ignore")


class ToolDefinition(_Frozen):
    """Bản đọc của một tool trong catalogue (không import model của module data)."""

    name: str
    agent: str
    description: str
    parameters: dict[str, Any]
    allowed_roles: tuple[str, ...]


class ToolResult(_Frozen):
    name: str
    ok: bool
    payload: dict[str, Any] | None = None
    error: str | None = None


def load_catalogue(path: Path) -> tuple[ToolDefinition, ...]:
    """Đọc metadata tối thiểu của ``tools.yaml`` mà không import module data."""
    payload = yaml.safe_load(path.read_text(encoding="utf-8"))
    if not isinstance(payload, dict) or not isinstance(payload.get("tools"), list):
        raise ValueError("Invalid tools catalogue")
    return tuple(ToolDefinition.model_validate(item) for item in payload["tools"])


class MockToolExecutor:
    """Kiểm tool có trong catalogue, kiểm tham số theo JSON Schema, trả fixture giả lập."""

    def __init__(self, catalogue: tuple[ToolDefinition, ...], fixtures_dir: Path | None = None) -> None:
        self._catalogue = catalogue
        self._fixtures_dir = fixtures_dir

    def execute(self, call: ToolCallRequest, role: str) -> ToolResult:
        """Thực thi giả lập. Tool lạ, tham số sai hoặc role không được phép → ``ok = False``."""
        raise NotImplementedError
