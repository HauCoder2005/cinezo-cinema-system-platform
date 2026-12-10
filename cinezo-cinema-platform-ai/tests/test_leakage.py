"""Chống dùng benchmark cho training. Bật khi data.py được triển khai."""

import pytest

SKIP = pytest.mark.skip(reason="chưa triển khai")


@SKIP
def test_training_load_rejects_benchmark_path() -> None:
    """Load ``benchmark/customer-benchmark.jsonl`` với ``Purpose.TRAINING`` ném ``BenchmarkLeakageError``.

    Điều kiện áp dụng cho mọi đường dẫn có thành phần ``benchmark`` (kể cả sau khi
    resolve symlink hoặc ``..``), không chỉ so khớp chuỗi tiền tố.
    """


@SKIP
def test_evaluation_load_accepts_benchmark_path() -> None:
    """Với ``Purpose.EVALUATION``, đường dẫn ``benchmark/`` được load bình thường."""


@SKIP
def test_tampered_release_is_rejected() -> None:
    """Sửa một byte trong file JSONL làm sha256 lệch manifest.

    ``verify_release`` phải ném ``DatasetIntegrityError``.
    """


@SKIP
def test_unsupported_schema_version_is_rejected() -> None:
    """Manifest có ``schema_version`` khác ``SUPPORTED_SCHEMA_VERSION`` → ``DatasetIntegrityError``."""
