"""Kiểm tra đường dẫn benchmark, schema version và tính toàn vẹn."""

import hashlib
import json
from pathlib import Path
from typing import Any

import pytest

from cinezo_ai import SUPPORTED_SCHEMA_VERSION
from cinezo_ai.data import (
    BenchmarkLeakageError,
    DatasetIntegrityError,
    Purpose,
    load_split,
    read_manifest,
    verify_release,
)

BENCHMARK = "benchmark/customer.jsonl"


@pytest.fixture
def example_release(tmp_path: Path) -> tuple[Path, dict[str, Any]]:
    root = tmp_path / "release"
    path = root / BENCHMARK
    path.parent.mkdir(parents=True)
    sample = {
        "schema_version": SUPPORTED_SCHEMA_VERSION,
        "sample_id": "customer.find_movie.001",
        "scenario_id": "customer.find_movie",
        "agent": "customer",
        "category": "single_tool",
        "data_origin": "cinezo_scenario",
        "split": "benchmark",
        "language": "vi",
        "messages": [{"role": "user", "content": "Tìm phim"}],
        "tools": [],
        "expected_calls": [{"name": "search_movies", "arguments": {}, "id": "c1", "depends_on": []}],
    }
    path.write_text(json.dumps(sample) + "\n", encoding="utf-8")
    manifest = {
        "dataset_version": "fixture",
        "schema_version": SUPPORTED_SCHEMA_VERSION,
        "tools_version": "0.1.0",
        "files": [
            {"path": BENCHMARK, "sha256": hashlib.sha256(path.read_bytes()).hexdigest(), "record_count": 1}
        ],
    }
    (root / "manifest.json").write_text(json.dumps(manifest), encoding="utf-8")
    schema_path = (
        Path(__file__).resolve().parents[2] / "cinezo-cinema-platform-data/contracts/sample.schema.json"
    )
    return root, json.loads(schema_path.read_text(encoding="utf-8"))


def test_training_load_rejects_benchmark_path(example_release: tuple[Path, dict[str, Any]]) -> None:
    root, schema = example_release
    (root / "shortcut.jsonl").symlink_to(root / BENCHMARK)
    for path in (BENCHMARK, "customer/../benchmark/customer.jsonl", "shortcut.jsonl"):
        with pytest.raises(BenchmarkLeakageError):
            load_split(root, path, Purpose.TRAINING, schema)


def test_evaluation_load_accepts_benchmark_path(example_release: tuple[Path, dict[str, Any]]) -> None:
    root, schema = example_release
    samples = load_split(root, BENCHMARK, Purpose.EVALUATION, schema)
    assert len(samples) == 1 and samples[0].split == "benchmark"
    assert samples[0].expected_calls[0].id == "c1"


def test_tampered_release_is_rejected(example_release: tuple[Path, dict[str, Any]]) -> None:
    root, _ = example_release
    with (root / BENCHMARK).open("ab") as stream:
        stream.write(b" ")
    with pytest.raises(DatasetIntegrityError, match="sha256"):
        verify_release(root, read_manifest(root), SUPPORTED_SCHEMA_VERSION)


def test_unsupported_schema_version_is_rejected(example_release: tuple[Path, dict[str, Any]]) -> None:
    root, _ = example_release
    with pytest.raises(DatasetIntegrityError, match="unsupported"):
        verify_release(root, read_manifest(root), "0.0.0")
