"""Triton needs a C compiler and a cache directory that allows loading shared objects."""

import re
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DOCKERFILE = ROOT.parent / "cinezo-cinema-platform-ai/deploy/Dockerfile.gpu"
CACHE = "/var/cache/triton"


class GpuRuntimeTest(unittest.TestCase):
    def test_image_has_compiler_and_cache_directory(self):
        text = DOCKERFILE.read_text()
        self.assertRegex(text, r"apt-get install[^\n]*\bgcc\b[^\n]*\blibc6-dev\b")
        self.assertIn(f"TRITON_CACHE_DIR={CACHE}", text)

    def test_compose_mounts_executable_cache_and_keeps_tmp_noexec(self):
        for name in ("compose.yaml", "compose.prod.yaml"):
            text = (ROOT / name).read_text()
            with self.subTest(name=name):
                self.assertRegex(text, re.escape(CACHE) + r":[^\n]*uid=1000[^\n]*\bexec\b")
                self.assertRegex(text, r"- /tmp:size=1g,mode=1777\n")


if __name__ == "__main__":
    unittest.main()
