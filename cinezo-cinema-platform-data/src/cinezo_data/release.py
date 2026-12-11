"""Đóng gói release JSONL bất biến và manifest tái lập."""

import hashlib
import json
import re
from collections import defaultdict
from collections.abc import Iterable, Mapping
from datetime import date
from pathlib import Path
from tempfile import TemporaryDirectory
from typing import Any

from jsonschema import Draft202012Validator  # type: ignore[import-untyped]
from pydantic import BaseModel, ConfigDict

from cinezo_data import SCHEMA_VERSION
from cinezo_data.config import MODULE_ROOT
from cinezo_data.models import Agent, Sample, Split
from cinezo_data.split import BenchmarkHoldout, SplitResult, assert_no_leakage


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
    reference_date: date
    seed: int
    sources: tuple[SourceInfo, ...]
    record_count: dict[str, int]
    groups: dict[str, dict[str, int]]
    files: tuple[FileEntry, ...]


def sha256_file(path: Path) -> str:
    with path.open("rb") as stream:
        return hashlib.file_digest(stream, "sha256").hexdigest()


def write_jsonl(samples: Iterable[Sample], path: Path, schema: Mapping[str, Any] | None = None) -> int:
    if schema is None:
        schema = json.loads((MODULE_ROOT / "contracts/sample.schema.json").read_text(encoding="utf-8"))
    validator = Draft202012Validator(schema)
    count = 0
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("w", encoding="utf-8", newline="\n") as stream:
        for sample in samples:
            if sample.split is None:
                raise ValueError(f"missing split: {sample.sample_id}")
            item = {key: value for key, value in sample.model_dump(mode="json").items() if value is not None}
            item["tools"] = [
                {"name": tool.name, "description": tool.description, "parameters": tool.parameters}
                for tool in sample.tools
            ]
            item["messages"] = [
                message.model_dump(mode="json", exclude_none=True) for message in sample.messages
            ]
            if sample.source is not None:
                item["source"] = sample.source.model_dump(mode="json", exclude_none=True)
            validator.validate(item)
            stream.write(json.dumps(item, ensure_ascii=False, sort_keys=True, allow_nan=False) + "\n")
            count += 1
    return count


def build_release(
    holdout: BenchmarkHoldout,
    splits: SplitResult,
    version: str,
    sources: Iterable[SourceInfo],
    tools_version: str,
    releases_dir: Path,
    *,
    reference_date: date,
    seed: int,
    near_duplicate_threshold: float,
    schema: Mapping[str, Any],
) -> ReleaseManifest:
    if not re.fullmatch(r"[a-z0-9][a-z0-9._-]+", version):
        raise ValueError("invalid release version")
    assert_no_leakage(holdout, splits, near_duplicate_threshold)
    partitions = {Split.TRAIN: splits.train, Split.VALIDATION: splits.validation, Split.TEST: splits.test}
    files = {
        f"{agent.value}/{split.value}.jsonl": [sample for sample in rows if sample.agent == agent]
        for agent in (Agent.CUSTOMER, Agent.BUSINESS)
        for split, rows in partitions.items()
    }
    for group in ("customer", "business", "security"):
        files[f"benchmark/{group}.jsonl"] = [
            sample
            for sample in holdout.benchmark
            if group == ("security" if sample.category == "security" else sample.agent.value)
        ]
    assigned = (*splits.train, *splits.validation, *splits.test, *holdout.benchmark)
    if sum(map(len, files.values())) != len(assigned) or len({s.sample_id for s in assigned}) != len(
        assigned
    ):
        raise ValueError("unknown agent or duplicate sample id")
    for split, rows in {**partitions, Split.BENCHMARK: holdout.benchmark}.items():
        if any(s.split != split or s.schema_version != SCHEMA_VERSION for s in rows):
            raise ValueError(f"wrong split or schema in {split}")
    groups: dict[str, list[Sample]] = defaultdict(list)
    for sample in assigned:
        groups[f"{sample.agent}/{sample.category}/{sample.split}"].append(sample)
    output = releases_dir / version
    releases_dir.mkdir(parents=True, exist_ok=True)
    with TemporaryDirectory(prefix=".cinezo-", dir=releases_dir.parent) as temporary:
        candidate = Path(temporary) / version
        entries = []
        for name, file_rows in sorted(files.items()):
            path = candidate / name
            count = write_jsonl(sorted(file_rows, key=lambda sample: sample.sample_id), path, schema)
            entries.append(FileEntry(path=name, sha256=sha256_file(path), record_count=count))
        manifest = ReleaseManifest(
            dataset_version=version,
            schema_version=SCHEMA_VERSION,
            tools_version=tools_version,
            reference_date=reference_date,
            seed=seed,
            sources=tuple(sources),
            record_count={
                split.value: len(rows)
                for split, rows in {**partitions, Split.BENCHMARK: holdout.benchmark}.items()
            },
            groups={
                key: {"scenarios": len({sample.scenario_id for sample in rows}), "samples": len(rows)}
                for key, rows in sorted(groups.items())
            },
            files=tuple(entries),
        )
        manifest_text = manifest.model_dump_json(indent=2) + "\n"
        (candidate / "manifest.json").write_text(manifest_text, encoding="utf-8")
        try:
            candidate.rename(output)
        except OSError:
            # An identical existing release is a successful deterministic rebuild.
            existing_manifest = output / "manifest.json"
            if not (
                existing_manifest.is_file()
                and existing_manifest.read_text(encoding="utf-8") == manifest_text
                and {path.relative_to(output).as_posix() for path in output.rglob("*") if path.is_file()}
                == {"manifest.json", *(entry.path for entry in manifest.files)}
                and all(sha256_file(output / entry.path) == entry.sha256 for entry in manifest.files)
            ):
                raise
    return manifest
