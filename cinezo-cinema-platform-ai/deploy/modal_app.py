"""Prepared deployment only. Importing this file must not deploy or upload artifacts."""

import json
from pathlib import Path

import modal

ROOT = (
    Path(__file__).resolve().parents[1]
    if modal.is_local()
    else Path("/app/cinezo-cinema-platform-ai")
)
RELEASE = json.loads((ROOT / "deploy/2026-12-18-release-rc9.json").read_text())
BASE_REVISION = RELEASE["base_revision"]
app = modal.App("cinezo-assistant-rc9")
adapters = modal.Volume.from_name("cinezo-adapters")


def download_base() -> None:
    from huggingface_hub import snapshot_download

    snapshot_download("Qwen/Qwen3.5-4B", revision=BASE_REVISION, cache_dir="/models/huggingface/hub")


image = (
    modal.Image.debian_slim(python_version="3.12")
    .apt_install("libgomp1", "ca-certificates", "gcc", "libc6-dev")
    .pip_install("uv==0.13.13")
    .env(
        {
            "UV_PYTHON_DOWNLOADS": "never",
            "PYTHONPATH": "/app/cinezo-cinema-platform-ai/src",
            "HF_HOME": "/models/huggingface",
            "CINEZO_ASSISTANT_ADAPTER_DIR": "/models/adapters/checkpoint-145",
            "CINEZO_ASSISTANT_PRECISION": "qlora",
            "CINEZO_ASSISTANT_TRACE_CONTENT": "false",
            "CINEZO_ASSISTANT_TRACE_DIR": "/tmp/cinezo-assistant-traces",
        }
    )
    .workdir("/app/cinezo-cinema-platform-ai")
    .add_local_file(ROOT / "pyproject.toml", "/app/cinezo-cinema-platform-ai/pyproject.toml", copy=True)
    .add_local_file(ROOT / "uv.lock", "/app/cinezo-cinema-platform-ai/uv.lock", copy=True)
    .run_commands(
        "uv export --frozen --no-default-groups --group serve --no-emit-project --emit-index-url --no-emit-package triton "
        "--output-file /tmp/serve-requirements.txt",
        "uv pip install --system --index-strategy unsafe-best-match -r /tmp/serve-requirements.txt",
    )
    .add_local_dir(
        ROOT / "src", "/app/cinezo-cinema-platform-ai/src", copy=True, ignore=["**/__pycache__/**"]
    )
    .add_local_dir(ROOT / "configs", "/app/cinezo-cinema-platform-ai/configs", copy=True)
    .add_local_dir(
        ROOT / "deploy", "/app/cinezo-cinema-platform-ai/deploy", copy=True, ignore=["**/__pycache__/**"]
    )
    .run_function(download_base)
)


@app.function(
    image=image,
    gpu="L4",
    max_containers=1,
    min_containers=0,
    scaledown_window=120,
    timeout=180,
    secrets=[modal.Secret.from_name("cinezo-assistant")],
    volumes={"/models/adapters": adapters},
)
@modal.asgi_app()
def web():
    import os
    import sys

    sys.path.insert(0, "/app/cinezo-cinema-platform-ai/deploy")
    from serving_runtime import configure

    configure()
    os.environ["CINEZO_ASSISTANT_TRACE_CONTENT"] = "false"
    os.environ.setdefault("CINEZO_ASSISTANT_PRECISION", "qlora")
    from cinezo_ai.assistant.app import create_app

    return create_app()
