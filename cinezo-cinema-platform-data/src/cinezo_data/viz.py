"""Vẽ biểu đồ từ dữ liệu ĐÃ tính (``SampleFeatures``, ``RuleResult``). Không tính toán, không I/O.

Thư viện vẽ được thêm ở giai đoạn EDA; ``Figure`` là giao diện tối thiểu để giữ type hint.
"""

from collections import Counter
from collections.abc import Mapping, Sequence
from pathlib import Path
from typing import Any, Protocol, cast

import numpy as np

from cinezo_data.analysis import SampleFeatures
from cinezo_data.quality import RuleResult


class Figure(Protocol):
    def savefig(self, fname: str | Path, /, **kwargs: Any) -> None: ...


def plot_feature_distribution(features: Sequence[SampleFeatures], field: str) -> Figure:
    """Histogram của một feature số, tách theo agent."""
    values = [float(getattr(item, field)) for item in features]
    return plot_histogram(values, title=f"Phân bố {field}", x_label=field, unit="mẫu")


def plot_split_composition(counts: dict[str, dict[str, int]]) -> Figure:
    """Số mẫu theo split × category."""
    flattened = {
        f"{split}: {category}": value
        for split, categories in counts.items()
        for category, value in categories.items()
    }
    return plot_bar(
        flattened, title="Thành phần split theo category", x_label="Split / category", y_label="Số mẫu (mẫu)"
    )


def plot_rule_failures(results: Sequence[RuleResult]) -> Figure:
    """Số mẫu không đạt theo từng quality rule."""
    counts = Counter(result.rule for result in results if not result.passed)
    return plot_bar(dict(counts), title="Vi phạm rule chất lượng", x_label="Rule", y_label="Số mẫu (mẫu)")


def _plt() -> Any:
    import importlib

    return importlib.import_module("matplotlib.pyplot")


# Thứ tự màu categorical cố định (đã kiểm CVD); một chuỗi dùng màu chính của dự án.
SERIES_COLORS = ("#257DE0", "#F47230", "#00B894", "#F2A600")
_THRESHOLD_STYLES = ("--", ":", "-.")


def _draw_thresholds(ax: Any, thresholds: Mapping[str, float] | None) -> None:
    """Vạch ngưỡng dọc màu mực phụ, phân biệt bằng kiểu nét và nhãn trong legend."""
    for index, (label, value) in enumerate((thresholds or {}).items()):
        ax.axvline(
            value,
            color="#666666",
            linestyle=_THRESHOLD_STYLES[index % len(_THRESHOLD_STYLES)],
            linewidth=1.5,
            label=f"{label} = {value:g}",
        )


def plot_histogram(
    values: Sequence[float],
    *,
    title: str,
    x_label: str,
    unit: str,
    thresholds: Mapping[str, float] | None = None,
) -> Figure:
    """Draw already computed numeric values without modifying them; optional vertical thresholds."""
    plt = _plt()
    fig, ax = plt.subplots(figsize=(8, 4.5))
    ax.hist(values, bins=30, color="#146C94", edgecolor="white")
    _draw_thresholds(ax, thresholds)
    ax.set(title=title, xlabel=x_label, ylabel=f"Số lượng ({unit})")
    if thresholds:
        ax.legend()
    fig.tight_layout()
    return cast(Figure, fig)


def plot_overlay_histogram(
    values: Mapping[str, Sequence[float]],
    *,
    title: str,
    x_label: str,
    thresholds: Mapping[str, float] | None = None,
) -> Figure:
    """Histogram mật độ của nhiều nguồn trên cùng trục x (so hình dạng khi cỡ mẫu chênh nhau)."""
    plt = _plt()
    fig, ax = plt.subplots(figsize=(8, 4.5))
    pooled = [float(value) for series in values.values() for value in series] or [0.0]
    edges = np.histogram_bin_edges(pooled, bins=60)  # cùng cạnh bin cho mọi nguồn để mật độ so được
    for index, (label, series) in enumerate(values.items()):
        ax.hist(
            list(series) or [0],
            bins=edges,
            density=True,
            histtype="stepfilled",
            alpha=0.45,
            color=SERIES_COLORS[index % len(SERIES_COLORS)],
            edgecolor=SERIES_COLORS[index % len(SERIES_COLORS)],
            linewidth=1.5,
            label=f"{label} (n={len(series)})",
        )
    _draw_thresholds(ax, thresholds)
    ax.set(title=title, xlabel=x_label, ylabel="Mật độ (tỷ lệ mẫu / đơn vị trục x)")
    ax.legend()
    fig.tight_layout()
    return cast(Figure, fig)


def plot_stacked_bar(
    values: Mapping[str, Mapping[str, float]],
    *,
    title: str,
    x_label: str,
    y_label: str,
    target: float | None = None,
    target_label: str = "Mục tiêu",
    series_order: Sequence[str] | None = None,
) -> Figure:
    """Cột chồng: mỗi nhóm một cột, mỗi chuỗi một màu theo thứ tự cố định; tùy chọn vạch mục tiêu."""
    plt = _plt()
    groups = list(values)
    # Màu theo thực thể: cùng một chuỗi luôn ở cùng vị trí màu giữa các biểu đồ khi truyền series_order.
    series: list[str] = list(series_order or [])
    for parts in values.values():
        series.extend(name for name in parts if name not in series)
    fig, ax = plt.subplots(figsize=(max(7, len(groups) * 1.4), 4.8))
    bottoms = [0.0] * len(groups)
    for index, name in enumerate(series):
        if not any(name in parts for parts in values.values()):
            continue  # vẫn giữ vị trí màu của chuỗi vắng mặt
        heights = [float(values[group].get(name, 0)) for group in groups]
        ax.bar(
            groups,
            heights,
            bottom=bottoms,
            width=0.6,
            color=SERIES_COLORS[index % len(SERIES_COLORS)],
            edgecolor="white",
            linewidth=2,
            label=name,
        )
        bottoms = [base + height for base, height in zip(bottoms, heights, strict=True)]
    if target is not None:
        ax.axhline(
            target, color="#191919", linestyle="--", linewidth=1.5, label=f"{target_label} = {target:g}"
        )
    ax.set(title=title, xlabel=x_label, ylabel=y_label)
    if len(groups) > 4:
        ax.tick_params(axis="x", labelrotation=35)
    ax.legend(loc="upper left", bbox_to_anchor=(1.01, 1))
    fig.tight_layout()
    return cast(Figure, fig)


def plot_box(values: Sequence[float], *, title: str, y_label: str) -> Figure:
    plt = _plt()
    fig, ax = plt.subplots(figsize=(6, 4.5))
    ax.boxplot(values, showfliers=True)
    ax.set(title=title, ylabel=y_label, xticks=[1], xticklabels=["xLAM"])
    fig.tight_layout()
    return cast(Figure, fig)


def plot_bar(values: Mapping[str, int | float], *, title: str, x_label: str, y_label: str) -> Figure:
    plt = _plt()
    if len(values) > 12 or any(len(label) > 16 for label in values):
        fig, ax = plt.subplots(figsize=(12, max(5, len(values) * 0.38)))
        ax.barh(list(values), list(values.values()), color="#146C94")
        ax.invert_yaxis()
        ax.set(title=title, xlabel=y_label, ylabel=x_label)
    else:
        fig, ax = plt.subplots(figsize=(max(8, len(values) * 0.55), 5))
        ax.bar(list(values), list(values.values()), color="#146C94")
        ax.set(title=title, xlabel=x_label, ylabel=y_label)
        ax.tick_params(axis="x", labelrotation=45)
    fig.tight_layout()
    return cast(Figure, fig)


def plot_heatmap(
    matrix: Sequence[Sequence[float]],
    x_labels: Sequence[str],
    y_labels: Sequence[str],
    *,
    title: str,
    color_label: str,
    x_label: str = "Số lời gọi (lần)",
    y_label: str = "Số tool khả dụng (tool)",
) -> Figure:
    plt = _plt()
    fig, ax = plt.subplots(figsize=(8, 5))
    image = ax.imshow(matrix, aspect="auto", cmap="Blues")
    ax.set(title=title, xlabel=x_label, ylabel=y_label)
    ax.set_xticks(range(len(x_labels)), labels=x_labels)
    ax.set_yticks(range(len(y_labels)), labels=y_labels)
    fig.colorbar(image, ax=ax, label=color_label)
    fig.tight_layout()
    return cast(Figure, fig)


def plot_grouped_box(values: Mapping[str, Sequence[int | float]], *, title: str, y_label: str) -> Figure:
    """Compare already computed distributions by group."""
    plt = _plt()
    fig, ax = plt.subplots(figsize=(max(8, len(values) * 1.3), 5))
    labels = list(values)
    ax.boxplot([list(values[label]) or [0] for label in labels], tick_labels=labels, showfliers=False)
    ax.set(title=title, xlabel="Agent / split", ylabel=y_label)
    ax.tick_params(axis="x", labelrotation=35)
    fig.tight_layout()
    return cast(Figure, fig)


def plot_comparison(values: Mapping[str, Mapping[str, int | float]], *, title: str, y_label: str) -> Figure:
    """Grouped bars from a precomputed series-by-metric table."""
    plt = _plt()
    labels = list(next(iter(values.values()))) if values else []
    series = list(values)
    fig, ax = plt.subplots(figsize=(max(8, len(labels) * 1.7), 5))
    width = 0.8 / max(len(series), 1)
    for index, name in enumerate(series):
        ax.bar(
            [pos + index * width for pos in range(len(labels))],
            [values[name].get(label, 0) for label in labels],
            width,
            label=name,
        )
    ax.set_xticks([pos + width * (len(series) - 1) / 2 for pos in range(len(labels))], labels=labels)
    ax.set(title=title, xlabel="Chỉ số", ylabel=y_label)
    ax.legend()
    fig.tight_layout()
    return cast(Figure, fig)
