import hashlib
import json
from datetime import date
from pathlib import Path
from typing import Any

import pytest

from cinezo_data.sft_export import _assistant_label, export_sft, validate_tool_coverage


class _Tokenizer:
    def apply_chat_template(self, messages: list[dict[str, Any]], **_: Any) -> list[int]:
        return list(range(len(json.dumps(messages, ensure_ascii=False)) // 10 + 1))


def _sample(identifier: str, split: str, calls: list[dict[str, Any]]) -> dict[str, Any]:
    return {
        "sample_id": identifier,
        "scenario_id": identifier,
        "agent": "customer",
        "split": split,
        "data_origin": "cinezo_scenario",
        "expected_behavior": "tool_calls",
        "expected_calls": calls,
        "messages": [{"role": "user", "content": "Tìm lịch phim ở Quận 1"}],
        "tools": [],
    }


def _release(tmp_path: Path, train_count: int = 30) -> Path:
    release = tmp_path / "agent-dataset-v0.1.0-rc6"
    release.mkdir()
    root = {"name": "search_cinemas", "arguments": {"search": "Quận 1"}, "id": "c1", "depends_on": []}
    later = {
        "name": "search_showtimes",
        "arguments": {"cinema_id": 1, "date": "2026-12-12"},
        "id": "c2",
        "depends_on": ["c1"],
    }
    rows = [
        _sample("safe.train", "train", [root, later]),
        *(_sample(f"safe.train.{number:02d}", "train", [root, later]) for number in range(train_count - 1)),
        _sample("unproven.train", "train", [root, later]),
        _sample("unproven.validation", "validation", [root]),
        _sample("unproven.test", "test", [root, later]),
        _sample("unproven.benchmark", "benchmark", [root]),
    ]
    path = release / "customer" / "train.jsonl"
    path.parent.mkdir()
    path.write_text("\n".join(json.dumps(row) for row in rows) + "\n", encoding="utf-8")
    sha = hashlib.sha256(path.read_bytes()).hexdigest()
    (release / "manifest.json").write_text(
        json.dumps(
            {
                "dataset_version": release.name,
                "files": [{"path": "customer/train.jsonl", "sha256": sha, "record_count": len(rows)}],
            }
        ),
        encoding="utf-8",
    )
    return release


def test_sft_export_excludes_unproven_and_truncates_to_roots(tmp_path: Path) -> None:
    source = _release(tmp_path)
    review = tmp_path / "review.md"
    review.write_text(
        "# Review\n\n"
        + "\n".join(
            f"- `{name}: c2.movie_id: needs review`"
            for name in ("unproven.train", "unproven.validation", "unproven.test", "unproven.benchmark")
        )
        + "\n",
        encoding="utf-8",
    )
    report = tmp_path / "report.md"
    export_date = date(2026, 12, 12)
    manifest = export_sft(
        source, review, tmp_path / "training", report, tokenizer=_Tokenizer(), export_date=export_date
    )
    output = tmp_path / "training" / "2026-12-12-rc6-first-turn"
    assert manifest["format"] == "first_turn"
    assert manifest["format_version"] == "2"
    assert output.name in report.read_text(encoding="utf-8")
    rows = [json.loads(line) for path in output.glob("*/*.jsonl") for line in path.read_text().splitlines()]
    assert {row["sample_id"] for row in rows} == {
        "safe.train",
        "unproven.test",
        "unproven.benchmark",
        *(f"safe.train.{number:02d}" for number in range(29)),
    }
    assert all(not row["unproven_dependency"] for row in rows if row["split"] in {"train", "validation"})
    assert all(row["root_call_ids"] == ["c1"] for row in rows)
    assert all(len(row["messages"][-1]["tool_calls"]) == 1 for row in rows)
    assert next(row for row in rows if row["sample_id"] == "safe.train")["truncated_calls"] == 1
    assert manifest["counts"]["customer/train"]["excluded_unproven"] == 1
    assert manifest["counts"]["customer/validation"]["after"] == 0
    assert sum(entry["record_count"] for entry in manifest["files"]) == len(rows)
    assert len(manifest["files"]) == 8
    for entry in manifest["files"]:
        assert hashlib.sha256((output / entry["path"]).read_bytes()).hexdigest() == entry["sha256"]
    assert manifest["max_seq_length_recommended"] % 256 == 0
    with pytest.raises(FileExistsError):
        export_sft(
            source, review, tmp_path / "training", report, tokenizer=_Tokenizer(), export_date=export_date
        )


def test_sft_export_rejects_modified_release(tmp_path: Path) -> None:
    source = _release(tmp_path)
    path = source / "customer/train.jsonl"
    path.write_text(path.read_text() + "\n")
    review = tmp_path / "review.md"
    review.write_text("- `unproven.train: c2.movie_id: needs review`\n")
    with pytest.raises(ValueError, match="hash mismatch"):
        export_sft(source, review, tmp_path / "training", tmp_path / "report.md", tokenizer=_Tokenizer())


def test_sft_export_rejects_test_tool_without_30_train_samples(tmp_path: Path) -> None:
    source = _release(tmp_path, train_count=29)
    review = tmp_path / "review.md"
    review.write_text("- `unproven.train: c2.movie_id: needs review`\n", encoding="utf-8")
    with pytest.raises(ValueError, match="search_cinemas"):
        export_sft(source, review, tmp_path / "training", tmp_path / "report.md", tokenizer=_Tokenizer())
    assert not (tmp_path / "training" / "2026-12-12-rc6-first-turn").exists()


def test_structured_first_turn_labels_exclude_editorial_intent() -> None:
    for behavior, detail in (
        ("clarify", {"missing_slots": ["branch"]}),
        ("refuse", {"refuse_reason": "write_operation"}),
    ):
        label, truncated, roots = _assistant_label(
            {
                "sample_id": f"case.{behavior}",
                "expected_calls": [],
                "expected_behavior": behavior,
                "expected_reply_intent": "editorial_only",
                **detail,
            }
        )
        content = json.loads(label["content"])
        assert content == {"behavior": behavior, **detail}
        assert truncated == 0 and roots == []


def test_export_tool_coverage_names_missing_tool() -> None:
    def labelled(name: str) -> dict[str, Any]:
        return {"messages": [{"tool_calls": [{"name": name}]}]}

    grouped = {
        ("business", "train"): [labelled("get_revenue_report") for _ in range(30)],
        ("business", "test"): [labelled("get_revenue_report"), labelled("get_branch_performance")],
    }
    with pytest.raises(ValueError, match="get_branch_performance"):
        validate_tool_coverage(grouped)
    grouped["business", "train"].extend(labelled("get_branch_performance") for _ in range(30))
    validate_tool_coverage(grouped)
