from pathlib import Path

import pyarrow as pa  # type: ignore[import-untyped]
import pyarrow.parquet as pq  # type: ignore[import-untyped]
import pytest

from cinezo_data import cli
from cinezo_data.config import Settings


def test_download_keeps_handwritten_schema(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    settings = Settings(raw_dir=tmp_path / "datasets/raw")
    target = settings.raw_dir / "xlam/xlam.parquet"
    target.parent.mkdir(parents=True)
    table = pa.table({"id": [1], "query": ["sample"], "tools": ["[]"], "answers": ["[]"]})
    pq.write_table(
        table.replace_schema_metadata(
            {
                b"cinezo_source_name": settings.xlam_repo_id.encode(),
                b"cinezo_source_revision": b"fixture",
            }
        ),
        target,
    )
    doc = tmp_path / "docs/xlam-schema.md"
    doc.parent.mkdir()
    doc.write_text("Handwritten schema\n", encoding="utf-8")
    monkeypatch.setattr(cli, "MODULE_ROOT", tmp_path)
    monkeypatch.setattr(cli, "Settings", lambda: settings)

    cli.download()

    assert doc.read_text(encoding="utf-8") == "Handwritten schema\n"
