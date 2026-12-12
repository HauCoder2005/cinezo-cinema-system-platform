"""Name resolution for labelled sequences in the demo catalogue."""

from cinezo_data.demo_catalog import DemoCatalog
from cinezo_data.models import ToolCall
from cinezo_data.split import normalize_query


def resolve_customer_calls(calls: tuple[ToolCall, ...], demo: DemoCatalog) -> tuple[ToolCall, ...]:
    index = demo.index()
    result: list[ToolCall] = []
    cinemas: set[int] = set()
    movies: set[int] = set()
    schedules: set[tuple[int, str]] = set()

    def cinema_lookup(cinema_id: int) -> None:
        name = index["cinema"][cinema_id].name.removeprefix("Cinezo ")
        normalized = normalize_query(name)
        if cinema_id not in cinemas and not any(
            call.name == "search_cinemas"
            and (not call.arguments.get("search") or normalize_query(call.arguments["search"]) in normalized)
            for call in result
        ):
            result.append(ToolCall(name="search_cinemas", arguments={"search": name}))
        cinemas.add(cinema_id)

    def movie_lookup(movie_id: int) -> None:
        title = index["movie"][movie_id].title
        if movie_id not in movies and not any(
            call.name == "search_movies" and call.arguments.get("title") == title for call in result
        ):
            result.append(ToolCall(name="search_movies", arguments={"title": title}))
        movies.add(movie_id)

    for call in calls:
        args = call.arguments
        if call.name == "search_showtimes":
            cinema_id, day = args["cinema_id"], args["date"]
            cinema_lookup(cinema_id)
            if "movie_id" in args:
                movie_lookup(args["movie_id"])
            schedules.add((cinema_id, day))
        elif call.name == "get_movie_details":
            movie_lookup(args["movie_id"])
        elif call.name in {"get_available_seats", "calculate_booking_price"}:
            show = index["showtime"][args["showtime_id"]]
            cinema_id = index["room"][show.room_id].cinema_id
            day = show.start_time.date().isoformat()
            if (cinema_id, day) not in schedules:
                cinema_lookup(cinema_id)
                movie_lookup(show.movie_id)
                result.append(
                    ToolCall(
                        name="search_showtimes",
                        arguments={"cinema_id": cinema_id, "date": day, "movie_id": show.movie_id},
                    )
                )
                schedules.add((cinema_id, day))
            if call.name == "calculate_booking_price" and not any(
                step.name == "get_available_seats" and step.arguments["showtime_id"] == show.id
                for step in result
            ):
                result.append(ToolCall(name="get_available_seats", arguments={"showtime_id": show.id}))
        result.append(call)
    return tuple(result)


def resolve_business_calls(calls: tuple[ToolCall, ...], role: str) -> tuple[ToolCall, ...]:
    result: list[ToolCall] = []
    for call in calls:
        args = call.arguments
        ranking = None
        if call.name == "get_movie_performance" and "movie_id" in args:
            ranking = {
                key: value for key, value in args.items() if key in {"start_date", "end_date", "branch_id"}
            } | {"sort_by": "tickets_sold", "limit": 20}
        elif call.name == "get_branch_performance" and "branch_id" in args and role == "ADMIN":
            ranking = {key: value for key, value in args.items() if key != "branch_id"}
        if ranking is not None:
            lookup = ToolCall(name=call.name, arguments=ranking)
            if lookup not in result:
                result.append(lookup)
        result.append(call)
    return tuple(result)
