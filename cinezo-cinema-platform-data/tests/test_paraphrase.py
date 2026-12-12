from datetime import datetime
from pathlib import Path

from cinezo_data.config import Settings
from cinezo_data.paraphrase import (
    CachedParaphraseProvider,
    CachedTemplate,
    FakeParaphraseProvider,
    ParaphraseEntry,
    review_paraphrases,
    template_hash,
)
from cinezo_data.scenarios import ScenarioSpec


def test_offline_review_rejects_leaks_and_added_numbers() -> None:
    spec = ScenarioSpec.model_validate(
        {
            "scenario_id": "find_cinema",
            "agent": "customer",
            "category": "clarify",
            "difficulty": "easy",
            "description": "Hỏi thêm",
            "auth_context": {"role": "CLIENT"},
            "expected_behavior": "clarify",
            "expected_reply_intent": "ask_cinema",
            "templates": ["Kiếm cho mình rạp {area} nhé", "Tìm rạp ở {area}", "rap {area} co ko"],
            "slots": {"area": [{"text": "Thảo Điền", "value": "Thảo Điền"}]},
        }
    )
    source = spec.templates[0]
    fake = FakeParaphraseProvider(
        (
            source,
            "Có 2 rạp nào ở {area} thế",
            "Giúp mình xem thông tin rạp ở {area} nào",
            "Cho xin danh sách rạp thuộc khu {area}",
            "Tìm một rạp ở khu gần đây",
        )
    )
    result = review_paraphrases(
        spec,
        source,
        fake.generate(spec.scenario_id, source, 8),
        ["Giúp mình xem thông tin rạp ở Thảo Điền nào"],
        Settings(),
    )
    assert [row.reject_reason for row in result] == [
        "duplicate_template",
        "concrete_digits_changed",
        "held_out_overlap",
        None,
        "placeholder_mismatch",
    ]


def test_cache_preserves_manual_decisions(tmp_path: Path) -> None:
    cache = CachedParaphraseProvider(tmp_path)
    item = CachedTemplate(
        source_template_hash=template_hash("Gốc"),
        provider="fake",
        model="test",
        prompt_version="v1",
        generated_at=datetime.fromisoformat("2026-12-10T10:00:00+07:00"),
        entries=(ParaphraseEntry(text="Bản người duyệt loại", status="rejected", reject_reason="manual"),),
    )
    cache.store("find_cinema", item)
    cache.store(
        "find_cinema",
        item.model_copy(update={"entries": (ParaphraseEntry(text="Ghi đè", status="accepted"),)}),
    )
    assert cache.load("find_cinema") == (item,)
    assert cache.generate("find_cinema", "Gốc", 8) == ()
