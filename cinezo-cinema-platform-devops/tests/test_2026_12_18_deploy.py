import fcntl
import importlib.util
import json
import os
import re
import subprocess
import sys
import tempfile
import textwrap
import unittest
from pathlib import Path
from unittest.mock import patch
from urllib.parse import urlsplit, urlunsplit

ROOT = Path(__file__).resolve().parents[1]
SPEC = importlib.util.spec_from_file_location(
    "deploy", ROOT / "deploy/2026-12-18-pull-deploy.py"
)
deploy = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(deploy)
OLD = {name: f"ghcr.io/test/cinezo-{name}@sha256:" + "1" * 64 for name in deploy.APPS}
NEW = {name: f"ghcr.io/test/cinezo-{name}@sha256:" + "2" * 64 for name in deploy.APPS}


class DeployTest(unittest.TestCase):
    def setUp(self):
        self.directory = tempfile.TemporaryDirectory()
        self.addCleanup(self.directory.cleanup)
        self.root = Path(self.directory.name)
        self.app = deploy.Deployment(self.root)
        (self.root / ".ready-for-deploy").touch()
        self.events = []

    def compose(self, *args, **kwargs):
        self.events.append(args)
        return ""

    def backup(self, *args, **kwargs):
        self.events.append(("backup",))
        return "/backup.dump"

    def test_backup_completes_before_pull_and_first_candidate_start(self):
        with (
            patch.object(self.app, "compose", side_effect=self.compose),
            patch.object(self.app, "wait_healthy"),
            patch.object(deploy, "run", side_effect=self.backup),
        ):
            self.app.deploy(NEW, OLD)
        backup = self.events.index(("backup",))
        pull = next(i for i, value in enumerate(self.events) if value[0] == "pull")
        start = next(
            i
            for i, value in enumerate(self.events)
            if value[0] == "up" and "backend" in value
        )
        self.assertLess(backup, pull)
        self.assertLess(pull, start)
        self.assertEqual(deploy.read(self.app.state / "current.json")["images"], NEW)
        self.assertEqual(deploy.read(self.app.state / "previous.json")["images"], OLD)
        self.assertFalse((self.app.state / "transaction.json").exists())

    def test_backup_failure_never_pulls_or_starts_candidate(self):
        with (
            patch.object(self.app, "compose", side_effect=self.compose),
            patch.object(self.app, "wait_healthy"),
            patch.object(deploy, "run", side_effect=deploy.DeployError("dump failed")),
            patch.object(self.app, "start") as start,
            self.assertRaises(deploy.DeployError),
        ):
            self.app.deploy(NEW, OLD)
        self.assertFalse(any(event[0] == "pull" for event in self.events))
        start.assert_called_once_with(OLD)

    def test_failed_candidate_restarts_exact_previous_digests(self):
        with (
            patch.object(self.app, "compose", side_effect=self.compose),
            patch.object(self.app, "wait_healthy"),
            patch.object(deploy, "run", side_effect=self.backup),
            patch.object(
                self.app, "start", side_effect=[deploy.DeployError("unhealthy"), None]
            ) as start,
            self.assertRaises(deploy.DeployError),
        ):
            self.app.deploy(NEW, OLD)
        self.assertEqual(start.call_args_list[0].args, (NEW,))
        self.assertEqual(start.call_args_list[1].args, (OLD,))
        self.assertEqual(deploy.read(self.app.state / "current.json")["images"], OLD)
        self.assertEqual(deploy.read(self.app.state / "failed.json")["images"], NEW)

    def test_failed_state_write_still_attempts_recovery(self):
        save = deploy.write

        def write(path, value):
            if path.name == "failed.json":
                raise OSError("disk full")
            save(path, value)

        with (
            patch.object(self.app, "compose", side_effect=self.compose),
            patch.object(self.app, "wait_healthy"),
            patch.object(deploy, "run", side_effect=deploy.DeployError("dump failed")),
            patch.object(deploy, "write", side_effect=write),
            patch.object(self.app, "recover") as recover,
            self.assertRaises(OSError),
        ):
            self.app.deploy(NEW, OLD)
        self.assertEqual(recover.call_args.args[0]["previous"], OLD)

    def test_interrupted_deploy_recovers_before_considering_another_release(self):
        journal = {"previous": OLD, "candidate": NEW, "phase": "starting"}
        deploy.write(self.app.state / "transaction.json", journal)
        with (
            patch.object(self.app, "repositories", return_value={}),
            patch.object(self.app, "recover") as recover,
            patch.object(self.app, "resolve") as resolve,
            self.assertRaisesRegex(deploy.DeployError, "Interrupted"),
        ):
            self.app.execute("auto")
        recover.assert_called_once_with(journal)
        resolve.assert_not_called()
        self.assertTrue((self.app.state / "auto.disabled").exists())

    def test_same_failed_pair_is_not_retried_automatically(self):
        deploy.write(self.app.state / "failed.json", {"images": NEW})
        with (
            patch.object(self.app, "repositories", return_value={}),
            patch.object(self.app, "running", return_value=OLD),
            patch.object(self.app, "resolve", return_value=NEW),
            patch.object(self.app, "deploy") as change,
        ):
            self.app.execute("auto")
        change.assert_not_called()

    def test_first_unchanged_release_initializes_state_but_registered_release_is_noop(
        self,
    ):
        with (
            patch.object(self.app, "repositories", return_value={}),
            patch.object(self.app, "running", return_value=NEW),
            patch.object(self.app, "resolve", return_value=NEW),
            patch.object(self.app, "deploy") as change,
        ):
            self.app.execute("auto")
            change.assert_called_once_with(NEW, NEW)
            deploy.write(self.app.state / "current.json", {"images": NEW})
            change.reset_mock()
            self.app.execute("auto")
            change.assert_not_called()

    def test_rollback_backs_up_and_pauses_auto(self):
        deploy.write(self.app.state / "previous.json", {"images": OLD})
        with (
            patch.object(self.app, "repositories", return_value={}),
            patch.object(self.app, "running", return_value=NEW),
            patch.object(self.app, "deploy") as change,
        ):
            self.app.execute("rollback")
        change.assert_called_once_with(OLD, NEW)
        self.assertTrue((self.app.state / "auto.disabled").exists())

    def test_registry_rejects_mixed_commit_pair_and_missing_required_platform(self):
        repositories = {name: f"ghcr.io/test/cinezo-{name}" for name in deploy.APPS}
        for revisions, architecture in [
            (["a" * 40, "b" * 40], "arm64"),
            (["a" * 40] * 2, "amd64"),
        ]:
            outputs = []
            for revision in revisions:
                outputs.extend(
                    [
                        "Digest: sha256:" + "2" * 64,
                        json.dumps(
                            {
                                "annotations": {
                                    "org.opencontainers.image.revision": revision
                                },
                                "manifests": [
                                    {
                                        "platform": {
                                            "os": "linux",
                                            "architecture": architecture,
                                        }
                                    }
                                ],
                            }
                        ),
                    ]
                )
            with (
                self.subTest(architecture=architecture),
                patch.object(deploy, "required_platform", return_value="linux/arm64"),
                patch.object(deploy, "run", side_effect=outputs),
                self.assertRaises(deploy.DeployError),
            ):
                self.app.resolve(repositories, "main")

    def test_health_deadline_and_unhealthy_container(self):
        with (
            patch.object(self.app, "compose", return_value="container"),
            patch.object(deploy, "run", return_value="running unhealthy"),
            self.assertRaisesRegex(deploy.DeployError, "unhealthy"),
        ):
            self.app.wait_healthy()
        with (
            patch.object(deploy.time, "monotonic", side_effect=[0, 181]),
            self.assertRaisesRegex(deploy.DeployError, "deadline"),
        ):
            self.app.wait_healthy()

    def test_file_lock_prevents_second_deploy(self):
        with (self.app.state / "deploy.lock").open("a") as lock:
            fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
            result = subprocess.run(
                ["bash", str(ROOT / "deploy/pull-deploy.sh"), "status"],
                env={**os.environ, "CINEZO_ROOT": str(self.root)},
                capture_output=True,
                text=True,
                check=False,
            )
        self.assertNotEqual(result.returncode, 0)
        self.assertIn("Another deploy", result.stderr)

    def test_backup_retention_and_failure_preserves_completed_backups(self):
        directory = self.root / "backups"
        directory.mkdir()
        for i in range(10):
            (directory / f"cinezo-20200101T{i:09d}.dump").write_bytes(b"old")
        binary = self.root / "docker"
        binary.write_text(
            f"#!{sys.executable}\nimport os,sys\n"
            "if 'pg_dump' in ' '.join(sys.argv):\n"
            "    print('custom-compressed-dump')\n"
            "    sys.exit(int(os.environ.get('FAIL_DUMP', '0')))\n"
        )
        binary.chmod(0o700)
        env = {
            **os.environ,
            "CINEZO_ROOT": str(self.root),
            "PATH": str(self.root) + ":" + os.environ["PATH"],
        }
        subprocess.run(
            ["bash", str(ROOT / "deploy/backup_postgres.sh")],
            env=env,
            check=True,
            capture_output=True,
        )
        completed = sorted(directory.glob("*.dump"))
        self.assertEqual(len(completed), 7)
        result = subprocess.run(
            ["bash", str(ROOT / "deploy/backup_postgres.sh")],
            env={**env, "FAIL_DUMP": "1"},
            capture_output=True,
            check=False,
        )
        self.assertNotEqual(result.returncode, 0)
        self.assertEqual(sorted(directory.glob("*.dump")), completed)
        self.assertEqual(len(list(directory.iterdir())), 7)


class ComposeTest(unittest.TestCase):
    def config(
        self,
        public_url="https://cinezo.demo-tailnet.ts.net",
        env_file="/dev/null",
        profiles="",
    ):
        env = {
            **os.environ,
            **dict.fromkeys(
                (
                    "POSTGRES_PASSWORD",
                    "JWT_SECRET",
                    "VNPAY_TMN_CODE",
                    "VNPAY_HASH_SECRET",
                    "VNPAY_PAY_URL",
                    "CINEZO_ASSISTANT_BASE_URL",
                    "CINEZO_ASSISTANT_INTERNAL_TOKEN",
                    "TS_AUTHKEY",
                ),
                "validation-only",
            ),
        }
        env["PUBLIC_BASE_URL"] = public_url
        env["COMPOSE_PROFILES"] = profiles
        env.pop("PAYMENT_ALLOW_LIVE", None)
        result = subprocess.run(
            [
                "docker",
                "compose",
                "--env-file",
                str(env_file),
                "-f",
                str(ROOT / "compose.prod.yaml"),
                "config",
                "--format",
                "json",
            ],
            env=env,
            capture_output=True,
            text=True,
            check=True,
        )
        return json.loads(result.stdout)

    def test_production_contract_without_daemon_or_real_secrets(self):
        config = self.config()
        services = config["services"]
        self.assertEqual(set(services), set(deploy.SERVICES))
        self.assertNotIn("cloudflared", services)
        self.assertIn("tailscale", services)
        for name, limit in (
            ("postgres", 1024**3),
            ("backend", 1536 * 1024**2),
            ("frontend", 512 * 1024**2),
            ("tailscale", 128 * 1024**2),
        ):
            self.assertFalse(services[name].get("ports"))
            self.assertEqual(int(services[name]["mem_limit"]), limit)
            self.assertNotIn("platform", services[name])
            self.assertTrue(services[name]["healthcheck"]["test"])
        backend = services["backend"]["environment"]
        self.assertEqual(backend["SPRING_PROFILES_ACTIVE"], "prod,postgres")
        self.assertIn("-Xmx1g", backend["JAVA_TOOL_OPTIONS"])
        self.assertEqual(backend["APP_AUTH_COOKIE_SECURE"], "true")
        self.assertEqual(backend["CINEZO_ASSISTANT_READ_TIMEOUT"], "170s")
        self.assertEqual(backend["PAYMENT_ALLOW_LIVE"], "false")
        self.assertEqual(
            services["frontend"]["environment"]["INTERNAL_API_BASE_URL"],
            "http://backend:8080/api",
        )
        tailscale = services["tailscale"]
        self.assertEqual(tailscale["image"], "tailscale/tailscale:v1.106.7")
        self.assertEqual(tailscale["hostname"], "cinezo")
        self.assertEqual(set(tailscale["networks"]), {"application", "egress"})
        self.assertEqual(
            tailscale["healthcheck"]["test"], ["CMD", "tailscale", "status"]
        )
        self.assertEqual(tailscale["environment"]["TS_AUTH_ONCE"], "true")
        self.assertEqual(tailscale["environment"]["TS_USERSPACE"], "true")
        self.assertNotIn("--ephemeral", tailscale["environment"]["TS_EXTRA_ARGS"])
        self.assertIn("--accept-dns=false", tailscale["environment"]["TS_EXTRA_ARGS"])
        self.assertFalse(tailscale.get("privileged"))
        self.assertFalse(tailscale.get("cap_add"))
        self.assertFalse(tailscale.get("devices"))
        state = next(
            volume
            for volume in tailscale["volumes"]
            if volume["target"] == "/var/lib/tailscale"
        )
        self.assertEqual(state["type"], "volume")
        self.assertIn(state["source"], config["volumes"])
        serve = next(
            volume for volume in tailscale["volumes"] if volume["target"] == "/config"
        )
        self.assertEqual(serve["type"], "bind")
        self.assertTrue(serve["read_only"])
        self.assertTrue(
            (
                Path(serve["source"])
                / Path(tailscale["environment"]["TS_SERVE_CONFIG"]).name
            ).is_file()
        )

    def test_callbacks_and_origins_follow_public_base_url(self):
        for origin in (
            "https://cinezo.demo-tailnet.ts.net",
            "https://cinema.example.invalid",
        ):
            for env_file in ("/dev/null", ROOT / ".env.prod.example"):
                with self.subTest(origin=origin, env_file=env_file):
                    backend = self.config(origin, env_file)["services"]["backend"][
                        "environment"
                    ]
                    for key, suffix in {
                        "CORS_ALLOWED_ORIGINS": "",
                        "OAUTH_BACKEND_BASE_URL": "",
                        "OAUTH_FRONTEND_BASE_URL": "",
                        "VNPAY_RETURN_URL": "/api/payment/vnpay/return",
                        "PAYMENT_RESULT_URL": "/payment-result",
                        "MOMO_RETURN_URL": "/api/payment/momo/return",
                        "MOMO_IPN_URL": "/api/payment/momo/ipn",
                    }.items():
                        self.assertEqual(backend[key], origin + suffix)

    def test_missing_public_url_fails_compose(self):
        with self.assertRaises(subprocess.CalledProcessError) as error:
            self.config("")
        self.assertIn("PUBLIC_BASE_URL", error.exception.stderr)

    def test_funnel_handlers_preserve_backend_path_and_query(self):
        config = json.loads(
            (ROOT / "deploy/2026-12-18-tailscale-serve.json").read_text()
        )
        host = "${TS_CERT_DOMAIN}:443"
        self.assertEqual(config["TCP"], {"443": {"HTTPS": True}})
        self.assertEqual(config["AllowFunnel"], {host: True})
        handlers = config["Web"][host]["Handlers"]
        self.assertIn("/api", handlers)
        self.assertIn("/media", handlers)
        for request, destination in (
            ("/api", "http://backend:8080/api"),
            ("/api/", "http://backend:8080/api/"),
            (
                "/api/auth/oauth2/google/callback?code=demo&state=demo",
                "http://backend:8080/api/auth/oauth2/google/callback?code=demo&state=demo",
            ),
            (
                "/api/auth/oauth2/facebook/callback",
                "http://backend:8080/api/auth/oauth2/facebook/callback",
            ),
            (
                "/api/payment/vnpay/return?vnp_TransactionNo=demo%2Bvalue",
                "http://backend:8080/api/payment/vnpay/return?vnp_TransactionNo=demo%2Bvalue",
            ),
            ("/api/payment/momo/ipn", "http://backend:8080/api/payment/momo/ipn"),
            ("/api/payment/ipn", "http://backend:8080/api/payment/ipn"),
            ("/api/assistant/chat", "http://backend:8080/api/assistant/chat"),
            ("/media/poster%20one.jpg", "http://backend:8080/media/poster%20one.jpg"),
            ("/media", "http://backend:8080/media"),
            ("/", "http://frontend:3000/"),
            ("/payment-result", "http://frontend:3000/payment-result"),
            ("/admin", "http://frontend:3000/admin"),
            ("/apix", "http://frontend:3000/apix"),
            ("/mediax", "http://frontend:3000/mediax"),
        ):
            with self.subTest(request=request):
                incoming = urlsplit(request)
                mount = max(
                    (
                        path
                        for path in handlers
                        if incoming.path == path
                        or (path.endswith("/") and incoming.path.startswith(path))
                    ),
                    key=len,
                )
                target = urlsplit(handlers[mount]["Proxy"])
                suffix = incoming.path[len(mount.rstrip("/")) :]
                path = target.path.rstrip("/") + suffix
                forwarded = urlunsplit(
                    (target.scheme, target.netloc, path, incoming.query, "")
                )
                self.assertEqual(forwarded, destination)

    def test_image_workflow_public_url_guard(self):
        workflow = (ROOT.parent / ".github/workflows/build-images.yml").read_text()
        self.assertIn("PUBLIC_BASE_URL: ${{ vars.PUBLIC_BASE_URL }}", workflow)
        self.assertIn("PUBLIC_BASE_URL=${{ vars.PUBLIC_BASE_URL }}", workflow)
        guard = re.search(r"python3 - <<'PY'\n(.*?)\n\s+PY\n", workflow, re.DOTALL)
        code = textwrap.dedent(guard[1])
        for value, success in (
            ("", False),
            ("http://cinezo.demo.ts.net", False),
            ("https://cinezo.demo.ts.net/", False),
            ("https://cinezo.demo.ts.net", True),
        ):
            with self.subTest(value=value):
                result = subprocess.run(
                    [sys.executable, "-c", code],
                    env={**os.environ, "PUBLIC_BASE_URL": value},
                    capture_output=True,
                    text=True,
                    check=False,
                )
                self.assertEqual(result.returncode == 0, success)
                if not success:
                    self.assertIn("::error::", result.stdout)
                    self.assertIn("PUBLIC_BASE_URL", result.stdout)


if __name__ == "__main__":
    unittest.main()
