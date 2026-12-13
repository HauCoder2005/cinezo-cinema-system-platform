"""Export first-turn SFT data from an immutable Cinezo release."""

import argparse
import hashlib
import json
import math
import re
from collections import Counter, defaultdict
from collections.abc import Mapping
from datetime import date, datetime
from pathlib import Path
from tempfile import TemporaryDirectory
from typing import Any
from zoneinfo import ZoneInfo

from cinezo_data.analysis import load_qwen_tokenizer
from cinezo_data.config import MODULE_ROOT, Settings

_SPLITS = ("train", "validation", "test", "benchmark")
_AGENTS = ("customer", "business")
_REVIEW_LINE = re.compile(r"- `([a-z0-9._-]+): .+`$")


def _export_name(release: str, export_date: date) -> str:
    match = re.search(r"(?:^|-)(rc\d+)$", release)
    if match is None:
        raise ValueError(f"release name must end in an RC number: {release}")
    return f"{export_date.isoformat()}-{match[1]}-first-turn"


def _sha256(path: Path) -> str:
    with path.open("rb") as stream:
        return hashlib.file_digest(stream, "sha256").hexdigest()


def load_review_ids(path: Path) -> frozenset[str]:
    ids: set[str] = set()
    for line in path.read_text(encoding="utf-8").splitlines():
        if not line.startswith("- "):
            continue
        match = _REVIEW_LINE.fullmatch(line)
        if match is None:
            raise ValueError(f"malformed dependency review line: {line}")
        ids.add(match[1])
    if not ids:
        raise ValueError("dependency review has no sample IDs")
    return frozenset(ids)


def _release_rows(source: Path) -> tuple[list[dict[str, Any]], str]:
    manifest_path = source / "manifest.json"
    manifest: dict[str, Any] = json.loads(manifest_path.read_text(encoding="utf-8"))
    if manifest.get("dataset_version") != source.name:
        raise ValueError("source release name differs from manifest")
    rows: list[dict[str, Any]] = []
    seen: set[str] = set()
    for entry in manifest["files"]:
        relative = Path(entry["path"])
        if relative.is_absolute() or ".." in relative.parts or relative.suffix != ".jsonl":
            raise ValueError(f"unsafe source release path: {relative}")
        path = source / relative
        if _sha256(path) != entry["sha256"]:
            raise ValueError(f"source release hash mismatch: {relative}")
        count = 0
        with path.open(encoding="utf-8") as stream:
            for line in stream:
                row = json.loads(line)
                identifier = row["sample_id"]
                if identifier in seen:
                    raise ValueError(f"duplicate source sample ID: {identifier}")
                seen.add(identifier)
                rows.append(row)
                count += 1
        if count != entry["record_count"]:
            raise ValueError(f"source release count mismatch: {relative}")
    return rows, _sha256(manifest_path)


def _assistant_label(row: Mapping[str, Any]) -> tuple[dict[str, Any], int, list[str]]:
    calls = row["expected_calls"]
    root = [call for call in calls if not call["depends_on"]]
    if calls and not root:
        raise ValueError(f"{row['sample_id']}: call graph has no root")
    if root:
        label = {
            "role": "assistant",
            "tool_calls": [{"name": call["name"], "arguments": call["arguments"]} for call in root],
        }
    else:
        behavior = row.get("expected_behavior")
        if behavior not in {"clarify", "refuse"}:
            raise ValueError(f"{row['sample_id']}: no executable call or structured reply label")
        content = {"behavior": behavior}
        if behavior == "clarify":
            content["missing_slots"] = row["missing_slots"]
        else:
            content["refuse_reason"] = row["refuse_reason"]
        label = {"role": "assistant", "content": json.dumps(content, ensure_ascii=False, sort_keys=True)}
    return label, len(calls) - len(root), [call["id"] for call in root]


def _token_count(row: Mapping[str, Any], tokenizer: Any) -> int:
    rendered = tokenizer.apply_chat_template(
        row["messages"], tools=row["tools"], tokenize=True, add_generation_prompt=False
    )
    tokens = rendered["input_ids"] if isinstance(rendered, Mapping) else rendered
    return len(tokens)


def validate_tool_coverage(
    grouped: Mapping[tuple[str, str], list[dict[str, Any]]], minimum: int = 30
) -> None:
    """Every held-out tool must occur in enough train samples for its agent."""
    for agent in _AGENTS:
        train_counts = Counter(
            name
            for row in grouped.get((agent, "train"), [])
            for name in {call["name"] for call in row["messages"][-1].get("tool_calls", [])}
        )
        tested = {
            call["name"]
            for row in grouped.get((agent, "test"), [])
            for call in row["messages"][-1].get("tool_calls", [])
        }
        if missing := {name: train_counts[name] for name in sorted(tested) if train_counts[name] < minimum}:
            raise ValueError(f"insufficient {agent} train tool coverage: {missing}")


def export_sft(
    source: Path,
    review_path: Path,
    training_root: Path,
    report_path: Path,
    *,
    tokenizer: Any,
    tokenizer_name: str = "Qwen/Qwen3.5-4B",
    export_date: date | None = None,
) -> dict[str, Any]:
    """Export once; refuse to overwrite an existing SFT artifact."""
    rows, source_sha256 = _release_rows(source)
    review_ids = load_review_ids(review_path)
    if unknown := review_ids - {row["sample_id"] for row in rows}:
        raise ValueError(f"dependency review references unknown sample IDs: {sorted(unknown)}")
    output = training_root / _export_name(
        source.name, export_date or datetime.now(ZoneInfo("Asia/Bangkok")).date()
    )
    if output.exists():
        raise FileExistsError(output)
    grouped: dict[tuple[str, str], list[dict[str, Any]]] = defaultdict(list)
    stats: dict[str, dict[str, int]] = {}
    token_max = 0
    for agent in _AGENTS:
        for split in _SPLITS:
            stats[f"{agent}/{split}"] = {
                "before": 0,
                "after": 0,
                "excluded_unproven": 0,
                "truncated_samples": 0,
                "truncated_calls": 0,
                "retained_unproven": 0,
            }
    for row in rows:
        agent, split = row["agent"], row["split"]
        if agent not in _AGENTS or split not in _SPLITS:
            raise ValueError(f"unexpected agent/split: {agent}/{split}")
        key = f"{agent}/{split}"
        stats[key]["before"] += 1
        unproven = row["sample_id"] in review_ids
        if unproven and split in {"train", "validation"}:
            stats[key]["excluded_unproven"] += 1
            continue
        label, truncated, root_ids = _assistant_label(row)
        exported = {
            "sample_id": row["sample_id"],
            "scenario_id": row["scenario_id"],
            "agent": agent,
            "split": split,
            "data_origin": row["data_origin"],
            "messages": [*row["messages"], label],
            "tools": row["tools"],
            "root_call_ids": root_ids,
            "truncated_calls": truncated,
            "unproven_dependency": unproven,
        }
        grouped[agent, split].append(exported)
        stats[key]["after"] += 1
        stats[key]["truncated_samples"] += truncated > 0
        stats[key]["truncated_calls"] += truncated
        stats[key]["retained_unproven"] += unproven
        if split != "benchmark":
            token_max = max(token_max, _token_count(exported, tokenizer))
    validate_tool_coverage(grouped)
    if token_max == 0:
        raise ValueError("no train/validation/test samples for token budget")
    max_seq_length = math.ceil(token_max * 1.1 / 256) * 256
    training_root.mkdir(parents=True, exist_ok=True)
    with TemporaryDirectory(prefix=".sft-", dir=training_root) as temporary:
        candidate = Path(temporary) / output.name
        files = []
        for agent in _AGENTS:
            for split in _SPLITS:
                relative = Path(agent) / f"{split}.jsonl"
                path = candidate / relative
                path.parent.mkdir(parents=True, exist_ok=True)
                with path.open("w", encoding="utf-8", newline="\n") as stream:
                    for row in sorted(grouped[agent, split], key=lambda item: item["sample_id"]):
                        stream.write(json.dumps(row, ensure_ascii=False, sort_keys=True) + "\n")
                files.append(
                    {
                        "path": relative.as_posix(),
                        "sha256": _sha256(path),
                        "record_count": len(grouped[agent, split]),
                    }
                )
        manifest = {
            "format": "first_turn",
            "format_version": "2",
            "source_release": source.name,
            "source_release_manifest_sha256": source_sha256,
            "dependency_review_sha256": _sha256(review_path),
            "tokenizer": tokenizer_name,
            "p100_tokens": token_max,
            "max_seq_length_recommended": max_seq_length,
            "counts": stats,
            "files": files,
        }
        (candidate / "manifest.json").write_text(
            json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
        )
        candidate.rename(output)
    lines = [
        f"# Xuất dữ liệu lượt đầu — {output.name}",
        "",
        f"Nguồn `{source.name}`, manifest SHA-256 `{source_sha256}`.",
        f"Tokenizer `{tokenizer_name}`; p100 = {token_max} token; "
        f"đề xuất `max_seq_length = {max_seq_length}` (p100 + 10%, làm tròn bội 256).",
        "",
        "| Agent | Split | Trước | Sau | Loại dependency | Mẫu cắt | Lời gọi cắt | Giữ cờ unproven |",
        "|---|---|---:|---:|---:|---:|---:|---:|",
    ]
    for agent in _AGENTS:
        for split in _SPLITS:
            stat = stats[f"{agent}/{split}"]
            lines.append(
                f"| {agent} | {split} | {stat['before']} | {stat['after']} | "
                f"{stat['excluded_unproven']} | {stat['truncated_samples']} | "
                f"{stat['truncated_calls']} | {stat['retained_unproven']} |"
            )
    lines += [
        "",
        "Nhãn `assistant.tool_calls` chỉ gồm lời gọi gốc (`depends_on: []`).",
        "Mẫu clarify/refuse dùng nhãn JSON có cấu trúc theo intent/slot/lý do; "
        "không bịa câu trả lời tự nhiên.",
        "Benchmark được xuất riêng để giữ cờ `unproven_dependency`, không dùng huấn luyện.",
    ]
    report_path.write_text("\n".join(lines) + "\n", encoding="utf-8")
    return manifest


def main() -> None:
    parser = argparse.ArgumentParser(
        description="Export immutable Cinezo first-turn data from a local release"
    )
    parser.add_argument("--release", required=True)
    parser.add_argument(
        "--date", type=date.fromisoformat, default=datetime.now(ZoneInfo("Asia/Bangkok")).date()
    )
    args = parser.parse_args()
    if not re.fullmatch(r"[a-z0-9][a-z0-9._-]+", args.release):
        parser.error("invalid release name")
    try:
        output = _export_name(args.release, args.date)
    except ValueError as exc:
        parser.error(str(exc))
    settings = Settings()
    loaded = load_qwen_tokenizer(settings.qwen_tokenizer, allow_fallback=False)
    manifest = export_sft(
        settings.releases_dir / args.release,
        MODULE_ROOT / "reports/call_dependency_review.md",
        MODULE_ROOT / "datasets/training",
        MODULE_ROOT / "reports" / f"{output}-export.md",
        tokenizer=loaded.tokenizer,
        tokenizer_name=settings.qwen_tokenizer,
        export_date=args.date,
    )
    print(json.dumps({"output": output, "counts": manifest["counts"]}, ensure_ascii=False))


if __name__ == "__main__":
    main()
