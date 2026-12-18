from datetime import datetime
from pathlib import Path

import pytest

from cinezo_data import release
from cinezo_data.models import Agent, DataOrigin, Message, Sample
from cinezo_data.quality import assert_suffix_diversity
from cinezo_data.split import BenchmarkHoldout, SplitResult


def test_unvaried_suffix_fails_quality_gate() -> None:
    sample = Sample(
        sample_id="demo.001",
        scenario_id="demo",
        agent=Agent.CUSTOMER,
        category="single_tool",
        data_origin=DataOrigin.CINEZO_SCENARIO,
        language="vi",
        messages=(Message(role="user", content="Kể phim đang chiếu cho mình nhé"),),
        tools=(),
        expected_calls=(),
    )
    with pytest.raises(ValueError, match="suffix_diversity"):
        assert_suffix_diversity((sample,))


def test_failed_write_removes_release_temporary_directory(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    def broken(*args: object, **kwargs: object) -> int:
        raise OSError("simulated write failure")

    monkeypatch.setattr(release, "write_jsonl", broken)
    with pytest.raises(OSError, match="simulated write failure"):
        release.build_release(
            BenchmarkHoldout(benchmark=(), remaining=()),
            SplitResult(train=(), validation=(), test=()),
            "candidate",
            (),
            "0.2.0",
            tmp_path / "releases",
            reference_now=datetime.fromisoformat("2026-12-10T10:00:00+07:00"),
            catalog_version="catalog-v1",
            catalog_sha256="fixture",
            paraphrase_prompt_version="v1",
            system_prompt_version="v1",
            ratios={},
            train_mix={},
            warnings=(),
            seed=42,
            near_duplicate_threshold=0.9,
            schema={},
        )
    assert not list(tmp_path.glob(".cinezo-*"))
    assert not (tmp_path / "releases/candidate").exists()
