import json
import os
import stat
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
GENERATOR = ROOT / "deploy/2026-12-18-generate-env-prod.sh"
MODAL = ROOT / "deploy/2026-12-18-modal-secret-from-env.sh"


class EnvProdTest(unittest.TestCase):
    def setUp(self):
        self.directory = tempfile.TemporaryDirectory()
        self.addCleanup(self.directory.cleanup)
        self.root = Path(self.directory.name)
        self.bin = self.root / "bin"
        self.bin.mkdir()
        self.calls = self.root / "openssl-calls.json"
        self.capture = self.root / "modal-capture.json"
        self.env = {
            **os.environ,
            "HOME": str(self.root),
            "PATH": str(self.bin) + ":" + os.environ["PATH"],
            "FAKE_OPENSSL_CALLS": str(self.calls),
            "FAKE_MODAL_CAPTURE": str(self.capture),
        }
        self.executable(
            "openssl",
            """
import json, os, sys
from pathlib import Path
calls = Path(os.environ['FAKE_OPENSSL_CALLS'])
history = json.loads(calls.read_text()) if calls.exists() else []
history.append(sys.argv[1:])
calls.write_text(json.dumps(history))
if os.environ.get('FAKE_OPENSSL_FAIL'):
    print('private-error-sentinel', file=sys.stderr)
    sys.exit(1)
assert sys.argv[1:3] == ['rand', '-hex']
print(format(len(history), '02x') * int(sys.argv[3]))
""",
        )
        self.executable(
            "modal",
            """
import json, os, stat, sys
from pathlib import Path
args = sys.argv[1:]
payload = Path(args[args.index('--from-json') + 1])
data = json.loads(payload.read_text())
Path(os.environ['FAKE_MODAL_CAPTURE']).write_text(json.dumps({
    'args': args, 'payload': data, 'path': str(payload),
    'mode': stat.S_IMODE(payload.stat().st_mode),
    'directory_mode': stat.S_IMODE(payload.parent.stat().st_mode),
}))
print(data['CINEZO_ASSISTANT_INTERNAL_TOKEN'])
print(data['CINEZO_ASSISTANT_INTERNAL_TOKEN'], file=sys.stderr)
sys.exit(int(os.environ.get('FAKE_MODAL_FAIL', '0')))
""",
        )

    def executable(self, name, source):
        path = self.bin / name
        path.write_text(f"#!{sys.executable}\n" + source)
        path.chmod(0o700)

    def run_script(self, script, *args, env=None):
        return subprocess.run(
            ["bash", str(script), *map(str, args)],
            env=self.env if env is None else env,
            capture_output=True,
            text=True,
            check=False,
        )

    def generate(self, *args):
        result = self.run_script(GENERATOR, *args)
        self.assertEqual(result.returncode, 0, result.stderr)
        path = Path(result.stdout.splitlines()[0])
        values = dict(
            line.split("=", 1)
            for line in path.read_text().splitlines()
            if line and not line.startswith("#")
        )
        return path, values, result

    def test_default_location_permissions_secrets_structure_and_no_output_leak(self):
        path, values, result = self.generate()
        self.assertEqual(path, self.root / "cinezo-secrets/.env.prod")
        self.assertEqual(stat.S_IMODE(path.stat().st_mode), 0o600)
        self.assertEqual(stat.S_IMODE(path.parent.stat().st_mode), 0o700)
        for key, length in (
            ("POSTGRES_PASSWORD", 64),
            ("JWT_SECRET", 128),
            ("CINEZO_ASSISTANT_INTERNAL_TOKEN", 64),
        ):
            self.assertRegex(values[key], r"^[0-9a-f]{" + str(length) + r"}$")
            self.assertTrue(values[key] not in result.stdout + result.stderr)
        self.assertEqual(
            json.loads(self.calls.read_text()),
            [["rand", "-hex", "32"], ["rand", "-hex", "64"], ["rand", "-hex", "32"]],
        )
        example = dict(
            line.split("=", 1)
            for line in (ROOT / ".env.prod.example").read_text().splitlines()
            if "=" in line
        )
        self.assertEqual(list(values), list(example))
        self.assertEqual(
            values["PUBLIC_BASE_URL"], "https://cinezo.bluebuck-grouse.ts.net"
        )
        for key in (
            "CORS_ALLOWED_ORIGINS",
            "OAUTH_BACKEND_BASE_URL",
            "OAUTH_FRONTEND_BASE_URL",
            "VNPAY_RETURN_URL",
            "PAYMENT_RESULT_URL",
            "MOMO_RETURN_URL",
            "MOMO_IPN_URL",
        ):
            self.assertEqual(values[key], example[key])
        empty = {key for key, value in values.items() if not value}
        self.assertIn("IMAGE_TAG", empty)
        self.assertIn("TS_AUTHKEY", empty)
        self.assertEqual(
            values["VNPAY_PAY_URL"],
            "https://sandbox.vnpayment.vn/paymentv2/vpcpay.html",
        )
        self.assertEqual(values["PAYMENT_ALLOW_LIVE"], "false")
        self.assertIn("CINEZO_ASSISTANT_BASE_URL", empty)
        reported = set(
            result.stdout.splitlines()[1].removeprefix("Con trong: ").split(", ")
        )
        self.assertEqual(reported, empty)
        self.assertEqual(len(result.stdout.splitlines()), 2)

    def test_existing_file_refused_without_force_without_generation(self):
        path = self.root / ".env.prod"
        path.write_text("old-test-data")
        result = self.run_script(GENERATOR, path)
        self.assertNotEqual(result.returncode, 0)
        self.assertEqual(path.read_text(), "old-test-data")
        self.assertFalse(self.calls.exists())
        self.assertFalse(Path(str(path) + ".bak").exists())
        self.assertEqual(result.stdout, "")

    def test_force_preserves_original_and_existing_backup_with_mode_600(self):
        path, _, _ = self.generate(self.root / ".env.prod")
        original = path.read_bytes()
        path.chmod(0o644)
        self.generate(path, "--force")
        backup = Path(str(path) + ".bak")
        self.assertTrue(backup.read_bytes() == original)
        self.assertEqual(stat.S_IMODE(backup.stat().st_mode), 0o600)
        self.assertEqual(stat.S_IMODE(path.stat().st_mode), 0o600)
        second = path.read_bytes()
        self.generate("--force", path)
        backups = list(path.parent.glob(".env.prod*.bak"))
        self.assertEqual(len(backups), 2)
        self.assertTrue(backup.read_bytes() == original)
        self.assertTrue(any(p.read_bytes() == second for p in backups))

    def test_symlink_and_repository_destination_rejected(self):
        original = self.root / "original"
        original.write_text("unchanged")
        link = self.root / ".env.prod"
        link.symlink_to(original)
        result = self.run_script(GENERATOR, link, "--force")
        self.assertNotEqual(result.returncode, 0)
        self.assertEqual(original.read_text(), "unchanged")
        with tempfile.TemporaryDirectory(prefix=".env-test-", dir=ROOT) as inside:
            target = Path(inside) / ".env.prod"
            result = self.run_script(GENERATOR, target)
            self.assertNotEqual(result.returncode, 0)
            self.assertFalse(target.exists())
        self.assertFalse(self.calls.exists())

    def test_openssl_failure_leaks_nothing_and_preserves_existing_file(self):
        path = self.root / ".env.prod"
        path.write_text("old-test-data")
        result = self.run_script(
            GENERATOR, path, "--force", env={**self.env, "FAKE_OPENSSL_FAIL": "1"}
        )
        self.assertNotEqual(result.returncode, 0)
        self.assertEqual(path.read_text(), "old-test-data")
        self.assertNotIn("private-error-sentinel", result.stdout + result.stderr)
        self.assertEqual(list(path.parent.glob(".cinezo-env-*")), [])

    def test_modal_sends_only_allowlisted_values_with_private_temporary_file(self):
        path, values, _ = self.generate()
        marker = self.root / "must-not-execute"
        with path.open("a") as stream:
            stream.write(f"IGNORED=$(touch {marker})\n")
        result = self.run_script(MODAL, path)
        self.assertEqual(result.returncode, 0)
        capture = json.loads(self.capture.read_text())
        self.assertEqual(capture["args"][:3], ["secret", "create", "cinezo-assistant"])
        self.assertIn("--force", capture["args"])
        self.assertEqual(
            set(capture["payload"]),
            {"CINEZO_ASSISTANT_INTERNAL_TOKEN", "CINEZO_ASSISTANT_BACKEND_URL"},
        )
        self.assertTrue(
            capture["payload"]["CINEZO_ASSISTANT_INTERNAL_TOKEN"]
            == values["CINEZO_ASSISTANT_INTERNAL_TOKEN"]
        )
        self.assertEqual(
            capture["payload"]["CINEZO_ASSISTANT_BACKEND_URL"],
            values["PUBLIC_BASE_URL"],
        )
        self.assertTrue(
            values["CINEZO_ASSISTANT_INTERNAL_TOKEN"] not in " ".join(capture["args"])
        )
        self.assertEqual(capture["mode"], 0o600)
        self.assertEqual(capture["directory_mode"], 0o700)
        self.assertFalse(Path(capture["path"]).exists())
        self.assertFalse(marker.exists())
        self.assertEqual(result.stdout + result.stderr, "")

    def test_modal_failure_is_redacted_and_cleans_payload(self):
        path, values, _ = self.generate()
        result = self.run_script(MODAL, path, env={**self.env, "FAKE_MODAL_FAIL": "1"})
        self.assertNotEqual(result.returncode, 0)
        self.assertTrue(
            values["CINEZO_ASSISTANT_INTERNAL_TOKEN"]
            not in result.stdout + result.stderr
        )
        capture = json.loads(self.capture.read_text())
        self.assertFalse(Path(capture["path"]).exists())

    def test_modal_rejects_public_permissions_or_missing_values(self):
        path, _, _ = self.generate()
        path.chmod(0o644)
        self.assertNotEqual(self.run_script(MODAL, path).returncode, 0)
        path.chmod(0o600)
        path.write_text("PUBLIC_BASE_URL=https://cinezo.example.invalid\n")
        self.assertNotEqual(self.run_script(MODAL, path).returncode, 0)
        self.assertFalse(self.capture.exists())

    def test_gitignore_blocks_env_prod_at_any_depth_but_allows_example(self):
        for path in (
            ".env.prod",
            "nested/.env.prod",
            "cinezo-cinema-platform-devops/deep/.env.prod",
        ):
            result = subprocess.run(
                ["git", "check-ignore", "--no-index", path],
                cwd=ROOT.parent,
                capture_output=True,
                check=False,
            )
            self.assertEqual(result.returncode, 0)
        result = subprocess.run(
            [
                "git",
                "check-ignore",
                "--no-index",
                "cinezo-cinema-platform-devops/.env.prod.example",
            ],
            cwd=ROOT.parent,
            capture_output=True,
            check=False,
        )
        self.assertEqual(result.returncode, 1)


if __name__ == "__main__":
    unittest.main()
