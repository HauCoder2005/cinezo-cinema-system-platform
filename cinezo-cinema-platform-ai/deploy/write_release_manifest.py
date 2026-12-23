"""Record local release evidence without reading credentials or deploying anything."""

import hashlib
import json
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
CONTRACT = ROOT / "configs/serving/2026-12-18-rc9-serving-contract.json"
RELEASE = ROOT / "deploy/2026-12-18-release-rc9.json"
UNKNOWN = "chưa xác minh"


def sha256(path: Path) -> str:
    try:
        digest = hashlib.sha256()
        with path.open("rb") as stream:
            for block in iter(lambda: stream.read(1024 * 1024), b""):
                digest.update(block)
        return digest.hexdigest()
    except OSError:
        return UNKNOWN


def generate(adapter: Path, cache: Path) -> dict:
    ref = cache / "hub/models--Qwen--Qwen3.5-4B/refs/main"
    try:
        revision = ref.read_text().strip()
    except OSError:
        revision = UNKNOWN
    try:
        commit = subprocess.run(["git", "rev-parse", "HEAD"], cwd=ROOT, capture_output=True, text=True)
        git_commit = commit.stdout.strip() if commit.returncode == 0 else UNKNOWN
    except OSError:
        git_commit = UNKNOWN
    files = [
        ROOT / "pyproject.toml",
        ROOT / "uv.lock",
        *sorted((ROOT / "src").rglob("*.py")),
        *(
            ROOT / "configs" / name
            for name in ("reply_templates.yaml", "dialogue_intents.yaml", "business_routing.yaml")
        ),
        *sorted((ROOT / "configs/serving").glob("*.json")),
        *sorted((ROOT / "deploy").glob("*.py")),
    ]
    return dict(
        base_model="Qwen/Qwen3.5-4B",
        base_revision=revision,
        adapter_files={
            name: sha256(adapter / name) for name in ("adapter_model.safetensors", "adapter_config.json")
        },
        serving_contract_sha256=sha256(CONTRACT),
        uv_lock_sha256=sha256(ROOT / "uv.lock"),
        git_commit=git_commit,
        source_sha256={str(path.relative_to(ROOT)): sha256(path) for path in files},
        generation=dict(do_sample=False, max_new_tokens=256, enable_thinking=False),
        environments={
            "modal": dict(gpu="L4", precision="qlora", status="chưa triển khai/chưa xác minh"),
            "local": dict(gpu="RTX 5050", precision="qlora", status="chưa xác minh Docker/GPU"),
        },
    )


def main() -> None:
    import argparse

    parser = argparse.ArgumentParser()
    parser.add_argument(
        "--adapter",
        type=Path,
        default=Path.home() / "cinezo-models/2026-12-15-qwen35-4b-first-turn-lora/checkpoint-145",
    )
    parser.add_argument("--cache", type=Path, default=Path.home() / ".cache/huggingface")
    args = parser.parse_args()
    data = generate(args.adapter, args.cache)
    RELEASE.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n")
    lines = [
        "# Bản kê RC9 — 18/12/2026",
        "",
        "Tạo từ dữ liệu local, không phải bằng chứng triển khai.",
        "",
        "Working tree chưa được commit; dùng source_sha256 trong JSON để đối chiếu phần code thực tế.",
        "",
        "```json",
        json.dumps(data, ensure_ascii=False, indent=2),
        "```",
        "",
        "Image nền python:3.12-slim-bookworm và uv:0.13.13; digest image: chưa xác minh.",
        "Modal: code đã chuẩn bị, chưa chạy deploy hoặc xác minh endpoint. "
        "Local: chưa build/chạy GPU trong sandbox.",
    ]
    (ROOT / "docs/2026-12-18-release-rc9.md").write_text("\n".join(lines) + "\n")


if __name__ == "__main__":
    main()
