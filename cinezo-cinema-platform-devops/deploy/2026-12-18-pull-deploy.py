"""Pull native app digests, back up before migration, and recover interrupted deploys."""

import fcntl
import json
import logging
import os
import platform
import re
import subprocess
import sys
import time
from pathlib import Path

APPS = ("backend", "frontend")
SERVICES = ("postgres", "backend", "frontend", "tailscale")
LOGGER = logging.getLogger(__name__)


def required_platform():
    override = os.environ.get("CINEZO_PLATFORM", "")
    if override:
        value = override if override.startswith("linux/") else "linux/" + override
    else:
        architecture = {"x86_64": "amd64", "aarch64": "arm64"}.get(platform.machine())
        value = "linux/" + architecture if architecture else ""
    if value not in {"linux/amd64", "linux/arm64"}:
        raise DeployError(
            "Unsupported host platform; set CINEZO_PLATFORM=linux/amd64 or linux/arm64"
        )
    return value


class DeployError(Exception):
    pass


def run(args, timeout=120):
    try:
        result = subprocess.run(
            args, capture_output=True, text=True, timeout=timeout, check=False
        )
    except (OSError, subprocess.TimeoutExpired) as error:
        raise DeployError(f"Command unavailable or timed out: {args[0]}") from error
    if result.returncode:
        raise DeployError(
            f"Command failed ({result.returncode}): {args[0]} {args[1] if len(args) > 1 else ''}"
        )
    return result.stdout.strip()


def read(path, default=None):
    return json.loads(path.read_text()) if path.exists() else default


def write(path, value):
    temporary = path.with_suffix(".tmp")
    with temporary.open("w") as stream:
        json.dump(value, stream, indent=2)
        stream.write("\n")
        stream.flush()
        os.fsync(stream.fileno())
    temporary.replace(path)
    descriptor = os.open(path.parent, os.O_RDONLY)
    try:
        os.fsync(descriptor)
    finally:
        os.close(descriptor)


class Deployment:
    def __init__(self, root):
        self.root = root
        self.state = root / "state"
        self.state.mkdir(mode=0o700, parents=True, exist_ok=True)
        self.active = self.state / "active-images.json"
        self.services = SERVICES
        self.base = [
            "docker",
            "compose",
            "--project-name",
            "cinezo-prod",
            "--project-directory",
            str(root),
            "--env-file",
            str(root / ".env.prod"),
            "-f",
            str(root / "compose.prod.yaml"),
        ]

    def compose(self, *args, override=None, timeout=120):
        files = ["-f", str(override)] if override else []
        return run([*self.base, *files, *args], timeout=timeout)

    def override(self, images, name):
        path = self.state / name
        write(
            path,
            {
                "services": {
                    service: {"image": image} for service, image in images.items()
                }
            },
        )
        return path

    def repositories(self):
        config = json.loads(self.compose("config", "--format", "json"))
        self.services = SERVICES + (
            ("assistant",) if "assistant" in config["services"] else ()
        )
        result = {}
        for service in APPS:
            image = config["services"][service]["image"]
            if not re.fullmatch(
                r"ghcr\.io/[a-z0-9._-]+/cinezo-(backend|frontend):[a-zA-Z0-9._-]+",
                image,
            ):
                raise DeployError(
                    "Only configured public Cinezo GHCR repositories are supported"
                )
            result[service] = image.rsplit(":", 1)[0]
        return result

    def resolve(self, repositories, tag):
        target_platform = required_platform()
        target_os, target_arch = target_platform.split("/")
        images = {}
        revisions = set()
        for service, repository in repositories.items():
            output = run(
                ["docker", "buildx", "imagetools", "inspect", f"{repository}:{tag}"]
            )
            match = re.search(
                r"^Digest:\s+(sha256:[0-9a-f]{64})\s*$", output, re.MULTILINE
            )
            if not match:
                raise DeployError(f"Registry did not return a digest for {service}")
            images[service] = repository + "@" + match[1]
            manifest = json.loads(
                run(
                    [
                        "docker",
                        "buildx",
                        "imagetools",
                        "inspect",
                        images[service],
                        "--raw",
                    ]
                )
            )
            revision = manifest.get("annotations", {}).get(
                "org.opencontainers.image.revision", ""
            )
            if not re.fullmatch(r"[0-9a-f]{40}", revision):
                raise DeployError(
                    "Image index is missing its source revision annotation"
                )
            if not any(
                item.get("platform", {}).get("architecture") == target_arch
                and item.get("platform", {}).get("os") == target_os
                for item in manifest.get("manifests", [])
            ):
                raise DeployError(f"Registry index has no {target_platform} image")
            revisions.add(revision)
        if len(revisions) != 1 or (tag != "main" and revisions != {tag}):
            raise DeployError(
                "Backend/frontend revision mismatch; waiting for both images from the same commit"
            )
        return images

    def running(self, repositories):
        saved = read(self.state / "current.json", {}).get("images", {})
        images = {}
        for service, repository in repositories.items():
            container = self.compose("ps", "--all", "-q", service)
            if not container:
                continue
            image_id = run(["docker", "inspect", "--format", "{{.Image}}", container])
            digests = json.loads(
                run(
                    [
                        "docker",
                        "image",
                        "inspect",
                        "--format",
                        "{{json .RepoDigests}}",
                        image_id,
                    ]
                )
            )
            matches = [
                digest
                for digest in digests
                if digest.startswith(repository + "@sha256:")
            ]
            if not matches:
                raise DeployError(
                    f"Cannot recover immutable running digest for {service}"
                )
            images[service] = (
                saved.get(service) if saved.get(service) in matches else matches[0]
            )
        if images and set(images) != set(APPS):
            raise DeployError(
                "Only one app container exists; recover the previous deployment first"
            )
        return images

    def wait_healthy(self, services=None, timeout=180):
        services = self.services if services is None else services
        deadline = time.monotonic() + timeout

        def remaining():
            budget = deadline - time.monotonic()
            if budget <= 0:
                raise DeployError("Health deadline exceeded (180 seconds)")
            return min(5, budget)

        while time.monotonic() < deadline:
            healthy = True
            for service in services:
                container = self.compose(
                    "ps", "--all", "-q", service, timeout=remaining()
                )
                if not container:
                    healthy = False
                    continue
                status = run(
                    [
                        "docker",
                        "inspect",
                        "--format",
                        "{{.State.Status}} {{if .State.Health}}{{.State.Health.Status}}{{end}}",
                        container,
                    ],
                    timeout=remaining(),
                )
                if (
                    status.split()[0] in {"exited", "dead"}
                    or status == "running unhealthy"
                ):
                    raise DeployError(f"Container unhealthy or stopped: {service}")
                healthy &= status == "running healthy"
            if healthy:
                return
            time.sleep(min(2, remaining()))
        raise DeployError("Health deadline exceeded (180 seconds)")

    def start(self, images):
        override = self.override(images, "candidate-images.json")
        self.compose(
            "up",
            "-d",
            "--pull",
            "never",
            "--no-build",
            "--no-deps",
            *self.services,
            override=override,
        )
        self.wait_healthy()

    def recover(self, transaction):
        previous = transaction["previous"]
        LOGGER.warning(
            "Restoring previous app digests; database is NOT restored automatically"
        )
        try:
            if previous:
                self.compose("stop", "tailscale", "backend", "frontend", timeout=200)
                self.start(previous)
                self.override(previous, self.active.name)
                write(self.state / "current.json", {"images": previous})
            else:
                self.compose("stop", "tailscale", "backend", "frontend", timeout=200)
                self.active.unlink(missing_ok=True)
            (self.state / "transaction.json").unlink(missing_ok=True)
        except (DeployError, OSError):
            self.compose("stop", "tailscale", "backend", "frontend", timeout=200)
            raise DeployError(
                "Rollback/state unhealthy; ingress/apps stopped. Inspect disk/state and DB migration compatibility before manual recovery."
            ) from None

    def deploy(self, images, previous):
        transaction = {
            "previous": previous,
            "candidate": images,
            "phase": "before_backup",
        }
        journal = self.state / "transaction.json"
        write(journal, transaction)
        try:
            self.compose("stop", "tailscale", "backend", "frontend", timeout=200)
            self.compose("up", "-d", "--no-deps", "postgres")
            self.wait_healthy(("postgres",))
            backup = run(
                ["bash", str(self.root / "deploy/backup_postgres.sh")], timeout=600
            )
            LOGGER.info("Pre-migration backup completed: %s", backup)
            transaction.update(phase="backup_complete", backup=backup)
            write(journal, transaction)
            override = self.override(images, "candidate-images.json")
            self.compose("pull", "backend", "frontend", override=override, timeout=900)
            transaction["phase"] = "starting"
            write(journal, transaction)
            self.start(images)
            write(self.state / "previous.json", {"images": previous, "backup": backup})
            write(self.state / "current.json", {"images": images, "backup": backup})
            self.override(images, self.active.name)
            journal.unlink()
            (self.state / "failed.json").unlink(missing_ok=True)
            LOGGER.info("Deployment healthy: %s", images)
        except (DeployError, OSError):
            try:
                write(self.state / "failed.json", {"images": images})
            finally:
                self.recover(transaction)
            raise

    def execute(self, command, tag=None):
        repositories = self.repositories()
        if command == "status":
            print(
                json.dumps(
                    {
                        "running": self.running(repositories),
                        "current": read(self.state / "current.json"),
                        "previous": read(self.state / "previous.json"),
                        "transaction": read(self.state / "transaction.json"),
                        "auto_paused": (self.state / "auto.disabled").exists(),
                    },
                    indent=2,
                )
            )
            return
        journal = read(self.state / "transaction.json")
        if journal:
            self.recover(journal)
            (self.state / "auto.disabled").touch()
            raise DeployError(
                "Interrupted deployment recovered; automatic deployment paused"
            )
        if command == "auto" and (self.state / "auto.disabled").exists():
            LOGGER.info("Automatic deployment paused")
            return
        if not (self.root / ".ready-for-deploy").exists():
            if command == "auto":
                LOGGER.info(
                    "Not enabled: finish bootstrap and create .ready-for-deploy"
                )
                return
            raise DeployError("Finish bootstrap and create .ready-for-deploy first")
        previous = self.running(repositories)
        if command == "rollback":
            target = read(self.state / "previous.json", {}).get("images")
            if not target:
                raise DeployError("No previous deployment recorded")
        else:
            target = self.resolve(repositories, tag or "main")
        if command != "auto":
            (self.state / "auto.disabled").touch()
        if target == previous and (self.state / "current.json").exists():
            if "assistant" in self.services:
                self.compose(
                    "up",
                    "-d",
                    "--pull",
                    "never",
                    "--no-build",
                    "--no-deps",
                    "assistant",
                )
                self.wait_healthy(("assistant",))
            LOGGER.info("App digests unchanged")
            return
        if (
            command == "auto"
            and read(self.state / "failed.json", {}).get("images") == target
        ):
            LOGGER.warning(
                "Already failed digest pair; waiting for a new release or manual deploy"
            )
            return
        self.deploy(target, previous)


def main():
    os.umask(0o077)
    args = sys.argv[1:]
    if args not in ([], ["auto"], ["status"], ["rollback"]) and not (
        len(args) == 2
        and args[0] == "deploy"
        and re.fullmatch(r"[0-9a-f]{40}", args[1])
    ):
        raise SystemExit(
            "Usage: pull-deploy.sh [status | rollback | deploy <40-character-sha>]"
        )
    root = Path(os.environ.get("CINEZO_ROOT", "/opt/cinezo"))
    deployment = Deployment(root)
    with (deployment.state / "deploy.lock").open("a") as lock:
        try:
            fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        except BlockingIOError:
            raise SystemExit("Another deploy is running") from None
        handlers = [
            logging.StreamHandler(),
            logging.FileHandler(
                os.environ.get("CINEZO_DEPLOY_LOG", "/var/log/cinezo-deploy.log")
            ),
        ]
        logging.basicConfig(
            level=logging.INFO,
            handlers=handlers,
            format="%(asctime)s %(levelname)s %(message)s",
        )
        try:
            deployment.execute(
                args[0] if args else "auto", args[1] if len(args) == 2 else None
            )
        except (DeployError, OSError, ValueError) as error:
            LOGGER.error("%s", error)
            return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
