"""Đóng gói release: JSONL theo agent/split + ``manifest.json``.

Bố cục (Draw.io trang 15)::

    datasets/releases/<version>/
        customer/{train,validation,test}.jsonl
        business/{train,validation,test}.jsonl
        generic/{train,validation,test}.jsonl
        benchmark/{customer,business,security}-benchmark.jsonl
        manifest.json
"""

from collections.abc import Iterable
from datetime import datetime
from pathlib import Path

from pydantic import BaseModel, ConfigDict

from cinezo_data.models import Sample
from cinezo_data.split import BenchmarkHoldout, SplitResult


class SourceInfo(BaseModel):
    model_config = ConfigDict(frozen=True, extra="forbid")

    name: str
    revision: str | None
    record_count: int


class FileEntry(BaseModel):
    model_config = ConfigDict(frozen=True, extra="forbid")

    path: str
    sha256: str
    record_count: int


class ReleaseManifest(BaseModel):
    model_config = ConfigDict(frozen=True, extra="forbid")

    dataset_version: str
    schema_version: str
    tools_version: str
    created_at: datetime
    seed: int
    sources: tuple[SourceInfo, ...]
    record_count: dict[str, int]
    files: tuple[FileEntry, ...]


def sha256_file(path: Path) -> str:
    """SHA-256 hex của file, đọc theo khối."""
    raise NotImplementedError


def write_jsonl(samples: Iterable[Sample], path: Path) -> int:
    """Ghi mỗi mẫu một dòng JSON theo ``sample.schema.json``; trả số dòng đã ghi."""
    raise NotImplementedError


def build_release(
    holdout: BenchmarkHoldout,
    splits: SplitResult,
    version: str,
    sources: Iterable[SourceInfo],
    tools_version: str,
    releases_dir: Path,
) -> ReleaseManifest:
    """Ghi toàn bộ file và manifest vào ``releases_dir/<version>``.

    Từ chối nếu thư mục version đã tồn tại (release bất biến) hoặc có mẫu chưa gán split.
    """
    raise NotImplementedError
