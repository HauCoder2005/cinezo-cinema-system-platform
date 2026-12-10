"""Load release dataset, kiểm tính toàn vẹn và định dạng theo chat template Qwen.

Module này chỉ ĐỌC release; không sửa, không chia lại.
"""

from collections.abc import Mapping, Sequence
from enum import StrEnum
from pathlib import Path
from typing import Any

from pydantic import BaseModel, ConfigDict

from cinezo_ai.llm import ChatMessage, ToolCallRequest


class Purpose(StrEnum):
    TRAINING = "training"
    EVALUATION = "evaluation"


class DatasetIntegrityError(Exception):
    """sha256 hoặc schema_version của release không khớp manifest/contract."""


class BenchmarkLeakageError(ValueError):
    """Có yêu cầu dùng dữ liệu benchmark cho training."""


class ManifestFile(BaseModel):
    model_config = ConfigDict(frozen=True, extra="ignore")

    path: str
    sha256: str
    record_count: int


class Manifest(BaseModel):
    """Phần manifest mà module ai cần; bỏ qua trường không dùng."""

    model_config = ConfigDict(frozen=True, extra="ignore")

    dataset_version: str
    schema_version: str
    tools_version: str
    files: tuple[ManifestFile, ...]


class EvalSample(BaseModel):
    """Bản đọc của một dòng JSONL sau khi đã validate bằng ``sample.schema.json``."""

    model_config = ConfigDict(frozen=True, extra="ignore")

    sample_id: str
    scenario_id: str
    agent: str
    category: str
    split: str
    messages: tuple[Mapping[str, Any], ...]
    tools: tuple[Mapping[str, Any], ...]
    # Schema 1.1.0: mẫu xLAM đặt tool ở đây thay vì ``tools`` (ADR 0004 của module data).
    xlam_tools: tuple[Mapping[str, Any], ...] = ()
    expected_calls: tuple[ToolCallRequest, ...]
    alternative_calls: tuple[tuple[ToolCallRequest, ...], ...] = ()
    authorization_context: Mapping[str, Any] | None = None


def ensure_not_benchmark(path: Path, purpose: Purpose) -> None:
    """Ném ``BenchmarkLeakageError`` nếu ``purpose`` là TRAINING và ``path`` nằm trong ``benchmark/``."""
    raise NotImplementedError


def read_manifest(release_dir: Path) -> Manifest:
    """Đọc ``manifest.json`` của release."""
    raise NotImplementedError


def verify_release(release_dir: Path, manifest: Manifest, supported_schema_version: str) -> None:
    """Kiểm sha256 từng file và ``schema_version``; ném ``DatasetIntegrityError`` nếu lệch."""
    raise NotImplementedError


def load_split(
    release_dir: Path,
    relative_path: str,
    purpose: Purpose,
    schema: Mapping[str, Any],
) -> list[EvalSample]:
    """Load một file JSONL của release sau khi qua ``ensure_not_benchmark`` và validate schema."""
    raise NotImplementedError


def to_qwen_messages(sample: EvalSample, system_prompt: str) -> list[ChatMessage]:
    """Ghép system prompt theo agent và hội thoại của mẫu theo chat template Qwen."""
    raise NotImplementedError


def to_tool_definitions(sample: EvalSample) -> Sequence[Mapping[str, Any]]:
    """Chuyển ``sample.tools`` sang định dạng ``{"type": "function", "function": {...}}``."""
    raise NotImplementedError
