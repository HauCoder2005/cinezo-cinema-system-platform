"""Load release dataset, kiểm tính toàn vẹn và định dạng theo chat template Qwen.

Module này chỉ ĐỌC release; không sửa, không chia lại.
"""

import hashlib
import json
from collections.abc import Mapping, Sequence
from enum import StrEnum
from pathlib import Path
from typing import Any

from pydantic import BaseModel, ConfigDict, ValidationError

from cinezo_ai import SUPPORTED_SCHEMA_VERSION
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


class ReleaseToolCall(ToolCallRequest):
    id: str | None = None
    depends_on: tuple[str, ...] = ()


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
    expected_calls: tuple[ReleaseToolCall, ...]
    alternative_calls: tuple[tuple[ReleaseToolCall, ...], ...] = ()
    authorization_context: Mapping[str, Any] | None = None
    runtime_context: Mapping[str, Any] | None = None


def ensure_not_benchmark(path: Path, purpose: Purpose) -> None:
    if purpose == Purpose.TRAINING and {"benchmark", "benchmark.jsonl"}.intersection(
        (*path.parts, *path.resolve().parts)
    ):
        raise BenchmarkLeakageError("benchmark data cannot be loaded for training")


def _release_file(root: Path, relative_path: str) -> Path:
    relative = Path(relative_path)
    path = (root / relative).resolve()
    if relative.is_absolute() or ".." in relative.parts or not path.is_relative_to(root.resolve()):
        raise DatasetIntegrityError(f"invalid release path: {relative_path}")
    return path


def read_manifest(release_dir: Path) -> Manifest:
    return Manifest.model_validate_json((release_dir / "manifest.json").read_text(encoding="utf-8"))


def verify_release(release_dir: Path, manifest: Manifest, supported_schema_version: str) -> None:
    if manifest.schema_version != supported_schema_version:
        raise DatasetIntegrityError(f"unsupported release schema: {manifest.schema_version}")
    seen = set()
    for file in manifest.files:
        if file.path in seen:
            raise DatasetIntegrityError(f"duplicate manifest entry: {file.path}")
        seen.add(file.path)
        path = _release_file(release_dir, file.path)
        try:
            with path.open("rb") as stream:
                digest = hashlib.file_digest(stream, "sha256").hexdigest()
        except OSError as exc:
            raise DatasetIntegrityError(f"cannot read release file: {file.path}") from exc
        if digest != file.sha256:
            raise DatasetIntegrityError(f"sha256 mismatch: {file.path}")


def load_split(
    release_dir: Path,
    relative_path: str,
    purpose: Purpose,
    schema: Mapping[str, Any],
) -> list[EvalSample]:
    ensure_not_benchmark(release_dir / relative_path, purpose)
    path = _release_file(release_dir, relative_path)
    manifest = read_manifest(release_dir)
    version = schema.get("x-schema-version")
    if version not in ("1.2.0", "1.3.0", "1.4.0", "1.5.0", SUPPORTED_SCHEMA_VERSION):
        raise DatasetIntegrityError(f"unsupported sample schema: {version}")
    match = next((entry for entry in manifest.files if entry.path == relative_path), None)
    if match is None:
        raise DatasetIntegrityError(f"file not in manifest: {relative_path}")
    verify_release(release_dir, manifest, str(version))
    required = set(schema.get("required", ()))
    properties = schema.get("properties", {})
    result = []
    for line in path.read_text(encoding="utf-8").splitlines():
        try:
            record = json.loads(line)
            if (
                not isinstance(record, dict)
                or required - record.keys()
                or (schema.get("additionalProperties") is False and record.keys() - properties.keys())
            ):
                raise DatasetIntegrityError("sample fields do not match the release contract")
            if record.get("schema_version") != manifest.schema_version:
                raise DatasetIntegrityError("sample schema version differs from manifest")
            sample = EvalSample.model_validate(record)
        except (json.JSONDecodeError, ValidationError) as exc:
            raise DatasetIntegrityError("invalid sample") from exc
        if purpose == Purpose.TRAINING and sample.split == "benchmark":
            raise BenchmarkLeakageError("benchmark sample cannot be loaded for training")
        result.append(sample)
    if len(result) != match.record_count:
        raise DatasetIntegrityError(f"wrong record count: {relative_path}")
    return result


def to_qwen_messages(sample: EvalSample, system_prompt: str) -> list[ChatMessage]:
    """Use the release prompt when present and keep the legacy fallback."""
    messages = [ChatMessage.model_validate(message) for message in sample.messages]
    if not messages or messages[0].role != "system":
        messages.insert(0, ChatMessage(role="system", content=system_prompt))
    return messages


def to_tool_definitions(sample: EvalSample) -> Sequence[Mapping[str, Any]]:
    """Chuyển ``sample.tools`` sang định dạng ``{"type": "function", "function": {...}}``."""
    raise NotImplementedError
