"""Cache Parquet phải đọc lại snapshot mà không chạm nguồn mạng."""

from collections.abc import Iterator

from cinezo_data.config import Settings
from cinezo_data.sources import CachedSource, HuggingFaceSource, RawRecord


class FakeSource:
    name = "Salesforce/xlam-function-calling-60k"
    revision = "test-revision"

    def __init__(self) -> None:
        self.calls = 0

    def records(self) -> Iterator[RawRecord]:
        self.calls += 1
        yield {
            "id": "1",
            "query": "Find a movie",
            "tools": '[{"name":"search_movies"}]',
            "answers": '[{"name":"search_movies"}]',
        }


def test_cached_source_reads_parquet_without_calling_inner_again(tmp_path) -> None:
    fake = FakeSource()
    source = CachedSource(fake, tmp_path)

    first = list(source.records())
    second = list(source.records())

    assert source.cache_path() == tmp_path / "xlam" / "xlam.parquet"
    assert first == second
    assert fake.calls == 1
    assert first[0]["tools"] == '[{"name":"search_movies"}]'


def test_hf_token_is_optional(monkeypatch) -> None:
    monkeypatch.delenv("HF_TOKEN", raising=False)
    monkeypatch.delenv("CINEZO_DATA_HF_TOKEN", raising=False)
    assert Settings().hf_token is None

    calls = {}

    def fake_load_dataset(repo_id, **kwargs):
        calls.update(kwargs)
        return [{"id": 1, "query": "example", "tools": "[]", "answers": "[]"}]

    monkeypatch.setattr("cinezo_data.sources.load_dataset", fake_load_dataset)
    rows = list(HuggingFaceSource("Salesforce/xlam-function-calling-60k", "revision").records())

    assert len(rows) == 1
    assert "token" not in calls


def test_cached_source_refetches_when_revision_changes(tmp_path) -> None:
    old = FakeSource()
    list(CachedSource(old, tmp_path).records())
    new = FakeSource()
    new.revision = "newer-revision"
    rows = list(CachedSource(new, tmp_path).records())
    assert new.calls == 1 and rows == list(CachedSource(new, tmp_path).records())
    assert new.calls == 1


def test_cached_source_leaves_no_cache_when_inner_fails(tmp_path) -> None:
    class Broken(FakeSource):
        def records(self) -> Iterator[RawRecord]:
            yield from super().records()
            raise ConnectionError("stream dropped")

    source = CachedSource(Broken(), tmp_path)
    try:
        list(source.records())
    except ConnectionError:
        pass
    else:  # pragma: no cover
        raise AssertionError("expected ConnectionError")
    assert not source.cache_path().exists()
    assert not list(source.cache_path().parent.glob(".*.tmp"))
