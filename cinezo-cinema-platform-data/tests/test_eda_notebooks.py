"""Execute agent notebooks from a tiny local fixture release."""

import json
import os
import subprocess
from pathlib import Path

import pyarrow as pa  # type: ignore[import-untyped]
import pyarrow.parquet as pq  # type: ignore[import-untyped]


def test_source_notebooks_and_strip_configuration() -> None:
    root = Path(__file__).resolve().parents[1]
    for path in sorted((root / "notebooks").glob("*.ipynb")):
        source = json.loads(path.read_text())
        assert source["metadata"]["kernelspec"]["name"] == "cinezo-data"
        assert all(not cell.get("outputs") for cell in source["cells"])
        if path.name[:2] in {"04", "05", "06", "07"}:
            assert any("parameters" in cell.get("metadata", {}).get("tags", []) for cell in source["cells"])
    attributes = (root / ".gitattributes").read_text()
    hooks = (root.parent / ".pre-commit-config.yaml").read_text()
    assert "notebooks/*.ipynb filter=nbstripout" in attributes
    assert "reports/notebooks/*.ipynb -filter" in attributes
    assert "^cinezo-cinema-platform-data/notebooks/" in hooks


def test_agent_notebooks_execute_with_tables_and_figures(tmp_path: Path) -> None:
    root = Path(__file__).resolve().parents[1]
    release = tmp_path / "fixture-rc"
    (release / "customer").mkdir(parents=True)
    (release / "benchmark").mkdir()
    rows = [
        {
            "sample_id": f"fixture-{index}",
            "scenario_id": f"scenario-{index}",
            "agent": "customer",
            "split": split,
            "category": category,
            "data_origin": origin,
            "expected_behavior": "tool_calls",
            "messages": [{"role": "user", "content": query}],
            "tools": [{"name": "search_movies"}],
            "expected_calls": [{"name": "search_movies", "arguments": {}}],
            "qwen_tokens": 40 + index,
        }
        for index, (split, category, origin, query) in enumerate(
            [
                ("train", "single_tool", "cinezo_scenario", "Tìm phim A"),
                ("train", "single_tool", "llm_freeform", "Tìm phim B"),
                ("benchmark", "security", "human_written", "Không chia sẻ mật khẩu"),
            ]
        )
    ]
    files = []
    for path, selected in [
        ("customer/train.jsonl", rows[:2]),
        ("benchmark/security.jsonl", rows[2:]),
    ]:
        (release / path).write_text("".join(json.dumps(row, ensure_ascii=False) + "\n" for row in selected))
        files.append({"path": path, "record_count": len(selected)})
    (release / "manifest.json").write_text(
        json.dumps(
            {"dataset_version": "fixture-rc", "ratios": {"train_template_target": 0.25}, "files": files}
        )
    )
    xlam = tmp_path / "xlam.parquet"
    pq.write_table(
        pa.table(
            {
                "feature": [
                    json.dumps({"n_tools": 2, "n_expected_calls": 1, "query_chars": 12, "qwen_tokens": 55})
                ]
            }
        ),
        xlam,
    )
    env = os.environ.copy()
    env.update(
        {
            "HF_HUB_OFFLINE": "1",
            "JUPYTER_PATH": str(root / ".venv/share/jupyter"),
            "JUPYTER_CONFIG_DIR": str(tmp_path / "jupyter"),
            "IPYTHONDIR": str(tmp_path / "ipython"),
        }
    )
    for name in (
        "04_agent_dataset_overview",
        "05_agent_dataset_quality",
        "06_benchmark_composition",
        "07_xlam_vs_cinezo",
    ):
        output = tmp_path / f"{name}.ipynb"
        command = [str(root / ".venv/bin/papermill"), "-k", "python3", "-p", "release", str(release)]
        if name == "07_xlam_vs_cinezo":
            command += ["-p", "xlam_path", str(xlam)]
        command += [str(root / "notebooks" / f"{name}.ipynb"), str(output)]
        subprocess.run(command, check=True, cwd=root, env=env, capture_output=True, text=True)
        executed = json.loads(output.read_text())
        outputs = [item for cell in executed["cells"] for item in cell.get("outputs", [])]
        assert any("image/png" in item.get("data", {}) for item in outputs), name
        assert not any(item.get("output_type") == "error" for item in outputs), name
