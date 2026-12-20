import hashlib
import importlib.util
import json
import os
import sys
from unittest.mock import patch

import pytest

from cinezo_ai.assistant.settings import ROOT


def test_release_manifest_includes_updated_gpu_entrypoint():
    release = json.loads((ROOT / "deploy/2026-12-18-release-rc9.json").read_text())
    path = ROOT / "deploy/serving_runtime.py"
    assert (
        release["source_sha256"]["deploy/serving_runtime.py"] == hashlib.sha256(path.read_bytes()).hexdigest()
    )


@pytest.mark.parametrize("port", [None, "8000"])
def test_gpu_entrypoint_preserves_artifact_checks_and_accepts_production_port(port):
    spec = importlib.util.spec_from_file_location("home_runtime", ROOT / "deploy/serving_runtime.py")
    runtime = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(runtime)
    calls = []
    expected = "8090" if port is None else port

    class Executed(Exception):
        pass

    def execute(executable, args):
        calls.append("exec")
        assert executable == sys.executable
        assert args[args.index("--port") + 1] == expected
        assert "cinezo_ai.assistant.app:app" in args
        raise Executed

    with patch.dict(os.environ):
        if port is None:
            os.environ.pop("CINEZO_ASSISTANT_PORT", None)
        else:
            os.environ["CINEZO_ASSISTANT_PORT"] = port
        with (
            patch.object(runtime, "configure", side_effect=lambda: calls.append("configure")),
            patch("os.execv", side_effect=execute),
            pytest.raises(Executed),
        ):
            runtime.main()
        assert calls == ["configure", "exec"]
        with (
            patch.object(runtime, "configure", side_effect=RuntimeError("artifact check")),
            patch("os.execv") as start,
            pytest.raises(RuntimeError, match="artifact check"),
        ):
            runtime.main()
        start.assert_not_called()
