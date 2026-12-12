from cinezo_data.argument_matching import ArgumentMatcherRegistry
from cinezo_data.config import MODULE_ROOT
from cinezo_data.demo_catalog import DemoCatalog


def test_entity_resolve_aliases_and_ambiguity() -> None:
    registry = ArgumentMatcherRegistry.load(
        MODULE_ROOT / "contracts/argument_matching.yaml", DemoCatalog.load()
    )
    for query in ("rap binh thanh", "B.Thạnh", "Cinezo Bình Thạnh"):
        assert registry.matches("search_cinemas", "search", "Bình Thạnh", query)
    assert not registry.matches("search_cinemas", "search", "Bình Thạnh", "Quận")
    assert not registry.matches("search_cinemas", "search", "Bình Thạnh", "Không tồn tại")
    assert registry.matches("search_movies", "title", "Đêm Gương Không Bóng", "dem guong khong bong")


def test_exact_and_set_strategies() -> None:
    registry = ArgumentMatcherRegistry.load(
        MODULE_ROOT / "contracts/argument_matching.yaml", DemoCatalog.load()
    )
    assert registry.matches("get_my_bookings", "status", "PAID", "paid")
    assert not registry.matches("search_showtimes", "date", "2026-12-10", "2026-12-11")
    assert registry.matches("calculate_booking_price", "seat_ids", [1, 2], [2, 1])
    assert registry.matches(
        "calculate_booking_price",
        "combos",
        [{"comboId": 1}, {"comboId": 2}],
        [{"comboId": 2}, {"comboId": 1}],
    )
