"""Dựng trang HTML trực quan từ các report train/eval trong ``reports/``.

Đọc ``<ngày>-train-run.json``, ``<ngày>-train-run-smoke.json`` và ``<ngày>-first-turn-eval.md``,
gom theo ngày, rồi ghi một file HTML tự chứa (CSS + SVG nội tuyến) và ``dashboard.json`` cho app React
trong ``dashboard/``. Nếu có ``<ngày>-train.log`` trong
thư mục log mà ngày đó chưa có ``train-run.json``, trang hiện tiến độ của lần train đang chạy.
Chỉ đọc report và log, không chạy model.

    uv run python -m cinezo_ai.report_html
    uv run python -m cinezo_ai.report_html --open       # mở qua http://127.0.0.1:8765
    uv run python -m cinezo_ai.report_html --watch 60   # như --open, dựng lại mỗi 60 giây
"""

import argparse
import base64
import functools
import html
import http.server
import json
import math
import os
import re
import subprocess
import threading
import time
import webbrowser
import zlib
from collections.abc import Sequence
from dataclasses import dataclass, field
from datetime import datetime, timedelta
from pathlib import Path
from typing import Any

MODULE_ROOT = Path(__file__).resolve().parents[2]
DEFAULT_REPORTS = MODULE_ROOT / "reports"
DEFAULT_OUTPUT = DEFAULT_REPORTS / "html" / "index.html"
DEFAULT_LOG_DIR = Path.home() / "Documents" / "cinezo-log"
DATA_FILE = "dashboard.json"
DASHBOARD_APP = "app"
CSS_PATH = Path(__file__).with_name("report_html.css")
JS_PATH = Path(__file__).with_name("report_html.js")
FONT_DIR = Path(__file__).with_name("report_fonts")
# Font nhúng thẳng vào trang (OFL, xem report_fonts/OFL.txt) để mở offline vẫn đúng chữ.
FONTS = (
    ("Barlow Condensed", "barlow-condensed", (600, 700)),
    ("Be Vietnam Pro", "be-vietnam-pro", (400, 600)),
)
FONT_SUBSETS = {
    "latin": "U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,"
    "U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD",
    "latin-ext": "U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,"
    "U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF",
    "vietnamese": "U+0102-0103,U+0110-0111,U+0128-0129,U+0168-0169,U+01A0-01A1,U+01AF-01B0,U+0300-0301,"
    "U+0303-0304,U+0308-0309,U+0323,U+0329,U+1EA0-1EF9,U+20AB",
}

# Màu theo thực thể, cố định giữa các biểu đồ (palette đã kiểm CVD; nhãn chữ luôn đi kèm).
LORA = "#257DE0"
BASE = "#F47230"
TRAIN = LORA
EVAL = BASE
# Lần chạy trước khi so sánh: tím, khác hẳn cam của model gốc.
PREVIOUS = "#8E6CEF"

AGENT_NAMES = {"customer": "Trợ lý khách hàng", "business": "Trợ lý quản lý rạp"}
ERROR_TAGS = {
    "behavior": "hành vi",
    "tool_set": "tập tool",
    "arguments": "đối số",
    "partial_progress": "partial",
    "refuse_reason": "lý do từ chối",
    "intent": "intent",
    "slot_f1": "slot",
}

_DATE = re.compile(r"^(\d{4}-\d{2}-\d{2})-")
_CELL = re.compile(r"^([\d.]+)% \(n=(\d+)\)$")
_RELEASE = re.compile(r"-(rc\d+)(?:-|$)", re.IGNORECASE)
_TQDM = re.compile(r"(\d+)/(\d+) \[([\d:]+)<([\d:]+),\s*([\d.]+)(s/it|it/s)\]")
_UNNAMED_BAR = re.compile(r"^\s*\d+%\|")
_LOG_LOSS = re.compile(r"'(eval_loss|loss)': '?([\d.eE+-]+)'?.*?'epoch': '?([\d.]+)'?")
_PREDICTION = re.compile(r"^(.*?)\s*\(([a-z0-9_, ]+)\)$")

METRIC_HELP = {
    "Hành vi": "Chọn đúng gọi tool / hỏi lại / từ chối.",
    "Tập tool": "Gọi đúng những tool cần thiết.",
    "Đối số": "Điền đúng mọi tham số của mọi lời gọi.",
    "Partial progress": "Mọi lời gọi đưa ra đều đúng, dù có thể thiếu bớt lời gọi.",
    "Lý do từ chối": "Từ chối với đúng lý do (ghi dữ liệu, vượt quyền chi nhánh…).",
    "Intent": "Tên loại câu hỏi lại/từ chối (đã bỏ từ RC7).",
    "F1 slot": "Nhận ra đúng thông tin còn thiếu khi hỏi lại.",
}
HEADLINE_TEXT = {"Hành vi": "câu hỏi được xử lý đúng kiểu sau fine-tune: gọi tool, hỏi lại hay từ chối"}


@dataclass(frozen=True)
class MetricValue:
    percent: float
    n: int


@dataclass(frozen=True)
class EvalRow:
    agent: str
    group: str
    model: str
    samples: int
    metrics: dict[str, MetricValue | None]


@dataclass
class EvalReport:
    path: Path
    metric_names: list[str]
    rows: list[EvalRow]
    error_headers: list[str] = field(default_factory=list)
    errors: list[list[str]] = field(default_factory=list)


@dataclass(frozen=True)
class TrainProgress:
    """Tiến độ đọc từ log tqdm của một lần train chưa xong."""

    step: int
    total: int
    elapsed_seconds: float
    remaining_seconds: float
    seconds_per_step: float
    updated_at: datetime
    alive: bool | None
    train_losses: list[tuple[float, float]]
    eval_losses: list[tuple[float, float]]
    evaluating: tuple[int, int] | None


@dataclass
class Run:
    date: str
    train: dict[str, Any] | None = None
    smoke: dict[str, Any] | None = None
    evaluation: EvalReport | None = None
    benchmark: EvalReport | None = None
    progress: TrainProgress | None = None

    @property
    def release(self) -> str:
        report = self.train or self.smoke or {}
        match = _RELEASE.search(str(report.get("config", {}).get("dataset_dir", "")))
        return match[1].upper() if match else ""


# --------------------------------------------------------------------------------------------------------
# Đọc report và log
# --------------------------------------------------------------------------------------------------------


def _cells(line: str) -> list[str]:
    return [cell.strip() for cell in line.strip().strip("|").split("|")]


def _metric(cell: str) -> MetricValue | None:
    match = _CELL.match(cell)
    return MetricValue(float(match[1]), int(match[2])) if match else None


def parse_eval_markdown(path: Path) -> EvalReport:
    """Đọc bảng tổng hợp và bảng lỗi của report đánh giá; tên metric lấy theo tiêu đề cột."""
    lines = path.read_text(encoding="utf-8").splitlines()
    report = EvalReport(path=path, metric_names=[], rows=[])
    index = 0
    while index < len(lines):
        line = lines[index]
        if line.startswith("| Agent | Nhóm | Model |"):
            header = _cells(line)
            report.metric_names = header[4:]
            index += 2
            while index < len(lines) and lines[index].startswith("|"):
                cells = _cells(lines[index])
                report.rows.append(
                    EvalRow(
                        agent=cells[0],
                        group=cells[1],
                        model=cells[2],
                        samples=int(cells[3]),
                        metrics={
                            name: _metric(value)
                            for name, value in zip(report.metric_names, cells[4:], strict=True)
                        },
                    )
                )
                index += 1
            continue
        if line.startswith("| Sample ID |"):
            report.error_headers = _cells(line)
            index += 2
            while index < len(lines) and lines[index].startswith("|"):
                report.errors.append(_cells(lines[index]))
                index += 1
            continue
        index += 1
    if not report.rows:
        raise ValueError(f"no summary table in {path}")
    return report


def _clock(value: str) -> float:
    seconds = 0.0
    for part in value.split(":"):
        seconds = seconds * 60 + float(part)
    return seconds


def _process_alive(pid_file: Path) -> bool | None:
    """True khi tiến trình trong file pid còn sống; ngược lại None để xét theo giờ sửa log.

    File pid có thể là của một lần chạy cũ (hoặc của setsid đã thoát), nên pid chết không chứng minh
    lần train hiện tại đã dừng.
    """
    try:
        pid = int(pid_file.read_text(encoding="utf-8").strip())
    except (OSError, ValueError):
        return None
    return True if Path(f"/proc/{pid}").exists() else None


def parse_train_log(path: Path) -> TrainProgress | None:
    """Thanh tqdm không tên đầu tiên là thanh train (Trainer chạy train trước eval).

    Thanh có tên ("Loading weights", "Fetching 21 files"…) bị bỏ qua; thanh không tên khác tổng là eval.
    """
    text = path.read_text(encoding="utf-8", errors="replace").replace("\r", "\n")
    bars: list[re.Match[str]] = []
    losses: list[tuple[str, float, float]] = []
    for segment in text.split("\n"):
        if _UNNAMED_BAR.match(segment):
            bars.extend(_TQDM.finditer(segment))
        losses.extend((m[1], float(m[3]), float(m[2])) for m in _LOG_LOSS.finditer(segment))
    if not bars:
        return None
    total = int(bars[0][2])
    last = [bar for bar in bars if int(bar[2]) == total][-1]
    rate = float(last[5])
    tail = bars[-1]
    return TrainProgress(
        step=int(last[1]),
        total=total,
        elapsed_seconds=_clock(last[3]),
        remaining_seconds=_clock(last[4]),
        seconds_per_step=rate if last[6] == "s/it" else 1 / rate if rate else 0.0,
        updated_at=datetime.fromtimestamp(path.stat().st_mtime),
        alive=_process_alive(path.with_name(path.name.replace("-train.log", "-train.pid"))),
        train_losses=[(epoch, value) for kind, epoch, value in losses if kind == "loss"],
        eval_losses=[(epoch, value) for kind, epoch, value in losses if kind == "eval_loss"],
        evaluating=(int(tail[1]), int(tail[2])) if int(tail[2]) != total else None,
    )


def collect_runs(reports_dir: Path, log_dir: Path | None = None) -> list[Run]:
    runs: dict[str, Run] = {}
    for path in sorted(reports_dir.iterdir()):
        match = _DATE.match(path.name)
        if not match or not path.is_file():
            continue
        run = runs.setdefault(match[1], Run(date=match[1]))
        if path.name.endswith("-train-run-smoke.json"):
            run.smoke = json.loads(path.read_text(encoding="utf-8"))
        elif path.name.endswith("-train-run.json"):
            run.train = json.loads(path.read_text(encoding="utf-8"))
        elif path.name.endswith("-first-turn-eval.md"):
            run.evaluation = parse_eval_markdown(path)
        elif path.name.endswith("-benchmark-eval.md"):
            run.benchmark = parse_eval_markdown(path)
    if log_dir is not None and log_dir.is_dir():
        for path in sorted(log_dir.glob("*-train.log")):
            match = _DATE.match(path.name)
            if not match:
                continue
            run = runs.setdefault(match[1], Run(date=match[1]))
            if run.train is None:
                run.progress = parse_train_log(path)
    return [runs[key] for key in sorted(runs)]


# --------------------------------------------------------------------------------------------------------
# Định dạng
# --------------------------------------------------------------------------------------------------------


def _e(value: object) -> str:
    return html.escape(str(value), quote=True)


def _pct(value: float) -> str:
    return f"{value:.1f}".replace(".", ",") + "%"


def _num(value: float) -> str:
    return f"{value:,.0f}".replace(",", ".")


def _dec(value: float, digits: int = 4) -> str:
    return f"{value:.{digits}f}".replace(".", ",")


def _delta(points: float) -> str:
    if abs(points) < 0.05:
        return "không đổi"
    sign = "+" if points > 0 else "−"
    return f"{sign}{_dec(abs(points), 1)} điểm"


def _duration(seconds: float) -> str:
    minutes = round(seconds / 60)
    if minutes >= 60:
        return f"{minutes // 60} giờ {minutes % 60:02d} phút"
    return f"{minutes} phút"


def _gib(value: float) -> str:
    return _dec(value / 1024**3, 2) + " GiB"


def _short_date(date: str) -> str:
    _, month, day = date.split("-")
    return f"{int(day)}/{int(month)}"


def _nice_max(value: float) -> float:
    """Mốc trên của trục y: 1, 2, 2.5 hoặc 5 nhân lũy thừa của 10, không nhỏ hơn giá trị lớn nhất."""
    if value <= 0:
        return 1.0
    magnitude = 10.0 ** math.floor(math.log10(value))
    for step in (1.0, 2.0, 2.5, 5.0, 10.0):
        if value <= step * magnitude * (1 + 1e-9):
            return step * magnitude
    return 10.0 * magnitude


def _inline(cell: str) -> str:
    """Giữ định dạng `code` và &#124; của bảng markdown."""
    escaped = _e(html.unescape(cell))
    return re.sub(r"`([^`]+)`", r"<code>\1</code>", escaped)


def _legend(items: Sequence[tuple[str, str]]) -> str:
    entries = "".join(
        f'<span class="legend-item"><span class="swatch" style="background:{color}"></span>{_e(name)}</span>'
        for name, color in items
    )
    return f'<div class="legend">{entries}</div>'


# --------------------------------------------------------------------------------------------------------
# Biểu đồ SVG
# --------------------------------------------------------------------------------------------------------


def line_chart(
    series: Sequence[tuple[str, str, Sequence[tuple[float, float]]]],
    *,
    x_label: str,
    y_label: str,
    highlight: tuple[float, float, str] | None = None,
    y_format: str = "{:.3f}",
    area: bool = False,
    width: int = 880,
    height: int = 300,
) -> str:
    """Biểu đồ đường; chuỗi đầu có thể tô vùng dưới đường. Mỗi điểm có tooltip khi rê chuột."""
    points = [point for _name, _color, values in series for point in values]
    if not points:
        return '<p class="muted">Chưa có dữ liệu.</p>'
    left, right, top, bottom = 72, 28, 30, 48
    xs = [x for x, _ in points]
    x_min, x_max = min(xs), max(xs)
    if x_min == x_max:
        x_min, x_max = x_min - 1, x_max + 1
    y_max = _nice_max(max(y for _, y in points))
    plot_w, plot_h = width - left - right, height - top - bottom

    def sx(x: float) -> float:
        return left + (x - x_min) / (x_max - x_min) * plot_w

    def sy(y: float) -> float:
        return top + plot_h - y / y_max * plot_h

    def fmt(value: float) -> str:
        return y_format.format(value).replace(".", ",")

    uid = f"g{zlib.crc32(repr((x_label, y_label, points, series[0][0])).encode()):x}"
    parts = [
        f'<svg class="chart" viewBox="0 0 {width} {height}" width="{width}" role="img" '
        f'aria-label="{_e(y_label)} theo {_e(x_label)}">'
    ]
    for tick in range(5):
        value = y_max * tick / 4
        y = sy(value)
        parts.append(f'<line class="grid" x1="{left}" x2="{width - right}" y1="{y:.1f}" y2="{y:.1f}"/>')
        parts.append(
            f'<text class="tick" x="{left - 10}" y="{y + 4:.1f}" text-anchor="end">{_e(fmt(value))}</text>'
        )
    x_ticks = sorted(set(xs))
    if len(x_ticks) > 12:
        x_ticks = x_ticks[:: max(1, len(x_ticks) // 10)]
    for x in x_ticks:
        label = f"{x:g}".replace(".", ",")
        parts.append(
            f'<text class="tick" x="{sx(x):.1f}" y="{height - bottom + 20}" text-anchor="middle">'
            f"{label}</text>"
        )
    parts.append(
        f'<text class="axis" x="{left + plot_w / 2:.1f}" y="{height - 6}" text-anchor="middle">'
        f"{_e(x_label)}</text>"
        f'<text class="axis" transform="translate(16 {top + plot_h / 2:.1f}) rotate(-90)" '
        f'text-anchor="middle">{_e(y_label)}</text>'
    )
    for index, (name, color, values) in enumerate(series):
        if not values:
            continue
        path = " ".join(f"{'M' if i == 0 else 'L'}{sx(x):.1f},{sy(y):.1f}" for i, (x, y) in enumerate(values))
        if area and index == 0 and len(values) > 1:
            parts.append(
                f'<defs><linearGradient id="{uid}" x1="0" y1="0" x2="0" y2="1">'
                f'<stop offset="0" stop-color="{color}" stop-opacity=".28"/>'
                f'<stop offset="1" stop-color="{color}" stop-opacity="0"/></linearGradient></defs>'
                f'<path d="{path} L{sx(values[-1][0]):.1f},{sy(0):.1f} '
                f'L{sx(values[0][0]):.1f},{sy(0):.1f} Z" '
                f'fill="url(#{uid})"/>'
            )
        parts.append(
            f'<path d="{path}" fill="none" stroke="{color}" stroke-width="2" stroke-linejoin="round"/>'
        )
        for x, y in values:
            tip = f"{name}, {x_label.lower()} {x:g}: {fmt(y)}"
            parts.append(
                f'<g class="pt" data-tip="{_e(tip)}"><circle class="hit" cx="{sx(x):.1f}" cy="{sy(y):.1f}" '
                f'r="12"/><circle class="dot" cx="{sx(x):.1f}" cy="{sy(y):.1f}" r="4.5" fill="{color}"/></g>'
            )
    if highlight is not None:
        hx, hy, label = highlight
        anchor = "end" if sx(hx) > width - 160 else "start" if sx(hx) < left + 160 else "middle"
        parts.append(
            f'<circle cx="{sx(hx):.1f}" cy="{sy(hy):.1f}" r="10" fill="none" class="highlight"/>'
            f'<text class="note" x="{sx(hx):.1f}" y="{sy(hy) - 17:.1f}" text-anchor="{anchor}">'
            f"{_e(label)}</text>"
        )
    parts.append("</svg>")
    named = [(name, color) for name, color, values in series if values]
    return (_legend(named) if len(named) > 1 else "") + "".join(parts)


def dumbbell_chart(
    rows: Sequence[tuple[str, str, float | None, float | None, int | None]],
    *,
    start: tuple[str, str],
    end: tuple[str, str],
    width: int = 960,
) -> str:
    """Mỗi hàng một metric: chấm đầu (trước) nối sang chấm cuối (sau) trên thang 0–100%.

    ``rows`` là (tên, ghi chú, trước, sau, n). Giá trị ``None`` nghĩa là metric không đo ở bên đó.
    """
    row_h, top, label_w, delta_w = 52, 30, 150, 104
    plot_l, plot_r = label_w + 26, width - delta_w - 60
    height = top + len(rows) * row_h + 8
    (start_name, start_color), (end_name, end_color) = start, end

    def sx(value: float) -> float:
        return plot_l + value / 100 * (plot_r - plot_l)

    parts = [
        f'<svg class="chart dumbbell" viewBox="0 0 {width} {height}" width="{width}" role="img" '
        f'aria-label="{_e(start_name)} so với {_e(end_name)}">'
    ]
    for tick in (0, 25, 50, 75, 100):
        x = sx(tick)
        parts.append(
            f'<line class="grid" x1="{x:.1f}" x2="{x:.1f}" y1="{top - 6}" y2="{height - 6}"/>'
            f'<text class="tick" x="{x:.1f}" y="{top - 14}" text-anchor="middle">{tick}%</text>'
        )
    parts.append(f'<text class="tick" x="{width - 4}" y="{top - 14}" text-anchor="end">thay đổi</text>')
    for index, (name, note, before, after, n) in enumerate(rows):
        cy = top + index * row_h + row_h / 2
        tip_parts = [f"{name}:"]
        if before is not None:
            tip_parts.append(f"{start_name} {_pct(before)}")
        if after is not None:
            tip_parts.append(f"{end_name} {_pct(after)}")
        if n:
            tip_parts.append(f"(n={n})")
        parts.append(
            f'<g class="row" data-tip="{_e(" ".join(tip_parts))}">'
            f'<rect class="hit" x="0" y="{cy - row_h / 2:.1f}" width="{width}" height="{row_h}"/>'
            f'<text class="label" x="{label_w}" y="{cy - 2:.1f}" text-anchor="end">{_e(name)}</text>'
            f'<text class="sublabel" x="{label_w}" y="{cy + 14:.1f}" text-anchor="end">{_e(note)}</text>'
        )
        if before is None and after is None:
            parts.append(f'<text class="tick" x="{plot_l}" y="{cy + 4:.1f}">chưa đo</text></g>')
            continue
        if before is not None and after is not None:
            parts.append(
                f'<line class="stem" x1="{sx(before):.1f}" x2="{sx(after):.1f}" y1="{cy:.1f}" y2="{cy:.1f}"/>'
            )
        for value, color, radius, is_end in ((before, start_color, 6, False), (after, end_color, 7.5, True)):
            if value is None:
                continue
            other = before if is_end else after
            to_right = other is None or value >= other
            if not is_end and other is not None and abs(value - other) < 0.05:
                continue
            weight = "value strong" if is_end else "value"
            if not to_right and sx(value) - plot_l < 52:
                # Không đủ chỗ bên trái (sát 0%): ghi số ngay dưới chấm.
                anchor, tx, ty = "middle", sx(value), cy + 22
            else:
                anchor = "start" if to_right else "end"
                tx, ty = sx(value) + (radius + 6 if to_right else -(radius + 6)), cy + 4
            parts.append(
                f'<circle class="dot" cx="{sx(value):.1f}" cy="{cy:.1f}" r="{radius}" fill="{color}"/>'
                f'<text class="{weight}" x="{tx:.1f}" y="{ty:.1f}" text-anchor="{anchor}">'
                f"{_pct(value)}</text>"
            )
        if before is not None and after is not None:
            change = after - before
            glyph = "▲ " if change >= 0.05 else "▼ " if change <= -0.05 else ""
            cls = "delta up" if change >= 0.05 else "delta down" if change <= -0.05 else "delta"
            parts.append(
                f'<text class="{cls}" x="{width - 4}" y="{cy + 4:.1f}" text-anchor="end">'
                f"{glyph}{_e(_delta(change))}</text>"
            )
        parts.append("</g>")
    parts.append("</svg>")
    return _legend([start, end]) + "".join(parts)


# --------------------------------------------------------------------------------------------------------
# Các khối nội dung
# --------------------------------------------------------------------------------------------------------


def _lookup(report: EvalReport, agent: str, group: str, model: str) -> EvalRow | None:
    return next(
        (r for r in report.rows if r.agent == agent and r.group == group and r.model == model),
        None,
    )


def _value(row: EvalRow | None, name: str) -> MetricValue | None:
    return row.metrics.get(name) if row else None


def _layered(text: str, cls: str = "") -> str:
    """Số lớn với viền lặp nhiều lớp, mượn từ chữ Z của logo cineZo."""
    return f'<span class="layered {cls}" data-text="{_e(text)}">{_e(text)}</span>'


def live_section(run: Run, now: datetime) -> str:
    progress = run.progress
    if progress is None:
        return ""
    share = progress.step / progress.total if progress.total else 0.0
    stalled = _is_stalled(progress, now)
    finish = progress.updated_at + timedelta(seconds=progress.remaining_seconds)
    if stalled:
        state = (
            f'<p class="state stalled" role="status">Log ngừng cập nhật từ {progress.updated_at:%H:%M}. '
            "Tiến trình train có thể đã dừng: xem cuối log hoặc chạy nvidia-smi.</p>"
        )
    elif progress.evaluating:
        done, total = progress.evaluating
        state = (
            f'<p class="state running" role="status">Đang chấm validation cuối epoch: {done}/{total} mẫu.</p>'
        )
    else:
        state = '<p class="state running" role="status">Đang chạy</p>'
    facts = [
        ("Đã chạy", _duration(progress.elapsed_seconds)),
        ("Còn lại", "khoảng " + _duration(progress.remaining_seconds)),
        (
            "Dự kiến xong",
            f"{finish:%H:%M}" + ("" if finish.date() == now.date() else f" ngày {finish:%d/%m}"),
        ),
        ("Tốc độ", f"{_dec(progress.seconds_per_step, 1)} giây/bước"),
    ]
    facts_html = "".join(f"<div><dt>{_e(k)}</dt><dd>{_e(v)}</dd></div>" for k, v in facts)
    losses = ""
    if progress.train_losses or progress.eval_losses:
        losses = "<h3>Loss sau từng epoch</h3>" + line_chart(
            [("Train loss", TRAIN, progress.train_losses), ("Eval loss", EVAL, progress.eval_losses)],
            x_label="Epoch",
            y_label="Loss",
            area=True,
            height=220,
        )
    else:
        losses = "<p class='muted'>Loss đầu tiên sẽ hiện khi xong epoch 1.</p>"
    release = run.release or run.date
    return (
        f'<section class="live-run" aria-labelledby="live-title"><div class="live-head">'
        f'<h2 id="live-title">{_e(release)} đang huấn luyện</h2>{state}</div>'
        f'<p class="live-count">{_layered(str(progress.step), "huge")}'
        f'<span class="of">/ {progress.total} bước</span><span class="share">{_pct(share * 100)}</span></p>'
        f'<div class="bar{" stalled" if stalled else ""}" role="progressbar" aria-valuemin="0" '
        f'aria-valuemax="{progress.total}" aria-valuenow="{progress.step}">'
        f'<span style="width:{share * 100:.2f}%"></span></div>'
        f'<dl class="facts">{facts_html}</dl>{losses}'
        f'<p class="muted small">Đọc từ log lúc {progress.updated_at:%H:%M:%S}. '
        "Chạy lại lệnh dựng trang (hoặc dùng --watch) để cập nhật.</p></section>"
    )


def verdict_section(report: EvalReport) -> str:
    agents = list(dict.fromkeys(row.agent for row in report.rows))
    blocks = []
    for agent in agents:
        base = _lookup(report, agent, "Tất cả", "Base")
        lora = _lookup(report, agent, "Tất cả", "LoRA")
        names = [n for n in report.metric_names if _value(base, n) or _value(lora, n)]
        if not names:
            continue
        lead = names[0]
        lead_lora, lead_base = _value(lora, lead), _value(base, lead)
        headline = ""
        if lead_lora:
            caption = HEADLINE_TEXT.get(lead, f"{lead} sau fine-tune")
            versus = f"Model gốc {_pct(lead_base.percent)}, " if lead_base else ""
            change = f"{_delta(lead_lora.percent - lead_base.percent)}. " if lead_base else ""
            headline = (
                f'<div class="headline">{_layered(_pct(lead_lora.percent), "big")}'
                f'<p class="caption">{_e(caption)}.</p>'
                f'<p class="vs">{_e(versus)}{_e(change)}Tính trên {lead_lora.n} mẫu test.</p></div>'
            )
        rows = []
        for name in names:
            before, after = _value(base, name), _value(lora, name)
            measured = after or before
            n = measured.n if measured else None
            note = f"n={n}" if n else ""
            rows.append((name, note, before.percent if before else None, after.percent if after else None, n))
        chart = dumbbell_chart(rows, start=("Model gốc", BASE), end=("LoRA", LORA))
        source = lora or base
        samples = source.samples if source else 0
        blocks.append(
            f'<article class="agent"><header><h3>{_e(AGENT_NAMES.get(agent, agent))}</h3>'
            f'<span class="agent-key">{_e(agent)}, {samples} mẫu test</span></header>'
            f'<div class="agent-body">{headline}<div class="agent-chart">{chart}</div></div></article>'
        )
    glossary = "".join(
        f"<div><dt>{_e(name)}</dt><dd>{_e(METRIC_HELP[name])}</dd></div>"
        for name in report.metric_names
        if name in METRIC_HELP
    )
    head = "".join(f"<th>{_e(h)}</th>" for h in ["Agent", "Nhóm", "Model", "Mẫu", *report.metric_names])
    body = "".join(
        "<tr>"
        + "".join(f"<td>{_e(v)}</td>" for v in (row.agent, row.group, row.model, row.samples))
        + "".join(
            f"<td class='num'>{_pct(m.percent)} <span class='muted'>n={m.n}</span></td>"
            if m
            else "<td>—</td>"
            for m in (row.metrics[name] for name in report.metric_names)
        )
        + "</tr>"
        for row in report.rows
    )
    return (
        f'<section class="verdict"><h2>Kết quả trên tập test</h2>'
        f'<p class="lede">Cùng prompt, cùng câu hỏi: model gốc Qwen3.5-4B so với bản fine-tune LoRA. '
        f"Rê chuột lên từng hàng để xem số mẫu.</p>{''.join(blocks)}"
        f'<details><summary>Các metric nghĩa là gì</summary><dl class="glossary">{glossary}</dl></details>'
        f"<details><summary>Bảng số liệu đầy đủ ({_e(report.path.name)})</summary>"
        f'<div class="scroll"><table class="data"><thead><tr>{head}</tr></thead>'
        f"<tbody>{body}</tbody></table></div></details></section>"
    )


def _prediction(cell: str) -> str:
    raw = html.unescape(cell)
    match = _PREDICTION.match(raw)
    if not match:
        return _inline(cell)
    tags = "".join(
        f'<span class="tag">{_e(ERROR_TAGS.get(tag.strip(), tag.strip()))}</span>'
        for tag in match[2].split(",")
        if tag.strip()
    )
    return f'<span class="pred">{_inline(match[1])}</span><span class="tags">sai {tags}</span>'


def errors_section(report: EvalReport) -> str:
    if not report.errors:
        return ""
    headers = report.error_headers
    prediction_cols = {i for i, h in enumerate(headers) if h in {"Base", "LoRA"}}
    head = "".join(f"<th>{_e('Model gốc' if h == 'Base' else h)}</th>" for h in headers)
    body = "".join(
        "<tr>"
        + "".join(
            f"<td>{_prediction(cell) if i in prediction_cols else _inline(cell)}</td>"
            for i, cell in enumerate(row)
        )
        + "</tr>"
        for row in report.errors
    )
    return (
        f'<section class="errors"><h2>Lỗi tiêu biểu</h2>'
        f'<p class="lede">{len(report.errors)} mẫu model trả lời sai, kèm phần bị chấm sai.</p>'
        f'<div class="scroll"><table class="data"><thead><tr>{head}</tr></thead>'
        f"<tbody>{body}</tbody></table></div></section>"
    )


def train_section(report: dict[str, Any], *, smoke: bool) -> str:
    history = report.get("epoch_losses", [])
    train_points = [(float(e["epoch"]), float(e["loss"])) for e in history if "loss" in e]
    eval_points = [(float(e["epoch"]), float(e["eval_loss"])) for e in history if "eval_loss" in e]
    best = report.get("best_eval_loss")
    best_point = next(((x, y) for x, y in eval_points if best is not None and abs(y - best) < 1e-12), None)
    gpu = report.get("gpu", {})
    config = report.get("config", {})
    counts = report.get("sample_counts", {})
    peak = float(gpu.get("peak_allocated_bytes", 0))
    vram = float(gpu.get("vram_bytes", 0))
    facts = [
        ("Mẫu train", _num(float(counts.get("train", 0)))),
        ("Validation", _num(float(counts.get("validation", 0)))),
        ("Thời gian", _duration(float(report.get("elapsed_seconds", 0)))),
        (
            "Độ dài",
            f"{report.get('max_steps')} bước" if smoke else f"{config.get('epochs', '—')} epoch",
        ),
        ("Eval loss tốt nhất", _dec(best) if isinstance(best, float) else "—"),
        (
            f"Tham số LoRA (r={config.get('lora_r', '—')})",
            f"{_dec(int(report.get('trainable_parameters', 0)) / 1e6, 1)} triệu",
        ),
    ]
    facts_html = "".join(f"<div><dt>{_e(k)}</dt><dd>{_e(v)}</dd></div>" for k, v in facts)
    vram_html = ""
    if vram:
        share = min(peak / vram, 1.0)
        vram_html = (
            f'<div class="vram"><div class="vram-label">VRAM đỉnh <strong>{_gib(peak)}</strong> '
            f"trên {_gib(vram)} của {_e(gpu.get('name', 'GPU'))}</div>"
            f'<div class="bar slim" role="img" aria-label="VRAM dùng {_pct(share * 100)}">'
            f'<span style="width:{share * 100:.1f}%"></span></div></div>'
        )
    x_label = "Epoch (bước nhỏ khi smoke)" if smoke else "Epoch"
    loss_chart = line_chart(
        [("Train loss", TRAIN, train_points), ("Eval loss", EVAL, eval_points)],
        x_label=x_label,
        y_label="Loss",
        area=True,
        highlight=(best_point[0], best_point[1], "checkpoint được giữ") if best_point else None,
    )
    reading = ""
    if len(eval_points) >= 2 and best_point is not None and not smoke:
        last = eval_points[-1]
        if last[1] > best_point[1]:
            reading = (
                f"Eval loss thấp nhất ở epoch {best_point[0]:g} rồi tăng lại "
                f"({_dec(last[1])} ở epoch {last[0]:g}) trong khi train loss vẫn giảm: "
                "dấu hiệu bắt đầu học thuộc. Adapter đã lưu là checkpoint tốt nhất."
            )
        else:
            reading = "Eval loss giảm đến epoch cuối: chưa thấy dấu hiệu học thuộc."
    lr_points = [(float(e["epoch"]), float(e["learning_rate"])) for e in history if "learning_rate" in e]
    lr_chart = (
        "<h4>Learning rate: khởi động rồi giảm dần</h4>"
        + line_chart(
            [("Learning rate", TRAIN, lr_points)],
            x_label=x_label,
            y_label="Learning rate",
            y_format="{:.1e}",
            height=200,
        )
        if smoke and lr_points
        else ""
    )
    config_rows = "".join(f"<tr><th>{_e(k)}</th><td>{_e(v)}</td></tr>" for k, v in config.items())
    commit = str(report.get("git_commit", ""))[:10]
    manifest = str(report.get("dataset_manifest_sha256", ""))[:16]
    precision = f"{gpu.get('precision', '—')}, {gpu.get('compute_dtype', '')}, CUDA {gpu.get('cuda', '—')}"
    provenance = (
        f"<tr><th>git commit</th><td><code>{_e(commit)}</code></td></tr>"
        f"<tr><th>dataset manifest sha256</th><td><code>{_e(manifest)}…</code></td></tr>"
        f"<tr><th>precision</th><td>{_e(precision)}</td></tr>"
    )
    inner = (
        f'<dl class="facts">{facts_html}</dl>{vram_html}'
        f"<h4>Loss theo {'bước' if smoke else 'epoch'}</h4>{loss_chart}"
        + (f'<p class="reading">{_e(reading)}</p>' if reading else "")
        + lr_chart
        + "<details><summary>Cấu hình và nguồn gốc</summary>"
        + f'<table class="kv">{config_rows}{provenance}</table></details>'
    )
    if smoke:
        steps = report.get("max_steps")
        return (
            f'<details class="smoke"><summary>Smoke test ({steps} bước): kiểm tra pipeline trước khi train'
            f"</summary>{inner}</details>"
        )
    return f'<section class="training"><h2>Quá trình train</h2>{inner}</section>'


def comparison_section(runs: Sequence[Run]) -> str:
    trained = [(run, run.train) for run in runs if run.train is not None]
    evaluated = [(run, run.evaluation) for run in runs if run.evaluation is not None]
    parts = []
    if len(evaluated) >= 2:
        (prev_run, prev), (last_run, last) = evaluated[-2], evaluated[-1]
        prev_name = f"LoRA {prev_run.release or _short_date(prev_run.date)}"
        last_name = f"LoRA {last_run.release or _short_date(last_run.date)}"
        for agent in dict.fromkeys(row.agent for row in last.rows):
            old_row = _lookup(prev, agent, "Tất cả", "LoRA")
            new_row = _lookup(last, agent, "Tất cả", "LoRA")
            names = [n for n in last.metric_names if n in prev.metric_names]
            if not names or new_row is None:
                continue
            rows = []
            for name in names:
                before, after = _value(old_row, name), _value(new_row, name)
                rows.append(
                    (
                        name,
                        f"n={after.n}" if after else "",
                        before.percent if before else None,
                        after.percent if after else None,
                        after.n if after else None,
                    )
                )
            parts.append(
                f"<h3>{_e(AGENT_NAMES.get(agent, agent))}</h3>"
                + dumbbell_chart(rows, start=(prev_name, PREVIOUS), end=(last_name, LORA), width=980)
            )
        parts.append(
            "<p class='muted small'>Tập test đổi theo release, nên chênh lệch phản ánh cả dữ liệu lẫn model. "
            "Chỉ so các metric có ở cả hai report.</p>"
        )
    if len(trained) >= 2:
        loss_series = [
            (
                f"Eval loss {run.release or run.date}",
                LORA if i == len(trained) - 1 else PREVIOUS,
                [
                    (float(item["epoch"]), float(item["eval_loss"]))
                    for item in report.get("epoch_losses", [])
                    if "eval_loss" in item
                ],
            )
            for i, (run, report) in enumerate(trained)
        ]
        parts.append(
            "<h3>Eval loss theo epoch</h3><p class='muted small'>Validation khác nhau giữa các release "
            "nên chỉ so được xu hướng.</p>" + line_chart(loss_series, x_label="Epoch", y_label="Eval loss")
        )
    if not parts:
        return ""
    return f'<section class="compare" id="so-sanh"><h2>So sánh các lần chạy</h2>{"".join(parts)}</section>'


def column_chart(
    categories: Sequence[str],
    series: Sequence[tuple[str, str, Sequence[float | None]]],
    *,
    width: int = 560,
    height: int = 280,
) -> str:
    """Cột đứng nhóm theo metric, thang 0–100%; số ghi trên đầu cột, rê chuột xem số mẫu."""
    left, right, top, bottom = 44, 12, 22, 44
    plot_w, plot_h = width - left - right, height - top - bottom
    group_w = plot_w / max(len(categories), 1)
    bar_w = min(26.0, (group_w * 0.72 - 2 * (len(series) - 1)) / max(len(series), 1))
    cluster = len(series) * bar_w + 2 * (len(series) - 1)

    def sy(value: float) -> float:
        return top + plot_h - value / 100 * plot_h

    parts = [f'<svg class="chart" viewBox="0 0 {width} {height}" width="{width}" role="img">']
    for tick in (0, 25, 50, 75, 100):
        y = sy(tick)
        parts.append(
            f'<line class="grid" x1="{left}" x2="{width - right}" y1="{y:.1f}" y2="{y:.1f}"/>'
            f'<text class="tick" x="{left - 8}" y="{y + 4:.1f}" text-anchor="end">{tick}%</text>'
        )
    for index, category in enumerate(categories):
        x0 = left + index * group_w + (group_w - cluster) / 2
        words = category.split()
        lines = [category] if len(category) <= 10 or len(words) == 1 else [words[0], " ".join(words[1:])]
        cx = left + (index + 0.5) * group_w
        spans = "".join(
            f'<tspan x="{cx:.1f}" dy="{0 if i == 0 else 14}">{_e(line)}</tspan>'
            for i, line in enumerate(lines)
        )
        parts.append(
            f'<text class="tick cat" x="{cx:.1f}" y="{height - bottom + 18}" text-anchor="middle">'
            f"{spans}</text>"
        )
        for position, (name, color, values) in enumerate(series):
            value = values[index]
            x = x0 + position * (bar_w + 2)
            if value is None:
                parts.append(
                    f'<text class="tick" x="{x + bar_w / 2:.1f}" y="{sy(0) - 4:.1f}" '
                    'text-anchor="middle">–</text>'
                )
                continue
            h = max(value / 100 * plot_h, 1.5)
            y = sy(0) - h
            r = min(4.0, bar_w / 2, h)
            path = (
                f"M{x:.1f},{sy(0):.1f} V{y + r:.1f} Q{x:.1f},{y:.1f} {x + r:.1f},{y:.1f} "
                f"H{x + bar_w - r:.1f} Q{x + bar_w:.1f},{y:.1f} {x + bar_w:.1f},{y + r:.1f} V{sy(0):.1f} Z"
            )
            parts.append(
                f'<g class="pt" data-tip="{_e(f"{category}, {name}: {_pct(value)}")}">'
                f'<path d="{path}" fill="{color}"/>'
                f'<text class="value small-value" x="{x + bar_w / 2:.1f}" y="{y - 5:.1f}" '
                f'text-anchor="middle">{value:.0f}</text></g>'
            )
    parts.append("</svg>")
    return _legend([(name, color) for name, color, _ in series]) + "".join(parts)


def panel(title: str, body: str, *, span: str = "half", note: str = "") -> str:
    note_html = f'<p class="panel-note">{_e(note)}</p>' if note else ""
    return (
        f'<section class="panel {span}"><h3 class="panel-title">{_e(title)}</h3>'
        f'<div class="panel-body">{body}</div>{note_html}</section>'
    )


def kpi(label: str, value: str, note: str = "", *, accent: bool = False) -> str:
    return (
        f'<div class="kpi{" accent" if accent else ""}"><p class="kpi-label">{_e(label)}</p>'
        f'<p class="kpi-value">{_e(value)}</p>'
        + (f'<p class="kpi-note">{_e(note)}</p>' if note else "")
        + "</div>"
    )


def _metric_table(report: EvalReport) -> str:
    rows = []
    index = 0
    for agent in dict.fromkeys(row.agent for row in report.rows):
        base = _lookup(report, agent, "Tất cả", "Base")
        lora = _lookup(report, agent, "Tất cả", "LoRA")
        for name in report.metric_names:
            before, after = _value(base, name), _value(lora, name)
            if not before and not after:
                continue
            index += 1
            measured = after or before
            change = _delta(after.percent - before.percent) if before and after else "—"
            cls = "up" if before and after and after.percent - before.percent >= 0.05 else ""
            rows.append(
                f"<tr><td class='num'>{index}</td><td>{_e(AGENT_NAMES.get(agent, agent))}</td>"
                f"<td>{_e(name)}</td><td class='num'>{_pct(before.percent) if before else '—'}</td>"
                f"<td class='num'>{_pct(after.percent) if after else '—'}</td>"
                f"<td class='num {cls}'>{_e(change)}</td>"
                f"<td class='num muted'>{measured.n if measured else ''}</td></tr>"
            )
    return (
        "<div class='scroll table-box'><table class='grid-table'><thead><tr><th>STT</th><th>Trợ lý</th>"
        "<th>Metric</th><th class='num'>Model gốc</th><th class='num'>LoRA</th>"
        "<th class='num'>Chênh lệch</th>"
        f"<th class='num'>n</th></tr></thead><tbody>{''.join(rows)}</tbody></table></div>"
    )


def _loss_points(report: dict[str, Any]) -> tuple[list[tuple[float, float]], list[tuple[float, float]]]:
    history = report.get("epoch_losses", [])
    return (
        [(float(e["epoch"]), float(e["loss"])) for e in history if "loss" in e],
        [(float(e["epoch"]), float(e["eval_loss"])) for e in history if "eval_loss" in e],
    )


def _empty(message: str) -> str:
    return f'<p class="empty">{_e(message)}</p>'


def overview_tab(run: Run, now: datetime) -> str:
    kpis = []
    evaluation = run.evaluation
    if evaluation:
        for agent in dict.fromkeys(row.agent for row in evaluation.rows):
            lora = _lookup(evaluation, agent, "Tất cả", "LoRA")
            base = _lookup(evaluation, agent, "Tất cả", "Base")
            lead = evaluation.metric_names[0]
            after, before = _value(lora, lead), _value(base, lead)
            if after:
                note = (
                    f"model gốc {_pct(before.percent)}, {_delta(after.percent - before.percent)}"
                    if before
                    else ""
                )
                kpis.append(
                    kpi(f"{lead}: {AGENT_NAMES.get(agent, agent)}", _pct(after.percent), note, accent=True)
                )
    if run.progress:
        progress = run.progress
        kpis.append(
            kpi(
                "Tiến độ train",
                f"{progress.step}/{progress.total} bước",
                f"còn khoảng {_duration(progress.remaining_seconds)}",
                accent=True,
            )
        )
    if run.train:
        train = run.train
        best = train.get("best_eval_loss")
        gpu = train.get("gpu", {})
        kpis.append(kpi("Eval loss tốt nhất", _dec(best) if isinstance(best, float) else "—"))
        kpis.append(kpi("Thời gian train", _duration(float(train.get("elapsed_seconds", 0)))))
        if gpu.get("vram_bytes"):
            peak, vram = float(gpu.get("peak_allocated_bytes", 0)), float(gpu["vram_bytes"])
            kpis.append(kpi("VRAM đỉnh", _gib(peak), f"{_pct(peak / vram * 100)} của {_gib(vram)}"))
        counts = train.get("sample_counts", {})
        kpis.append(
            kpi("Mẫu train", _num(float(counts.get("train", 0))), f"{counts.get('validation', 0)} validation")
        )
    elif run.smoke:
        kpis.append(kpi("Smoke test", f"{run.smoke.get('max_steps')} bước", "pipeline chạy được"))

    panels = []
    if run.progress:
        panels.append(
            panel(f"Tiến độ train {run.release or ''}".strip(), live_section(run, now), span="full")
        )
    if evaluation:
        for agent in dict.fromkeys(row.agent for row in evaluation.rows):
            base = _lookup(evaluation, agent, "Tất cả", "Base")
            lora = _lookup(evaluation, agent, "Tất cả", "LoRA")
            names = [n for n in evaluation.metric_names if _value(base, n) or _value(lora, n)]
            series = [
                ("Model gốc", BASE, [m.percent if (m := _value(base, n)) else None for n in names]),
                ("LoRA", LORA, [m.percent if (m := _value(lora, n)) else None for n in names]),
            ]
            source = lora or base
            samples = source.samples if source else 0
            panels.append(
                panel(
                    f"Model gốc và LoRA: {AGENT_NAMES.get(agent, agent)}",
                    column_chart(names, series),
                    note=f"{samples} mẫu test. Rê chuột lên cột để xem số chính xác.",
                )
            )
        panels.append(panel("Bảng metric trên tập test", _metric_table(evaluation), span="full"))
    else:
        panels.append(
            panel(
                "Kết quả trên tập test",
                _empty("Chưa có report đánh giá cho lần chạy này. Chạy eval sau khi train xong."),
                span="half" if (run.train or run.smoke) else "full",
            )
        )
    loss_report = run.train or run.smoke
    if loss_report:
        train_points, eval_points = _loss_points(loss_report)
        best = loss_report.get("best_eval_loss")
        best_point = next(
            ((x, y) for x, y in eval_points if best is not None and abs(y - best) < 1e-12), None
        )
        panels.append(
            panel(
                "Loss theo epoch" if run.train else "Loss của smoke test",
                line_chart(
                    [("Train loss", TRAIN, train_points), ("Eval loss", EVAL, eval_points)],
                    x_label="Epoch",
                    y_label="Loss",
                    area=True,
                    width=560,
                    height=280,
                    highlight=(best_point[0], best_point[1], "checkpoint được giữ") if best_point else None,
                ),
                span="half",
            )
        )
    if evaluation and evaluation.errors:
        agents = [row[1] for row in evaluation.errors if len(row) > 1]
        counts = {agent: agents.count(agent) for agent in dict.fromkeys(agents)}
        rows = "".join(
            f"<tr><td>{_e(AGENT_NAMES.get(agent, agent))}</td><td class='num'>{count}</td></tr>"
            for agent, count in counts.items()
        )
        panels.append(
            panel(
                "Lỗi tiêu biểu theo trợ lý",
                "<table class='grid-table'><thead><tr><th>Trợ lý</th>"
                "<th class='num'>Số mẫu</th></tr></thead>"
                f"<tbody>{rows}</tbody></table>",
                note="Chi tiết từng mẫu ở tab Lỗi tiêu biểu.",
            )
        )
    return f'<div class="kpis">{"".join(kpis)}</div><div class="panels">{"".join(panels)}</div>'


def run_view(run: Run, now: datetime, *, active: bool, comparison: str) -> str:
    tabs: list[tuple[str, str, str]] = [("overview", "Tổng quan", overview_tab(run, now))]
    if run.evaluation:
        tabs.append(
            ("eval", "Đánh giá", panel("Chi tiết theo metric", verdict_section(run.evaluation), span="full"))
        )
    training = ""
    if run.train:
        training += panel("Train đầy đủ", train_section(run.train, smoke=False), span="full")
    if run.smoke:
        training += panel("Smoke test", train_section(run.smoke, smoke=True), span="full")
    if training:
        tabs.append(("train", "Huấn luyện", f'<div class="panels">{training}</div>'))
    if run.evaluation and run.evaluation.errors:
        tabs.append(
            ("errors", "Lỗi tiêu biểu", panel("Lỗi tiêu biểu", errors_section(run.evaluation), span="full"))
        )
    if comparison:
        tabs.append(("compare", "So sánh", panel("So sánh các lần chạy", comparison, span="full")))
    nav = "".join(
        f'<button class="tab" role="tab" data-tab="{key}" aria-selected="{"true" if i == 0 else "false"}">'
        f"{_e(label)}</button>"
        for i, (key, label, _) in enumerate(tabs)
    )
    bodies = "".join(
        f'<div class="tab-panel" role="tabpanel" data-tab="{key}"{"" if i == 0 else " hidden"}>{body}</div>'
        for i, (key, _, body) in enumerate(tabs)
    )
    dataset = Path(str((run.train or run.smoke or {}).get("config", {}).get("dataset_dir", ""))).name
    title = f"{run.release} ngày {_short_date(run.date)}" if run.release else f"Ngày {_short_date(run.date)}"
    return (
        f'<div class="run-view" id="run-{_e(run.date)}" data-run="{_e(run.date)}"'
        f"{'' if active else ' hidden'}>"
        f'<div class="crumbs"><h2>{_e(title)}</h2>'
        + (f'<span class="muted small">dataset <code>{_e(dataset)}</code></span>' if dataset else "")
        + f'</div><div class="tabs" role="tablist">{nav}</div>{bodies}</div>'
    )


def font_faces() -> str:
    faces = []
    for family, slug, weights in FONTS:
        for weight in weights:
            for subset, unicode_range in FONT_SUBSETS.items():
                path = FONT_DIR / f"{slug}-{subset}-{weight}-normal.woff2"
                if not path.exists():
                    continue
                data = base64.b64encode(path.read_bytes()).decode("ascii")
                faces.append(
                    f"@font-face{{font-family:'{family}';font-style:normal;font-weight:{weight};"
                    f"font-display:swap;src:url(data:font/woff2;base64,{data}) format('woff2');"
                    f"unicode-range:{unicode_range}}}"
                )
    return "\n".join(faces)


def render(runs: Sequence[Run], *, refresh_seconds: int | None = None, now: datetime | None = None) -> str:
    now = now or datetime.now()
    css = CSS_PATH.read_text(encoding="utf-8")
    script = JS_PATH.read_text(encoding="utf-8")
    newest_first = list(reversed(runs))
    comparison = comparison_section(runs)
    views = "".join(
        run_view(run, now, active=i == 0, comparison=comparison) for i, run in enumerate(newest_first)
    )
    options = "".join(
        f'<option value="{_e(run.date)}">{_e(run.release or run.date)} ({_e(_short_date(run.date))})</option>'
        for run in newest_first
    )
    refresh = f'<meta http-equiv="refresh" content="{refresh_seconds}">' if refresh_seconds else ""
    return (
        "<!DOCTYPE html><html lang='vi'><head><meta charset='utf-8'>"
        "<meta name='viewport' content='width=device-width,initial-scale=1'>"
        f"{refresh}<title>cineZo AI: dashboard huấn luyện</title>"
        f"<style>{font_faces()}\n{css}</style></head><body>"
        "<header class='topbar'><div class='brand'>cine<span class='z' data-text='Z'>Z</span>o "
        "<span class='brand-ai'>AI</span></div>"
        "<span class='topbar-title'>Dashboard huấn luyện mô hình</span>"
        "<label class='run-picker'>Lần chạy <select id='run-select'>"
        f"{options}</select></label>"
        f"<span class='topbar-time'>Cập nhật {now:%H:%M %d/%m}</span></header>"
        f"<main class='board'>{views}</main>"
        "<footer class='board muted small'>Dựng bằng <code>uv run python -m cinezo_ai.report_html</code> "
        "từ thư mục reports/. Trang tự chứa: mở offline hay gửi người khác vẫn hiển thị đúng.</footer>"
        f"<script>{script}</script></body></html>\n"
    )


# --------------------------------------------------------------------------------------------------------
# Dữ liệu JSON cho app React (dashboard/)
# --------------------------------------------------------------------------------------------------------

DASHBOARD_SCHEMA_VERSION = 3

_GPU_QUERY_CMD = (
    "nvidia-smi",
    "--query-gpu=utilization.gpu,memory.used,memory.total,temperature.gpu",
    "--format=csv,noheader,nounits",
)


def read_gpu_live() -> dict[str, int] | None:
    """Đọc trạng thái GPU trực tiếp qua nvidia-smi; lỗi hoặc không có GPU thì trả None."""
    try:
        completed = subprocess.run(
            _GPU_QUERY_CMD,
            capture_output=True,
            text=True,
            timeout=3,
            check=True,
        )
    except (OSError, subprocess.SubprocessError):
        return None
    line = next((row.strip() for row in completed.stdout.splitlines() if row.strip()), "")
    parts = [part.strip() for part in line.split(",")]
    if len(parts) != 4:
        return None
    try:
        utilization, mem_used, mem_total, temperature = (round(float(part)) for part in parts)
    except ValueError:
        return None
    if mem_total <= 0:
        return None
    return {
        "utilization_percent": utilization,
        "memory_used_mib": mem_used,
        "memory_total_mib": mem_total,
        "temperature_c": temperature,
    }


def _is_stalled(progress: TrainProgress, now: datetime) -> bool:
    quiet = (now - progress.updated_at).total_seconds()
    return progress.alive is False or (
        progress.alive is None and quiet > max(600.0, 5 * progress.seconds_per_step)
    )


def _loss_rows(
    train: Sequence[tuple[float, float]], evaluation: Sequence[tuple[float, float]]
) -> list[dict[str, Any]]:
    rows: dict[float, dict[str, Any]] = {}
    for epoch, value in train:
        rows.setdefault(epoch, {"epoch": epoch, "train_loss": None, "eval_loss": None})["train_loss"] = value
    for epoch, value in evaluation:
        rows.setdefault(epoch, {"epoch": epoch, "train_loss": None, "eval_loss": None})["eval_loss"] = value
    return [rows[key] for key in sorted(rows)]


def _train_data(report: dict[str, Any]) -> dict[str, Any]:
    history = report.get("epoch_losses", [])
    train_points = [(float(e["epoch"]), float(e["loss"])) for e in history if "loss" in e]
    eval_points = [(float(e["epoch"]), float(e["eval_loss"])) for e in history if "eval_loss" in e]
    best = report.get("best_eval_loss")
    best_epoch = next((x for x, y in eval_points if isinstance(best, float) and abs(y - best) < 1e-12), None)
    gpu = report.get("gpu", {})
    config = report.get("config", {})
    counts = report.get("sample_counts", {})
    return {
        "samples_train": int(counts.get("train", 0)),
        "samples_validation": int(counts.get("validation", 0)),
        "elapsed_seconds": float(report.get("elapsed_seconds", 0)),
        "finished_at": report.get("finished_at"),
        "epochs": config.get("epochs"),
        "max_steps": report.get("max_steps"),
        "smoke": bool(report.get("smoke", False)),
        "best_eval_loss": best if isinstance(best, float) else None,
        "best_epoch": best_epoch,
        "trainable_parameters": int(report.get("trainable_parameters", 0)),
        "lora_r": config.get("lora_r"),
        "lora_alpha": config.get("lora_alpha"),
        "gpu_name": gpu.get("name"),
        "vram_bytes": gpu.get("vram_bytes"),
        "peak_vram_bytes": gpu.get("peak_allocated_bytes"),
        "precision": gpu.get("precision"),
        "git_commit": report.get("git_commit"),
        "dataset_manifest_sha256": report.get("dataset_manifest_sha256"),
        "config": config,
        "losses": _loss_rows(train_points, eval_points),
        "learning_rates": [
            {"epoch": float(e["epoch"]), "learning_rate": float(e["learning_rate"])}
            for e in history
            if "learning_rate" in e
        ],
    }


def _progress_data(progress: TrainProgress, now: datetime) -> dict[str, Any]:
    finish = progress.updated_at + timedelta(seconds=progress.remaining_seconds)
    return {
        "step": progress.step,
        "total": progress.total,
        "elapsed_seconds": progress.elapsed_seconds,
        "remaining_seconds": progress.remaining_seconds,
        "seconds_per_step": progress.seconds_per_step,
        "updated_at": progress.updated_at.isoformat(timespec="seconds"),
        "expected_finish": finish.isoformat(timespec="seconds"),
        "stalled": _is_stalled(progress, now),
        "evaluating": (
            {"done": progress.evaluating[0], "total": progress.evaluating[1]} if progress.evaluating else None
        ),
        "losses": _loss_rows(progress.train_losses, progress.eval_losses),
    }


def _metric_data(value: MetricValue | None) -> dict[str, Any] | None:
    return {"percent": value.percent, "n": value.n} if value else None


def _error_cell(cell: str) -> dict[str, Any]:
    raw = html.unescape(cell).replace("`", "")
    match = _PREDICTION.match(raw)
    if not match:
        return {"text": raw, "tags": []}
    tags = [ERROR_TAGS.get(tag.strip(), tag.strip()) for tag in match[2].split(",") if tag.strip()]
    return {"text": match[1], "tags": tags}


def _evaluation_data(report: EvalReport) -> dict[str, Any]:
    agents = []
    for agent in dict.fromkeys(row.agent for row in report.rows):
        base = _lookup(report, agent, "Tất cả", "Base")
        lora = _lookup(report, agent, "Tất cả", "LoRA")
        source = lora or base
        agents.append(
            {
                "agent": agent,
                "label": AGENT_NAMES.get(agent, agent),
                "samples": source.samples if source else 0,
                "metrics": [
                    {
                        "name": name,
                        "base": _metric_data(_value(base, name)),
                        "lora": _metric_data(_value(lora, name)),
                    }
                    for name in report.metric_names
                    if _value(base, name) or _value(lora, name)
                ],
            }
        )
    return {
        "file": report.path.name,
        "metric_names": report.metric_names,
        "agents": agents,
        "groups": [
            {
                "agent": row.agent,
                "group": row.group,
                "model": row.model,
                "samples": row.samples,
                "metrics": {name: _metric_data(value) for name, value in row.metrics.items()},
            }
            for row in report.rows
        ],
        "errors": {
            "headers": ["Model gốc" if h == "Base" else h for h in report.error_headers],
            "rows": [[_error_cell(cell) for cell in row] for row in report.errors],
        },
    }


def dashboard_data(runs: Sequence[Run], *, now: datetime | None = None) -> dict[str, Any]:
    """Toàn bộ số liệu của trang dưới dạng JSON, mới nhất trước; app React chỉ đọc file này."""
    now = now or datetime.now()
    return {
        "schema_version": DASHBOARD_SCHEMA_VERSION,
        "generated_at": now.isoformat(timespec="seconds"),
        "metric_help": METRIC_HELP,
        "gpu_live": read_gpu_live(),
        "runs": [
            {
                "date": run.date,
                "release": run.release or None,
                "dataset": Path(
                    str((run.train or run.smoke or {}).get("config", {}).get("dataset_dir", ""))
                ).name
                or None,
                "train": _train_data(run.train) if run.train else None,
                "smoke": _train_data(run.smoke) if run.smoke else None,
                "progress": _progress_data(run.progress, now) if run.progress else None,
                "evaluation": _evaluation_data(run.evaluation) if run.evaluation else None,
                "benchmark": _evaluation_data(run.benchmark) if run.benchmark else None,
            }
            for run in reversed(runs)
        ],
    }


def _write_atomic(path: Path, text: str) -> None:
    # Ghi file tạm rồi thay, để trình duyệt đang tải lại không bắt gặp file ghi dở.
    partial = path.with_name(f".{path.name}.tmp")
    partial.write_text(text, encoding="utf-8")
    os.replace(partial, path)


def build(reports_dir: Path, output: Path, log_dir: Path | None, refresh_seconds: int | None) -> int:
    runs = collect_runs(reports_dir, log_dir)
    if not runs:
        return 0
    output.parent.mkdir(parents=True, exist_ok=True)
    now = datetime.now()
    _write_atomic(output, render(runs, refresh_seconds=refresh_seconds, now=now))
    data = json.dumps(dashboard_data(runs, now=now), ensure_ascii=False, indent=1)
    _write_atomic(output.with_name(DATA_FILE), data + "\n")
    return len(runs)


class _QuietHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, format: str, *args: Any) -> None:
        return


def serve(directory: Path, port: int) -> http.server.ThreadingHTTPServer:
    """Phục vụ thư mục trang qua localhost.

    Firefox cài bằng Snap/Flatpak không đọc được file:// ngoài thư mục home (báo "File not found"),
    nên trang được mở qua http thay vì mở thẳng file.
    """
    handler = functools.partial(_QuietHandler, directory=str(directory))
    try:
        server = http.server.ThreadingHTTPServer(("127.0.0.1", port), handler)
    except OSError:
        server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    return server


def main(argv: Sequence[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0] if __doc__ else None)
    parser.add_argument("--reports-dir", type=Path, default=DEFAULT_REPORTS)
    parser.add_argument("--output", type=Path, default=DEFAULT_OUTPUT)
    parser.add_argument(
        "--log-dir",
        type=Path,
        default=DEFAULT_LOG_DIR,
        help="thư mục chứa <ngày>-train.log để hiện tiến độ lần train đang chạy",
    )
    parser.add_argument("--no-log", action="store_true", help="bỏ qua log, chỉ dùng reports/")
    parser.add_argument(
        "--watch", type=int, metavar="GIÂY", help="dựng lại sau mỗi GIÂY giây; trang tự tải lại theo nhịp đó"
    )
    parser.add_argument(
        "--open", action="store_true", help="phục vụ trang qua localhost và mở trình duyệt; Ctrl+C để dừng"
    )
    parser.add_argument("--port", type=int, default=8765, help="cổng localhost cho --open/--watch")
    parser.add_argument(
        "--classic", action="store_true", help="mở trang HTML dự phòng thay vì app React đã build"
    )
    args = parser.parse_args(argv)
    log_dir = None if args.no_log else args.log_dir
    if args.watch is not None and args.watch < 5:
        parser.error("--watch cần ít nhất 5 giây")
    if not build(args.reports_dir, args.output, log_dir, args.watch):
        parser.error(f"no dated reports in {args.reports_dir}")
    print(f"HTML: {args.output}")
    if not (args.open or args.watch):
        return 0
    server = serve(args.output.parent.resolve(), args.port)
    root = f"http://127.0.0.1:{server.server_address[1]}"
    classic = f"{root}/{args.output.name}"
    app_ready = (args.output.parent / DASHBOARD_APP / "index.html").exists()
    url = f"{root}/{DASHBOARD_APP}/" if app_ready and not args.classic else classic
    print(f"Mở trang: {url}")
    if app_ready:
        print(f"Trang HTML dự phòng: {classic}")
    if args.watch:
        print(f"Dựng lại mỗi {args.watch} giây, trang tự tải lại. Nhấn Ctrl+C để dừng.")
    else:
        print("Nhấn Ctrl+C để dừng.")
    webbrowser.open(url)
    try:
        while True:
            time.sleep(args.watch or 3600)
            if args.watch:
                build(args.reports_dir, args.output, log_dir, args.watch)
    except KeyboardInterrupt:
        print()
    finally:
        server.shutdown()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
