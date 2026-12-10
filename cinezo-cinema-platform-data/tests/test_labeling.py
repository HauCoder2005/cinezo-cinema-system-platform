"""Xuất mẫu gán nhãn và đo precision/recall của FunctionCategorizer."""

import csv
from pathlib import Path

import pytest

from cinezo_data.categorize import FunctionCategory
from cinezo_data.labeling import (
    CSV_FIELDS,
    evaluate_labels,
    read_labels,
    stratified_sample,
    unique_functions,
    write_labeling_sample,
)
from cinezo_data.models import XlamTool


class _ByPrefix:
    name = "by_prefix"

    def categorize(self, tool: XlamTool) -> FunctionCategory:
        return FunctionCategory.API_LIKE if tool.name.startswith("get") else FunctionCategory.COMPUTE_LIKE


def _tools(api: int, compute: int) -> list[XlamTool]:
    return [XlamTool(name=f"get_{i:03d}", description="d", parameters={}) for i in range(api)] + [
        XlamTool(name=f"calc_{i:03d}", description="d", parameters={}) for i in range(compute)
    ]


def test_stratified_sample_is_balanced_and_reproducible() -> None:
    rows, population = stratified_sample(_tools(300, 60), _ByPrefix(), 100, seed=42)
    again, _ = stratified_sample(_tools(300, 60), _ByPrefix(), 100, seed=42)
    assert rows == again
    assert population == {"api_like": 300, "compute_like": 60}
    assert sum(r["predicted_category"] == "api_like" for r in rows) == 50
    assert sum(r["predicted_category"] == "compute_like" for r in rows) == 50
    assert len(rows) == 100 and all(r["human_label"] == "" for r in rows)


def test_small_stratum_gives_shortfall_to_other_stratum() -> None:
    rows, _ = stratified_sample(_tools(300, 20), _ByPrefix(), 100, seed=1)
    assert sum(r["predicted_category"] == "compute_like" for r in rows) == 20
    assert sum(r["predicted_category"] == "api_like" for r in rows) == 80


def test_unique_functions_keeps_one_per_name_deterministically() -> None:
    tools = [
        XlamTool(name="f", description="b", parameters={}),
        XlamTool(name="f", description="a", parameters={}),
        XlamTool(name="g", description="c", parameters={}),
    ]
    assert [(t.name, t.description) for t in unique_functions(tools)] == [("f", "a"), ("g", "c")]


def test_write_and_refuse_to_overwrite_labels(tmp_path: Path) -> None:
    path = tmp_path / "sample.csv"
    rows, population = stratified_sample(_tools(10, 10), _ByPrefix(), 4, seed=0)
    write_labeling_sample(rows, population, path, seed=0, categorizer="by_prefix")
    loaded = read_labels(path)
    assert tuple(loaded[0]) == CSV_FIELDS and path.with_suffix(".meta.json").is_file()
    labeled = [dict(row) for row in loaded]
    labeled[0]["human_label"] = labeled[0]["predicted_category"]
    with path.open("w", encoding="utf-8", newline="") as handle:
        writer = csv.DictWriter(handle, fieldnames=CSV_FIELDS)
        writer.writeheader()
        writer.writerows(labeled)
    with pytest.raises(FileExistsError):
        write_labeling_sample(rows, population, path, seed=0, categorizer="by_prefix")


def _row(predicted: str, human: str) -> dict[str, str]:
    return {"name": "x", "description": "", "predicted_category": predicted, "human_label": human}


def test_evaluate_labels_weights_recall_by_stratum_size() -> None:
    # Tầng api: 900 hàm, gán 4 nhãn (3 đúng). Tầng compute: 100 hàm, gán 4 nhãn (2 đúng).
    rows = (
        [_row("api_like", "api_like")] * 3
        + [_row("api_like", "compute_like")]
        + [_row("compute_like", "compute_like")] * 2
        + [_row("compute_like", "api_like")] * 2
        + [_row("api_like", "")]
    )
    result = evaluate_labels(rows, {"api_like": 900, "compute_like": 100})
    api, compute = result.per_class["api_like"], result.per_class["compute_like"]
    assert result.labeled == 8 and result.unlabeled == 1
    assert api.precision == pytest.approx(3 / 4) and compute.precision == pytest.approx(2 / 4)
    # Trọng số: api 900/4 = 225, compute 100/4 = 25.
    assert api.recall == pytest.approx(3 * 225 / (3 * 225 + 2 * 25))
    assert compute.recall == pytest.approx(2 * 25 / (2 * 25 + 1 * 225))
    assert result.weighted_accuracy == pytest.approx((3 * 225 + 2 * 25) / 1000)


def test_evaluate_labels_rejects_unknown_label_and_handles_empty() -> None:
    with pytest.raises(ValueError, match="human_label"):
        evaluate_labels([_row("api_like", "API")], {"api_like": 1, "compute_like": 1})
    empty = evaluate_labels([_row("api_like", "")], {"api_like": 1, "compute_like": 1})
    assert empty.labeled == 0 and empty.weighted_accuracy is None
    assert empty.per_class["api_like"].precision is None
