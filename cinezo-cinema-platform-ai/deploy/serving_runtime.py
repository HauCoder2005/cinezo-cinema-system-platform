"""Shared, offline artifact checks for Modal and the local GPU container."""

import hashlib
import json
import os
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def sha256(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as stream:
        for block in iter(lambda: stream.read(1024 * 1024), b""):
            digest.update(block)
    return digest.hexdigest()


def configure() -> None:
    release = json.loads((ROOT / "deploy/2026-12-18-release-rc9.json").read_text())
    contract = Path(
        os.environ.get(
            "CINEZO_ASSISTANT_SERVING_CONTRACT",
            str(ROOT / "configs/serving/2026-12-18-rc9-serving-contract.json"),
        )
    )
    if sha256(contract) != release["serving_contract_sha256"]:
        raise RuntimeError("Serving contract differs from release manifest")
    if sha256(ROOT / "uv.lock") != release["uv_lock_sha256"]:
        raise RuntimeError("uv.lock differs from release manifest")
    for relative, expected in release["source_sha256"].items():
        if sha256(ROOT / relative) != expected:
            raise RuntimeError("Serving source differs from release: " + relative)
    adapter = Path(os.environ.get("CINEZO_ASSISTANT_ADAPTER_DIR", "/models/adapters/checkpoint-145"))
    for name, expected in release["adapter_files"].items():
        if sha256(adapter / name) != expected:
            raise RuntimeError("Adapter differs from release: " + name)
    revision = release["base_revision"]
    if len(revision) != 40 or any(c not in "0123456789abcdef" for c in revision):
        raise RuntimeError("Base revision has not been verified")
    base = (
        Path(os.environ.get("HF_HOME", "/models/huggingface"))
        / f"hub/models--Qwen--Qwen3.5-4B/snapshots/{revision}"
    )
    if not (base / "config.json").is_file():
        raise RuntimeError("Pinned base revision is missing from the mounted HF cache")
    configured = os.environ.get("CINEZO_ASSISTANT_BASE_MODEL", release["base_model"])
    if configured not in {release["base_model"], str(base)}:
        raise RuntimeError("Base model differs from release")
    os.environ["CINEZO_ASSISTANT_BASE_MODEL"] = str(base)
    os.environ["CINEZO_ASSISTANT_SERVING_CONTRACT"] = str(contract)
    os.environ["HF_HUB_OFFLINE"] = "1"
    os.environ["TRANSFORMERS_OFFLINE"] = "1"


def main() -> None:
    import sys

    configure()
    os.execv(
        sys.executable,
        [
            sys.executable,
            "-m",
            "uvicorn",
            "cinezo_ai.assistant.app:app",
            "--host",
            "0.0.0.0",
            "--port",
            os.environ.get("CINEZO_ASSISTANT_PORT", "8090"),
            "--workers",
            "1",
        ],
    )


if __name__ == "__main__":
    main()
