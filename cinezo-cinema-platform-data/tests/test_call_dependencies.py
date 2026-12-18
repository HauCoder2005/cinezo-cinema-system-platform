from cinezo_data.call_dependencies import annotate_calls
from cinezo_data.demo_catalog import DemoCatalog
from cinezo_data.models import ToolCall


def test_catalog_id_flow_and_independent_calls() -> None:
    catalog = DemoCatalog.load()
    show = catalog.showtime[0]
    cinema_id = catalog.index()["room"][show.room_id].cinema_id
    name = catalog.index()["cinema"][cinema_id].name.removeprefix("Cinezo ")
    calls, review = annotate_calls(
        (
            ToolCall(name="get_trending_movies"),
            ToolCall(name="search_cinemas", arguments={"search": name}),
            ToolCall(
                name="search_showtimes",
                arguments={"cinema_id": cinema_id, "date": show.start_time.date().isoformat()},
            ),
            ToolCall(name="get_available_seats", arguments={"showtime_id": show.id}),
            ToolCall(name="calculate_booking_price", arguments={"showtime_id": show.id, "seat_ids": [1]}),
        ),
        catalog,
    )
    assert [call.id for call in calls] == ["c1", "c2", "c3", "c4", "c5"]
    assert calls[0].depends_on == calls[1].depends_on == ()
    assert calls[2].depends_on == ("c2",)
    assert calls[3].depends_on == ("c3",)
    assert calls[4].depends_on == ("c3", "c4")
    assert not review


def test_ranking_result_needs_review_before_id_dependent_call() -> None:
    calls, review = annotate_calls(
        (
            ToolCall(name="get_trending_movies", arguments={"limit": 1}),
            ToolCall(name="get_movie_details", arguments={"movie_id": 101}),
        ),
        DemoCatalog.load(),
    )
    assert calls[1].depends_on == ()
    assert "ranking result cannot identify one movie" in review[0]
