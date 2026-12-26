import importlib.util
import json
import os
import sys
from pathlib import Path
from types import SimpleNamespace

import pytest
from test_2026_12_15_assistant_service import service

from cinezo_ai.assistant import prompt
from cinezo_ai.assistant.app import create_app
from cinezo_ai.assistant.settings import DATA, ROOT
from cinezo_ai.assistant.tools import Context


def module(name):
    spec = importlib.util.spec_from_file_location(name, ROOT / f"deploy/{name}.py")
    result = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(result)
    return result


def test_contract_only_contains_tools_and_templates_and_matches_rc9():
    contract = prompt.contract()
    assert set(contract) == {"format_version", "tools", "templates"}
    for agent in ("customer", "business"):
        path = DATA / f"datasets/training/2026-12-15-rc9-first-turn/{agent}/train.jsonl"
        if not path.is_file():
            pytest.skip("RC9 dataset not installed")
        with path.open() as stream:
            row = json.loads(next(stream))
        assert prompt.tools(agent) == row["tools"]
        assert "messages" not in contract


def test_health_and_warmup_require_token_and_do_not_run_model(tmp_path):
    assistant = service(tmp_path, [])
    app = create_app(assistant)

    from fastapi import HTTPException

    for path in ("/health", "/warmup"):
        route = next(route for route in app.routes if route.path == path)
        assert route.dependant.dependencies
        authorize = route.dependant.dependencies[0].call
        for token in ("", "bad"):
            with pytest.raises(HTTPException) as error:
                authorize(token)
            assert error.value.status_code == 401
        authorize("internal-credential")
        assert route.endpoint()["loaded"]
    assert not assistant.model.history


def test_modal_trace_has_no_chat_content(tmp_path):
    assistant = service(tmp_path, [])
    assistant.settings.trace_content = False
    assistant.chat("tôi tên gì", Context("CLIENT", True, "secret", display_name="Tên riêng"))
    trace = json.loads(next(tmp_path.glob("*.jsonl")).read_text())
    for key in (
        "messages",
        "question",
        "original_question",
        "reply",
        "calls",
        "guards",
        "results",
        "branch_id",
    ):
        assert key not in trace
    assert "Tên riêng" not in json.dumps(trace, ensure_ascii=False)
    assert trace["steps"] == 0


def test_offline_runtime_checks_pinned_artifacts_and_rejects_tamper(tmp_path, monkeypatch):
    runtime = module("serving_runtime")
    monkeypatch.setattr(runtime, "ROOT", tmp_path)
    (tmp_path / "deploy").mkdir()
    contract = tmp_path / "contract.json"
    contract.write_text("{}")
    (tmp_path / "uv.lock").write_text("locked")
    adapter = tmp_path / "adapter"
    adapter.mkdir()
    for name in ("adapter_config.json", "adapter_model.safetensors"):
        (adapter / name).write_text(name)
    revision = "a" * 40
    cache = tmp_path / "cache"
    base = cache / f"hub/models--Qwen--Qwen3.5-4B/snapshots/{revision}"
    base.mkdir(parents=True)
    (base / "config.json").write_text("{}")
    release = dict(
        base_model="Qwen/Qwen3.5-4B",
        base_revision=revision,
        source_sha256={},
        serving_contract_sha256=runtime.sha256(contract),
        uv_lock_sha256=runtime.sha256(tmp_path / "uv.lock"),
        adapter_files={p.name: runtime.sha256(p) for p in adapter.iterdir()},
    )
    (tmp_path / "deploy/2026-12-18-release-rc9.json").write_text(json.dumps(release))
    monkeypatch.setenv("CINEZO_ASSISTANT_SERVING_CONTRACT", str(contract))
    monkeypatch.setenv("CINEZO_ASSISTANT_ADAPTER_DIR", str(adapter))
    monkeypatch.setenv("HF_HOME", str(cache))
    monkeypatch.delenv("CINEZO_ASSISTANT_BASE_MODEL", raising=False)
    runtime.configure()
    assert os.environ["CINEZO_ASSISTANT_BASE_MODEL"] == str(base)
    assert os.environ["HF_HUB_OFFLINE"] == "1"
    (adapter / "adapter_config.json").write_text("tampered")
    with pytest.raises(RuntimeError, match="Adapter differs"):
        runtime.configure()


@pytest.mark.parametrize("precision", [None, "qlora", "bf16"])
@pytest.mark.parametrize("local", [True, False], ids=["local", "remote"])
def test_modal_declaration_without_sdk_network_or_deploy(monkeypatch, precision, local):
    calls = {}
    image_root = Path("/app/cinezo-cinema-platform-ai")
    if not local:
        release = (ROOT / "deploy/2026-12-18-release-rc9.json").read_text()
        original_read_text = Path.read_text

        def read_text(path, *args, **kwargs):
            if path == image_root / "deploy/2026-12-18-release-rc9.json":
                return release
            return original_read_text(path, *args, **kwargs)

        monkeypatch.setattr(Path, "read_text", read_text)

    class Image:
        @classmethod
        def debian_slim(cls, **kwargs):
            return cls()

        def __getattr__(self, name):
            def chain(*args, **kwargs):
                calls.setdefault(name, []).append((args, kwargs))
                return self

            return chain

    class App:
        def __init__(self, name):
            pass

        def function(self, **kwargs):
            calls["function"] = kwargs
            return lambda fn: fn

    fake = SimpleNamespace(
        App=App,
        Image=Image,
        Volume=SimpleNamespace(from_name=lambda name: name),
        Secret=SimpleNamespace(from_name=lambda name: name),
        asgi_app=lambda: lambda fn: fn,
        is_local=lambda: local,
    )
    monkeypatch.setitem(sys.modules, "modal", fake)
    deployment = module("modal_app")
    expected_root = ROOT if local else image_root
    assert expected_root == deployment.ROOT
    args = calls["function"]
    assert (
        args["gpu"],
        args["min_containers"],
        args["max_containers"],
        args["scaledown_window"],
        args["timeout"],
    ) == ("L4", 0, 1, 120, 180)
    assert args["secrets"] == ["cinezo-assistant"]
    assert args["volumes"] == {"/models/adapters": "cinezo-adapters"}
    install, _ = calls["run_commands"][0]
    assert install == (
        "uv export --frozen --no-default-groups --group serve --no-emit-project "
        "--emit-index-url --no-emit-package triton --output-file /tmp/serve-requirements.txt",
        "uv pip install --system --index-strategy unsafe-best-match -r /tmp/serve-requirements.txt",
    )
    image_env = calls["env"][0][0][0]
    assert image_env["CINEZO_ASSISTANT_PRECISION"] == "qlora"
    monkeypatch.setenv("CINEZO_ASSISTANT_PRECISION", image_env["CINEZO_ASSISTANT_PRECISION"])
    if precision is None:
        monkeypatch.delenv("CINEZO_ASSISTANT_PRECISION", raising=False)
    else:
        monkeypatch.setenv("CINEZO_ASSISTANT_PRECISION", precision)
    monkeypatch.setitem(sys.modules, "serving_runtime", SimpleNamespace(configure=lambda: None))
    monkeypatch.setattr(sys, "path", sys.path.copy())
    from cinezo_ai.assistant import app
    from cinezo_ai.assistant.settings import Settings

    monkeypatch.setattr(app, "create_app", lambda: Settings(internal_token="test"))
    settings = deployment.web()
    assert settings.precision == (precision or "qlora")


def test_release_generator_marks_missing_model_files_unverified(tmp_path):
    writer = module("write_release_manifest")
    data = writer.generate(tmp_path / "missing-adapter", tmp_path / "missing-cache")
    assert data["base_revision"] == "chưa xác minh"
    assert set(data["adapter_files"].values()) == {"chưa xác minh"}
    assert data["environments"]["modal"]["gpu"] == "L4"
    assert data["environments"]["modal"]["precision"] == "qlora"
    assert data["environments"]["local"]["gpu"] == "RTX 5050"
