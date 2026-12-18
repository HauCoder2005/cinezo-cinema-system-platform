import json
import subprocess
from pathlib import Path
from typing import Any

import pytest

import cinezo_ai.report_html as report_html_mod
from cinezo_ai.report_html import (
    DASHBOARD_SCHEMA_VERSION,
    collect_runs,
    dashboard_data,
    main,
    parse_eval_markdown,
    parse_train_log,
    read_gpu_live,
    render,
)

OLD_FORMAT = """# Đánh giá

| Agent | Nhóm | Model | Mẫu | Hành vi | Tập tool | Đối số | Intent | F1 slot |
|---|---|---|---:|---:|---:|---:|---:|---:|
| customer | Tất cả | Base | 57 | 61.4% (n=57) | 81.1% (n=37) | 70.3% (n=37) | 0.0% (n=20) | 0.0% (n=7) |
| customer | Tất cả | LoRA | 57 | 93.0% (n=57) | 81.1% (n=37) | 75.7% (n=37) | 35.0% (n=20) | 9.5% (n=7) |
| customer | unproven_dependency | Base | 0 | — | — | — | — | — |

## Lỗi tiêu biểu

| Sample ID | Agent | Kỳ vọng | Base | LoRA |
|---|---|---|---|---|
| `a.001` | customer | search_movies | invalid (behavior) | search_movies &#124; x |
"""

NEW_FORMAT = "\n".join(
    [
        "| Agent | Nhóm | Model | Mẫu | Hành vi | Tập tool | Đối số | Partial progress "
        "| Lý do từ chối | F1 slot |",
        "|---|---|---|---:|---:|---:|---:|---:|---:|---:|",
        "| business | Tất cả | Base | 50 | 48.0% (n=50) | 76.9% (n=26) | 0.0% (n=26) | 5.0% (n=26) | — "
        "| 0.0% (n=11) |",
        "| business | Tất cả | LoRA | 50 | 74.0% (n=50) | 84.6% (n=26) | 60.0% (n=26) | 70.0% (n=26) "
        "| 75.0% (n=13) | 42.4% (n=11) |",
    ]
)


def _train(epochs: list[tuple[float, float, float]], smoke: bool = False) -> dict[str, object]:
    history: list[dict[str, float]] = []
    for epoch, loss, eval_loss in epochs:
        history.append({"loss": loss, "learning_rate": 1e-4, "epoch": epoch})
        history.append({"eval_loss": eval_loss, "epoch": epoch})
    return {
        "config": {"epochs": len(epochs), "lora_r": 16, "lora_alpha": 32, "dataset_dir": "/x/2026-12-12-rc6"},
        "gpu": {"name": "GPU", "vram_bytes": 8 * 1024**3, "peak_allocated_bytes": 4 * 1024**3},
        "trainable_parameters": 32_000_000,
        "smoke": smoke,
        "max_steps": 10 if smoke else -1,
        "sample_counts": {"train": 10, "validation": 2},
        "elapsed_seconds": 7_300,
        "best_eval_loss": min(item[2] for item in epochs),
        "epoch_losses": history,
    }


def test_parses_both_report_formats(tmp_path: Path) -> None:
    old = tmp_path / "old.md"
    old.write_text(OLD_FORMAT, encoding="utf-8")
    report = parse_eval_markdown(old)
    assert report.metric_names == ["Hành vi", "Tập tool", "Đối số", "Intent", "F1 slot"]
    lora = next(row for row in report.rows if row.model == "LoRA")
    assert lora.metrics["Hành vi"] is not None and lora.metrics["Hành vi"].percent == 93.0
    assert lora.metrics["F1 slot"] is not None and lora.metrics["F1 slot"].n == 7
    assert all(value is None for value in report.rows[2].metrics.values())
    assert report.error_headers[0] == "Sample ID" and len(report.errors) == 1

    new = tmp_path / "new.md"
    new.write_text(NEW_FORMAT, encoding="utf-8")
    assert "Partial progress" in parse_eval_markdown(new).metric_names
    assert parse_eval_markdown(new).rows[0].metrics["Lý do từ chối"] is None


def test_rejects_report_without_summary(tmp_path: Path) -> None:
    path = tmp_path / "empty.md"
    path.write_text("# nothing\n", encoding="utf-8")
    with pytest.raises(ValueError, match="no summary table"):
        parse_eval_markdown(path)


def test_groups_by_date_and_renders_comparison(tmp_path: Path) -> None:
    (tmp_path / "2026-12-12-first-turn-eval.md").write_text(OLD_FORMAT, encoding="utf-8")
    (tmp_path / "2026-12-12-train-run.json").write_text(
        json.dumps(_train([(1, 0.08, 0.09), (2, 0.006, 0.062), (3, 0.002, 0.07)])), encoding="utf-8"
    )
    (tmp_path / "2026-12-13-train-run-smoke.json").write_text(
        json.dumps(_train([(0.5, 0.1, 0.12)], smoke=True)), encoding="utf-8"
    )
    (tmp_path / "2026-12-13-first-turn-eval.md").write_text(
        NEW_FORMAT.replace("business", "customer"), encoding="utf-8"
    )
    (tmp_path / "notes.txt").write_text("ignored", encoding="utf-8")
    runs = collect_runs(tmp_path)
    assert [run.date for run in runs] == ["2026-12-12", "2026-12-13"]
    assert runs[0].train is not None and runs[1].smoke is not None and runs[1].train is None

    page = render(runs)
    assert page.startswith("<!DOCTYPE html>")
    assert "So sánh các lần chạy" in page and "checkpoint được giữ" in page
    assert "dấu hiệu bắt đầu học thuộc" in page
    assert "<code>a.001</code>" in page and "search_movies | x" in page
    visible = page.split("</style>")[1].split("<script>")[0]
    assert "NaN" not in visible and "inf" not in visible

    assert "font-family:'Be Vietnam Pro'" in page and "fonts.googleapis" not in page

    output = tmp_path / "html" / "index.html"
    assert main(["--reports-dir", str(tmp_path), "--output", str(output), "--no-log"]) == 0
    assert output.read_text(encoding="utf-8").startswith("<!DOCTYPE html>")
    data = json.loads((tmp_path / "html" / "dashboard.json").read_text(encoding="utf-8"))
    assert data["schema_version"] == DASHBOARD_SCHEMA_VERSION and [run["date"] for run in data["runs"]] == [
        "2026-12-13",
        "2026-12-12",
    ]


def test_dashboard_data_shape(tmp_path: Path) -> None:
    (tmp_path / "2026-12-12-first-turn-eval.md").write_text(OLD_FORMAT, encoding="utf-8")
    (tmp_path / "2026-12-12-train-run.json").write_text(
        json.dumps(_train([(1, 0.08, 0.09), (2, 0.006, 0.062)])), encoding="utf-8"
    )
    data = dashboard_data(collect_runs(tmp_path))
    run = data["runs"][0]
    assert run["release"] == "RC6" and run["progress"] is None and run["smoke"] is None
    assert run["train"]["best_epoch"] == 2.0
    assert run["train"]["losses"][1] == {"epoch": 2.0, "train_loss": 0.006, "eval_loss": 0.062}
    customer = run["evaluation"]["agents"][0]
    assert customer["label"] == "Trợ lý khách hàng" and customer["samples"] == 57
    assert customer["metrics"][0] == {
        "name": "Hành vi",
        "base": {"percent": 61.4, "n": 57},
        "lora": {"percent": 93.0, "n": 57},
    }
    errors = run["evaluation"]["errors"]
    assert errors["headers"][3] == "Model gốc"
    assert errors["rows"][0][0] == {"text": "a.001", "tags": []}
    assert errors["rows"][0][3] == {"text": "invalid", "tags": ["hành vi"]}
    json.dumps(data)  # phải tuần tự hóa được


def test_dashboard_data_includes_benchmark_separately(tmp_path: Path) -> None:
    (tmp_path / "2026-12-15-first-turn-eval.md").write_text(NEW_FORMAT, encoding="utf-8")
    (tmp_path / "2026-12-15-benchmark-eval.md").write_text(OLD_FORMAT, encoding="utf-8")

    run = dashboard_data(collect_runs(tmp_path))["runs"][0]

    assert run["evaluation"]["file"] == "2026-12-15-first-turn-eval.md"
    assert run["benchmark"]["file"] == "2026-12-15-benchmark-eval.md"
    assert (
        run["evaluation"]["agents"][0]["metrics"][0]["lora"]["percent"]
        != run["benchmark"]["agents"][0]["metrics"][0]["lora"]["percent"]
    )


TRAIN_LOG = (
    "customer/train: 787 samples\n"
    "Fetching 21 files: 100%|██████████| 21/21 [00:00<00:00, 1110.67it/s]\n"
    "Loading weights:  50%|█████     | 213/426 [00:03<00:03, 60.00it/s]\n"
    "  0%|          | 0/236 [00:00<?, ?it/s]\r"
    "  1%|          | 1/236 [00:41<2:41:00, 41.10s/it]\r"
    " 50%|█████     | 118/236 [1:21:00<1:21:00, 41.20s/it]"
    "{'loss': '0.0812', 'grad_norm': '1.0', 'learning_rate': '0.00015', 'epoch': '1'}\n"
    " 10%|█         | 8/78 [00:06<00:52, 1.30it/s]\r"
)


def test_reads_progress_from_train_log(tmp_path: Path) -> None:
    log = tmp_path / "2026-12-13-train.log"
    log.write_text(TRAIN_LOG, encoding="utf-8")
    progress = parse_train_log(log)
    assert progress is not None
    assert (progress.step, progress.total) == (118, 236)
    assert progress.remaining_seconds == 81 * 60 and progress.seconds_per_step == pytest.approx(41.2)
    assert progress.train_losses == [(1.0, 0.0812)] and progress.eval_losses == []
    assert progress.evaluating == (8, 78)
    assert progress.alive is None
    (tmp_path / "2026-12-13-train.pid").write_text("999999999", encoding="utf-8")
    assert parse_train_log(log) is not None and parse_train_log(log).alive is None  # type: ignore[union-attr]

    reports = tmp_path / "reports"
    reports.mkdir()
    (reports / "2026-12-13-train-run-smoke.json").write_text(
        json.dumps(_train([(0.5, 0.1, 0.12)], smoke=True)), encoding="utf-8"
    )
    runs = collect_runs(reports, tmp_path)
    assert runs[0].progress is not None and runs[0].train is None
    page = render(runs)
    assert "118" in page and "/ 236 bước" in page and "Đang chấm validation" in page
    live = dashboard_data(runs)["runs"][0]["progress"]
    assert live["step"] == 118 and live["evaluating"] == {"done": 8, "total": 78}
    assert live["losses"] == [{"epoch": 1.0, "train_loss": 0.0812, "eval_loss": None}]


def test_gpu_live_reads_nvidia_smi(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    captured: dict[str, Any] = {}

    def fake_run(cmd: tuple[str, ...], **kwargs: Any) -> subprocess.CompletedProcess[str]:
        captured["cmd"] = cmd
        captured["kwargs"] = kwargs
        return subprocess.CompletedProcess(cmd, 0, stdout="68, 4612, 8151, 64\n", stderr="")

    monkeypatch.setattr(report_html_mod.subprocess, "run", fake_run)
    data = dashboard_data(collect_runs(tmp_path))
    assert data["schema_version"] == 3
    assert data["gpu_live"] == {
        "utilization_percent": 68,
        "memory_used_mib": 4612,
        "memory_total_mib": 8151,
        "temperature_c": 64,
    }
    assert captured["cmd"] == (
        "nvidia-smi",
        "--query-gpu=utilization.gpu,memory.used,memory.total,temperature.gpu",
        "--format=csv,noheader,nounits",
    )
    assert captured["kwargs"]["timeout"] == 3
    json.dumps(data)


@pytest.mark.parametrize(
    "outcome",
    [
        FileNotFoundError("nvidia-smi not found"),
        subprocess.TimeoutExpired(cmd="nvidia-smi", timeout=3),
        subprocess.CalledProcessError(returncode=1, cmd="nvidia-smi"),
        subprocess.CompletedProcess(("nvidia-smi",), 0, stdout="N/A, N/A, N/A, N/A\n", stderr=""),
        subprocess.CompletedProcess(("nvidia-smi",), 0, stdout="", stderr=""),
    ],
)
def test_gpu_live_returns_none_when_unavailable_or_failed(
    tmp_path: Path,
    monkeypatch: pytest.MonkeyPatch,
    outcome: Exception | subprocess.CompletedProcess[str],
) -> None:
    def fake_run(*_args: Any, **_kwargs: Any) -> subprocess.CompletedProcess[str]:
        if isinstance(outcome, Exception):
            raise outcome
        return outcome

    monkeypatch.setattr(report_html_mod.subprocess, "run", fake_run)
    assert read_gpu_live() is None
    data = dashboard_data(collect_runs(tmp_path))
    assert data["gpu_live"] is None
    json.dumps(data)
