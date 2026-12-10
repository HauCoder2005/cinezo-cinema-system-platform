"""Gán nhãn tay để đo ``FunctionCategorizer``: xuất mẫu phân tầng và tính precision/recall.

Mẫu được lấy phân tầng theo nhãn dự đoán, chia đều giữa các tầng (không theo tỷ lệ), để tầng nhỏ
(``compute_like``) có đủ mẫu đo precision. Recall và accuracy được ước lượng lại trên toàn bộ quần thể
bằng trọng số ``kích thước tầng / số mẫu đã gán nhãn của tầng``.
"""

import csv
import json
import random
from collections.abc import Iterable, Mapping
from pathlib import Path

from pydantic import BaseModel, ConfigDict

from cinezo_data.categorize import FunctionCategorizer, FunctionCategory
from cinezo_data.models import XlamTool

CSV_FIELDS = ("name", "description", "predicted_category", "human_label")
LABELS = tuple(category.value for category in FunctionCategory)


class ClassMetrics(BaseModel):
    model_config = ConfigDict(frozen=True, extra="forbid")

    precision: float | None
    recall: float | None
    labeled: int


class LabelEvaluation(BaseModel):
    model_config = ConfigDict(frozen=True, extra="forbid")

    labeled: int
    unlabeled: int
    weighted_accuracy: float | None
    per_class: dict[str, ClassMetrics]


def unique_functions(tools: Iterable[XlamTool]) -> list[XlamTool]:
    """Một hàm cho mỗi tên; khi trùng tên giữ bản có mô tả nhỏ nhất theo thứ tự chữ để tái lập."""
    chosen: dict[str, XlamTool] = {}
    for tool in tools:
        current = chosen.get(tool.name)
        if current is None or tool.description < current.description:
            chosen[tool.name] = tool
    return [chosen[name] for name in sorted(chosen)]


def stratified_sample(
    functions: Iterable[XlamTool], categorizer: FunctionCategorizer, size: int, seed: int
) -> tuple[list[dict[str, str]], dict[str, int]]:
    """Chọn ``size`` hàm, chia đều theo nhãn dự đoán; trả hàng CSV và kích thước quần thể mỗi tầng."""
    strata: dict[str, list[XlamTool]] = {label: [] for label in LABELS}
    for tool in functions:
        strata[categorizer.categorize(tool).value].append(tool)
    population = {label: len(items) for label, items in strata.items()}
    rng = random.Random(seed)
    quota = {label: size // len(LABELS) for label in LABELS}
    for label in LABELS[: size % len(LABELS)]:
        quota[label] += 1
    # Tầng thiếu mẫu nhường phần dư cho tầng còn lại.
    for label in LABELS:
        shortfall = quota[label] - population[label]
        if shortfall > 0:
            quota[label] = population[label]
            other = next(item for item in LABELS if item != label)
            quota[other] = min(population[other], quota[other] + shortfall)
    rows = [
        {"name": tool.name, "description": tool.description, "predicted_category": label, "human_label": ""}
        for label in LABELS
        for tool in sorted(rng.sample(strata[label], quota[label]), key=lambda item: item.name)
    ]
    return rows, population


def write_labeling_sample(
    rows: list[dict[str, str]], population: Mapping[str, int], path: Path, *, seed: int, categorizer: str
) -> None:
    """Ghi CSV và file meta (kích thước tầng, seed, bộ phân loại). Không ghi đè nhãn đã điền."""
    if path.exists() and any(row["human_label"].strip() for row in read_labels(path)):
        raise FileExistsError(f"{path} đã có nhãn tay; xóa hoặc đổi tên trước khi xuất lại")
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("w", encoding="utf-8", newline="") as handle:
        writer = csv.DictWriter(handle, fieldnames=CSV_FIELDS)
        writer.writeheader()
        writer.writerows(rows)
    meta = {"seed": seed, "categorizer": categorizer, "population": dict(population), "size": len(rows)}
    meta_path = path.with_suffix(".meta.json")
    meta_path.write_text(json.dumps(meta, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def read_labels(path: Path) -> list[dict[str, str]]:
    with path.open(encoding="utf-8", newline="") as handle:
        reader = csv.DictReader(handle)
        if tuple(reader.fieldnames or ()) != CSV_FIELDS:
            raise ValueError(f"CSV phải có đúng các cột {CSV_FIELDS}")
        return list(reader)


def evaluate_labels(rows: Iterable[Mapping[str, str]], population: Mapping[str, int]) -> LabelEvaluation:
    """Precision theo tầng dự đoán; recall và accuracy có trọng số theo kích thước tầng.

    Dòng chưa điền ``human_label`` bị bỏ qua. Nhãn khác ``api_like``/``compute_like`` là lỗi.
    """
    rows = list(rows)
    labeled = [row for row in rows if row["human_label"].strip()]
    for row in labeled:
        if row["human_label"].strip() not in LABELS:
            raise ValueError(f"human_label không hợp lệ cho {row['name']!r}: {row['human_label']!r}")
    counts = {label: sum(row["predicted_category"] == label for row in labeled) for label in LABELS}
    weight = {label: population[label] / counts[label] if counts[label] else 0.0 for label in LABELS}
    per_class: dict[str, ClassMetrics] = {}
    for label in LABELS:
        predicted = [row for row in labeled if row["predicted_category"] == label]
        hits = sum(row["human_label"].strip() == label for row in predicted)
        true_total = sum(
            weight[row["predicted_category"]] for row in labeled if row["human_label"].strip() == label
        )
        true_hits = hits * weight[label]
        per_class[label] = ClassMetrics(
            precision=hits / len(predicted) if predicted else None,
            recall=true_hits / true_total if true_total else None,
            labeled=sum(row["human_label"].strip() == label for row in labeled),
        )
    covered = sum(population[label] for label in LABELS if counts[label])
    correct = sum(
        weight[row["predicted_category"]]
        for row in labeled
        if row["human_label"].strip() == row["predicted_category"]
    )
    return LabelEvaluation(
        labeled=len(labeled),
        unlabeled=len(rows) - len(labeled),
        weighted_accuracy=correct / covered if covered else None,
        per_class=per_class,
    )
