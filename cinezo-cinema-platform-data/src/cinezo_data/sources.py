"""Nguồn dữ liệu thô (Protocol + Repository) và cache (Proxy).

Code gọi chỉ phụ thuộc ``DatasetSource``; đổi Hugging Face sang file local hay bọc cache
không phải sửa adapter hay pipeline.
"""

import os
from collections.abc import Iterator, Mapping
from pathlib import Path
from typing import Any, Protocol
from uuid import uuid4

import pyarrow as pa  # type: ignore[import-untyped]
import pyarrow.parquet as pq  # type: ignore[import-untyped]

from datasets import load_dataset  # type: ignore[attr-defined]

RawRecord = Mapping[str, Any]


class DatasetSource(Protocol):
    """Kho bản ghi thô của một dataset."""

    @property
    def name(self) -> str:
        """Tên ổn định của nguồn, dùng trong manifest và đường dẫn cache."""
        ...

    @property
    def revision(self) -> str | None:
        """Phiên bản/commit của nguồn; ``None`` nếu nguồn không có version."""
        ...

    def records(self) -> Iterator[RawRecord]:
        """Duyệt lần lượt từng bản ghi thô, không biến đổi nội dung."""
        ...


class HuggingFaceSource:
    """Đọc dataset từ Hugging Face Hub (ví dụ ``Salesforce/xlam-function-calling-60k``)."""

    def __init__(self, repo_id: str, revision: str | None, split: str = "train") -> None:
        self._repo_id = repo_id
        self._revision = revision
        self._split = split

    @property
    def name(self) -> str:
        return self._repo_id

    @property
    def revision(self) -> str | None:
        return self._revision

    def records(self) -> Iterator[RawRecord]:
        """Tải và duyệt bản ghi từ Hub. Yêu cầu ``revision`` đã được ghim."""
        if self._revision is None:
            raise ValueError("xLAM revision must be pinned before downloading")
        token = os.environ.get("HF_TOKEN") or None
        options: dict[str, Any] = {"token": token} if token else {}
        dataset = load_dataset(
            self._repo_id,
            revision=self._revision,
            split=self._split,
            streaming=True,
            **options,
        )
        for record in dataset:
            yield dict(record)


class LocalSource:
    """Đọc bản ghi từ file Parquet hoặc thư mục chứa Parquet."""

    def __init__(self, path: Path, name: str) -> None:
        self._path = path
        self._name = name

    @property
    def name(self) -> str:
        return self._name

    @property
    def revision(self) -> str | None:
        return None

    def records(self) -> Iterator[RawRecord]:
        """Duyệt bản ghi trong ``path`` (file hoặc thư mục)."""
        paths = sorted(self._path.rglob("*.parquet")) if self._path.is_dir() else [self._path]
        if not paths or any(not path.is_file() for path in paths):
            raise FileNotFoundError(self._path)
        for path in paths:
            parquet = pq.ParquetFile(path)
            for batch in parquet.iter_batches(batch_size=1024):
                yield from batch.to_pylist()


class CachedSource:
    """Proxy: lần đầu ghi bản ghi của ``inner`` vào ``cache_dir``, các lần sau đọc từ cache.

    Khóa cache gồm ``inner.name`` và ``inner.revision`` để không đọc nhầm phiên bản cũ.
    """

    def __init__(self, inner: DatasetSource, cache_dir: Path) -> None:
        self._inner = inner
        self._cache_dir = cache_dir

    @property
    def name(self) -> str:
        return self._inner.name

    @property
    def revision(self) -> str | None:
        return self._inner.revision

    def cache_path(self) -> Path:
        """Đường dẫn file cache tương ứng với ``name`` và ``revision`` của nguồn gốc."""
        if self.name == "Salesforce/xlam-function-calling-60k":
            return self._cache_dir / "xlam" / "xlam.parquet"
        safe_name = self.name.replace("/", "__")
        return self._cache_dir / safe_name / "data.parquet"

    def records(self) -> Iterator[RawRecord]:
        """Trả bản ghi từ cache nếu có; nếu không, đọc từ ``inner`` và ghi cache."""
        path = self.cache_path()
        if path.is_file():
            metadata = pq.read_metadata(path).metadata or {}
            if (
                metadata.get(b"cinezo_source_name") == self.name.encode()
                and metadata.get(b"cinezo_source_revision") == (self.revision or "").encode()
            ):
                yield from LocalSource(path, self.name).records()
                return

        path.parent.mkdir(parents=True, exist_ok=True)
        temporary = path.with_name(f".{path.name}.{uuid4().hex}.tmp")
        writer: pq.ParquetWriter | None = None
        schema: pa.Schema | None = None
        batch: list[dict[str, Any]] = []
        try:
            for record in self._inner.records():
                row = dict(record)
                batch.append(row)
                if len(batch) >= 1024:
                    table = pa.Table.from_pylist(batch, schema=schema)
                    if schema is None:
                        schema = table.schema.with_metadata(
                            {
                                b"cinezo_source_name": self.name.encode(),
                                b"cinezo_source_revision": (self.revision or "").encode(),
                            }
                        )
                        writer = pq.ParquetWriter(temporary, schema)
                    assert writer is not None
                    writer.write_table(table)
                    batch.clear()
            if batch or writer is None:
                table = pa.Table.from_pylist(batch, schema=schema)
                if schema is None:
                    schema = table.schema.with_metadata(
                        {
                            b"cinezo_source_name": self.name.encode(),
                            b"cinezo_source_revision": (self.revision or "").encode(),
                        }
                    )
                    writer = pq.ParquetWriter(temporary, schema)
                assert writer is not None
                writer.write_table(table)
            assert writer is not None
            writer.close()
            writer = None
            temporary.replace(path)
        finally:
            if writer is not None:
                writer.close()
            temporary.unlink(missing_ok=True)
        yield from LocalSource(path, self.name).records()
