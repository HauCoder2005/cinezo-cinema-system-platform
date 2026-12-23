"""Keep each tool category in its own folder and dependencies pointing one way."""

import ast
from pathlib import Path

import pytest

from cinezo_ai.assistant import tools
from cinezo_ai.assistant.tools import registry

ROOT = Path(tools.__file__).parent
PREFIX = "cinezo_ai.assistant."
CATEGORIES = {p.name for p in ROOT.iterdir() if p.is_dir() and p.name not in {"core", "__pycache__"}}
ALLOWED = {"insights": {"reports"}, "marketing": {"insights"}}


def imports(path: Path) -> set[str]:
    found: set[str] = set()
    for node in ast.walk(ast.parse(path.read_text())):
        if isinstance(node, ast.ImportFrom) and node.module:
            found |= {node.module, *(f"{node.module}.{alias.name}" for alias in node.names)}
        elif isinstance(node, ast.Import):
            found |= {alias.name for alias in node.names}
    return found


def used_categories(path: Path) -> set[str]:
    prefix = PREFIX + "tools."
    return {name.removeprefix(prefix).split(".")[0] for name in imports(path) if name.startswith(prefix)}


def test_api_paths_live_only_in_paths_files() -> None:
    stray = [p for p in ROOT.parent.rglob("*.py") if p.name != "paths.py" and '"/api/' in p.read_text()]
    assert stray == []


@pytest.mark.parametrize("category", sorted(CATEGORIES))
def test_category_has_its_own_files_and_known_dependencies(category: str) -> None:
    folder = ROOT / category
    assert {"paths.py", "schemas.py", "handler.py"} <= {p.name for p in folder.glob("*.py")}
    for path in folder.glob("*.py"):
        assert used_categories(path) <= {category, "core"} | ALLOWED.get(category, set()), path


def test_core_knows_no_category() -> None:
    for path in (ROOT / "core").glob("*.py"):
        assert not used_categories(path) & CATEGORIES, path


def test_tools_never_import_the_conversation_layer() -> None:
    allowed = {"tools", "metrics", "settings", "enums", "permissions"}
    for path in ROOT.rglob("*.py"):
        used = {n.removeprefix(PREFIX).split(".")[0] for n in imports(path) if n.startswith(PREFIX)}
        assert used <= allowed, path


def test_every_path_has_a_handler() -> None:
    assert set(registry.EXTENDED_PATHS) == set(registry.EXTENDED_HANDLERS)
    assert not set(registry.REVENUE_HANDLERS) & set(registry.EXTENDED_HANDLERS)
