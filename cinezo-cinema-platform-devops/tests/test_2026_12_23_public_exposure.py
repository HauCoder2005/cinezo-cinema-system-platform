import os
import unittest
from unittest.mock import patch

import test_2026_12_18_deploy as existing


class PublicExposureTest(unittest.TestCase):
    def test_monitoring_has_a_host_reachable_network_and_ai_stays_internal(self):
        for profiles in ("", "ai-local", "monitoring", "ai-local,monitoring"):
            with self.subTest(profiles=profiles), patch.dict(os.environ, {"GRAFANA_ADMIN_PASSWORD": "validation-only"}):
                config = existing.ComposeTest().config(profiles=profiles, env_file=existing.ROOT / ".env.prod.example")
                services = config["services"]
                for name in ("prometheus", "grafana"):
                    if name in services:
                        self.assertEqual(set(services[name]["networks"]), {"application", "monitoring"})
                        self.assertFalse(config["networks"]["monitoring"].get("internal", False))
                        self.assertTrue(services[name]["ports"])
                        self.assertTrue(all(p["host_ip"] == "127.0.0.1" for p in services[name]["ports"]))
                for name in ("assistant", "gpu-exporter"):
                    if name in services:
                        self.assertEqual(set(services[name]["networks"]), {"application"})
                        self.assertTrue(config["networks"]["application"]["internal"])
                        self.assertFalse(services[name].get("ports"))
                for name in ("backend", "frontend", "postgres"):
                    self.assertFalse(services[name].get("ports"))

    def test_gpu_image_uses_named_readable_unprivileged_user(self):
        dockerfile = (existing.ROOT.parent / "cinezo-cinema-platform-ai/deploy/Dockerfile.gpu").read_text()
        for text in ("groupadd --gid 1000 cinezo", "useradd --uid 1000", "HOME=/home/cinezo", "USER cinezo:cinezo",
                     "COPY --chmod=a+rX src", "COPY --chmod=a+rX configs"):
            self.assertIn(text, dockerfile)
