from cinezo_data.demo_catalog import DemoCatalog
from cinezo_data.models import ToolCall
from cinezo_data.resolution import resolve_customer_calls


def test_named_show_and_seats_are_resolved_before_pricing() -> None:
    demo = DemoCatalog.load()
    show = demo.showtime[0]
    seat = next(row for row in demo.seat if row.room_id == show.room_id)
    purchase = ToolCall(
        name="calculate_booking_price", arguments={"showtime_id": show.id, "seat_ids": [seat.id]}
    )
    calls = resolve_customer_calls((purchase,), demo)
    assert [call.name for call in calls] == [
        "search_cinemas",
        "search_movies",
        "search_showtimes",
        "get_available_seats",
        "calculate_booking_price",
    ]
    assert calls[2].arguments["movie_id"] == show.movie_id
    assert calls[3].arguments == {"showtime_id": show.id}
    assert resolve_customer_calls(calls, demo) == calls
