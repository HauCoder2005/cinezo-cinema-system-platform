import json
import os
import subprocess
import tempfile
import textwrap
import unittest
from pathlib import Path
from unittest.mock import patch

import test_2026_12_18_deploy as existing

NEW, OLD, ROOT, deploy = existing.NEW, existing.OLD, existing.ROOT, existing.deploy


class PlatformTest(unittest.TestCase):
    def test_host_architectures_and_explicit_override(self):
        for machine, override, expected in (
            ("x86_64", "", "linux/amd64"),
            ("aarch64", "", "linux/arm64"),
            ("unknown", "linux/arm64", "linux/arm64"),
            ("unknown", "amd64", "linux/amd64"),
        ):
            with (
                self.subTest(machine=machine, override=override),
                patch.object(deploy.platform, "machine", return_value=machine),
                patch.dict(os.environ, {"CINEZO_PLATFORM": override}),
            ):
                self.assertEqual(deploy.required_platform(), expected)
        for machine, override in (("riscv64", ""), ("x86_64", "windows/amd64")):
            with (
                patch.object(deploy.platform, "machine", return_value=machine),
                patch.dict(os.environ, {"CINEZO_PLATFORM": override}),
                self.assertRaisesRegex(deploy.DeployError, "CINEZO_PLATFORM"),
            ):
                deploy.required_platform()

    def test_registry_accepts_both_native_architectures_and_names_missing_platform(
        self,
    ):
        repositories = {name: f"ghcr.io/test/cinezo-{name}" for name in deploy.APPS}
        with tempfile.TemporaryDirectory() as directory:
            app = deploy.Deployment(Path(directory))
            for required in ("amd64", "arm64"):
                for available in (("amd64", "arm64"), ("unknown",)):
                    manifest = json.dumps(
                        {
                            "annotations": {
                                "org.opencontainers.image.revision": "a" * 40
                            },
                            "manifests": [
                                {"platform": {"os": "linux", "architecture": arch}}
                                for arch in available
                            ],
                        }
                    )
                    with (
                        self.subTest(required=required, available=available),
                        patch.dict(
                            os.environ, {"CINEZO_PLATFORM": "linux/" + required}
                        ),
                        patch.object(
                            deploy,
                            "run",
                            side_effect=[
                                "Digest: sha256:" + "2" * 64,
                                manifest,
                                "Digest: sha256:" + "2" * 64,
                                manifest,
                            ],
                        ),
                    ):
                        if required in available:
                            self.assertEqual(app.resolve(repositories, "main"), NEW)
                        else:
                            with self.assertRaisesRegex(
                                deploy.DeployError, "linux/" + required
                            ):
                                app.resolve(repositories, "main")


class HomeDeploymentTest(unittest.TestCase):
    def test_optional_assistant_is_offline_internal_and_shares_credentials(self):
        config = existing.ComposeTest().config(
            profiles="ai-local", env_file=ROOT / ".env.prod.example"
        )
        assistant = config["services"]["assistant"]
        self.assertEqual(assistant["image"], "cinezo-assistant-gpu:local")
        self.assertEqual(assistant["pull_policy"], "never")
        self.assertNotIn("build", assistant)
        self.assertFalse(assistant.get("ports"))
        self.assertEqual(set(assistant["networks"]), {"application"})
        self.assertTrue(config["networks"]["application"]["internal"])
        self.assertEqual(int(assistant["mem_limit"]), 8 * 1024**3)
        self.assertEqual(
            assistant["deploy"]["resources"]["reservations"]["devices"],
            [{"driver": "nvidia", "count": 1, "capabilities": ["gpu"]}],
        )
        environment = assistant["environment"]
        self.assertEqual(environment["HF_HUB_OFFLINE"], "1")
        self.assertEqual(environment["CINEZO_ASSISTANT_PRECISION"], "qlora")
        self.assertEqual(environment["CINEZO_ASSISTANT_PORT"], "8000")
        self.assertEqual(
            environment["CINEZO_ASSISTANT_BACKEND_URL"], "http://backend:8080"
        )
        self.assertEqual(
            environment["CINEZO_ASSISTANT_INTERNAL_TOKEN"],
            config["services"]["backend"]["environment"][
                "CINEZO_ASSISTANT_INTERNAL_TOKEN"
            ],
        )
        for target in ("/models/huggingface", "/models/adapters"):
            volume = next(v for v in assistant["volumes"] if v["target"] == target)
            self.assertTrue(volume["read_only"])
            # Older Compose omits create_host_path when it is false (the long-syntax default).
            self.assertFalse(volume.get("bind", {}).get("create_host_path", False))
        self.assertIn("8000/health", assistant["healthcheck"]["test"][-1])

    def test_profile_from_env_file_is_seen_by_pull_engine(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            (root / "compose.prod.yaml").write_text(
                (ROOT / "compose.prod.yaml").read_text()
            )
            (root / ".env.prod").write_text(
                "COMPOSE_PROFILES=ai-local\n"
                + "\n".join(
                    f"{key}=validation-only"
                    for key in (
                        "POSTGRES_PASSWORD",
                        "JWT_SECRET",
                        "VNPAY_TMN_CODE",
                        "VNPAY_HASH_SECRET",
                        "CINEZO_ASSISTANT_BASE_URL",
                        "CINEZO_ASSISTANT_INTERNAL_TOKEN",
                        "TS_AUTHKEY",
                    )
                )
                + "\nPUBLIC_BASE_URL=https://cinezo.example.invalid\n"
            )
            with patch.dict(os.environ):
                os.environ.pop("COMPOSE_PROFILES", None)
                app = deploy.Deployment(root)
                app.repositories()
            self.assertIn("assistant", app.services)

    def test_update_and_rollback_never_pull_build_or_stop_assistant(self):
        with tempfile.TemporaryDirectory() as directory:
            app = deploy.Deployment(Path(directory))
            app.services = (*deploy.SERVICES, "assistant")
            calls = []
            with (
                patch.object(
                    app, "compose", side_effect=lambda *a, **kw: calls.append(a)
                ),
                patch.object(app, "wait_healthy") as healthy,
                patch.object(deploy, "run", return_value="/backup.dump"),
            ):
                app.deploy(NEW, OLD)
                app.recover({"previous": OLD})
            for call in calls:
                if call[0] in {"pull", "stop"}:
                    self.assertNotIn("assistant", call)
                if call[0] == "pull":
                    self.assertEqual(call, ("pull", "backend", "frontend"))
                if call[0] == "up" and "assistant" in call:
                    self.assertIn("--no-build", call)
                    self.assertEqual(call[call.index("--pull") + 1], "never")
                    self.assertNotIn("--force-recreate", call)
            healthy.assert_any_call()
            self.assertEqual(sum(c[0] == "up" and "assistant" in c for c in calls), 2)

    def test_unchanged_web_release_starts_only_optional_assistant(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            app = deploy.Deployment(root)
            app.services = (*deploy.SERVICES, "assistant")
            (root / ".ready-for-deploy").touch()
            deploy.write(app.state / "current.json", {"images": NEW})
            with (
                patch.object(app, "repositories", return_value={}),
                patch.object(app, "running", return_value=NEW),
                patch.object(app, "resolve", return_value=NEW),
                patch.object(app, "compose") as compose,
                patch.object(app, "wait_healthy") as healthy,
                patch.object(app, "deploy") as change,
            ):
                app.execute("auto")
            change.assert_not_called()
            compose.assert_called_once_with(
                "up", "-d", "--pull", "never", "--no-build", "--no-deps", "assistant"
            )
            healthy.assert_called_once_with(("assistant",))

    def test_assistant_health_is_required_within_existing_deadline(self):
        with tempfile.TemporaryDirectory() as directory:
            app = deploy.Deployment(Path(directory))
            app.services = (*deploy.SERVICES, "assistant")
            with (
                patch.object(app, "compose", side_effect=lambda *args, **kw: args[-1]),
                patch.object(
                    deploy,
                    "run",
                    side_effect=lambda args, **kw: (
                        "running unhealthy"
                        if args[-1] == "assistant"
                        else "running healthy"
                    ),
                ),
                self.assertRaisesRegex(deploy.DeployError, "assistant"),
            ):
                app.wait_healthy()

    def test_home_bootstrap_syntax_and_scope(self):
        script = ROOT / "deploy/2026-12-20-bootstrap-home.sh"
        subprocess.run(["bash", "-n", str(script)], check=True)
        text = script.read_text()
        for forbidden in (
            "apt-get",
            "sshd",
            "iptables",
            "ufw",
            "chsh",
            " down ",
            "prune",
            "suspend.target",
        ):
            self.assertNotIn(forbidden, text)
        self.assertIn("--system --user-group", text)
        self.assertIn("docker run --rm --gpus all", text)
        unit = (ROOT / "deploy/2026-12-18-cinezo-pull.service").read_text()
        self.assertIn("ConditionPathExists=/opt/cinezo/.env.prod", unit)
        self.assertIn("ConditionPathExists=/opt/cinezo/.ready-for-deploy", unit)

    def test_workflow_builds_natively_then_merges_before_promotion(self):
        text = (ROOT.parent / ".github/workflows/build-images.yml").read_text()
        for required in (
            "name: Build images",
            "{arch: amd64, runner: ubuntu-24.04}",
            "{arch: arm64, runner: ubuntu-24.04-arm}",
            "runs-on: ${{ matrix.target.runner }}",
            "push-by-digest=true",
            "scope=${{ matrix.module }}-${{ matrix.target.arch }}",
            "pattern: digests-${{ matrix.module }}-*",
            "merge-multiple: true",
            "index:org.opencontainers.image.revision=$REVISION",
            "  merge:\n    needs: build",
            "  promote:\n    needs: merge",
        ):
            self.assertIn(required, text)
        self.assertNotIn("setup-qemu", text)

    def test_merge_publishes_sha_index_only_after_both_digests_exist(self):
        workflow = (ROOT.parent / ".github/workflows/build-images.yml").read_text()
        merge = workflow.split(
            "- name: Publish one multi-arch index for this revision", 1
        )[1]
        command = textwrap.dedent(
            merge.split("run: |\n", 1)[1].split("  promote:\n", 1)[0]
        )
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            digests = root / "digests"
            digests.mkdir()
            log = root / "commands.jsonl"
            docker = root / "docker"
            docker.write_text(
                "#!/usr/bin/env python3\nimport json,os,sys\n"
                "with open(os.environ['TEST_COMMAND_LOG'], 'a') as stream:\n"
                "    stream.write(json.dumps(sys.argv[1:]) + '\\n')\n"
            )
            docker.chmod(0o700)
            env = {
                **os.environ,
                "PATH": str(root) + ":" + os.environ["PATH"],
                "RUNNER_TEMP": str(root),
                "TEST_COMMAND_LOG": str(log),
                "OWNER": "Test",
                "MODULE": "backend",
                "REVISION": "c" * 40,
            }
            for count in (1, 2):
                (digests / (str(count) * 64)).touch()
                result = subprocess.run(
                    ["bash", "-euo", "pipefail", "-c", command],
                    env=env,
                    capture_output=True,
                    text=True,
                    check=False,
                )
                if count == 1:
                    self.assertNotEqual(result.returncode, 0)
                    self.assertFalse(log.exists())
                else:
                    self.assertEqual(result.returncode, 0, result.stderr)
            calls = [json.loads(line) for line in log.read_text().splitlines()]
            self.assertEqual(calls[0][:3], ["buildx", "imagetools", "create"])
            self.assertIn(
                "index:org.opencontainers.image.revision=" + "c" * 40, calls[0]
            )
            self.assertIn("ghcr.io/test/cinezo-backend:" + "c" * 40, calls[0])
            self.assertEqual(
                set(calls[0][-2:]),
                {"ghcr.io/test/cinezo-backend@sha256:" + str(i) * 64 for i in (1, 2)},
            )


if __name__ == "__main__":
    unittest.main()
