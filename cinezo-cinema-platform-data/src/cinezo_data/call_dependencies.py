"""Conservative call dependency inference from catalog-backed ID flow."""

from collections.abc import Sequence
from typing import Any

from cinezo_data.argument_matching import EntityResolveMatcher
from cinezo_data.demo_catalog import DemoCatalog
from cinezo_data.models import Sample, ToolCall


def _show_matches(call: ToolCall, show_id: int, catalog: DemoCatalog) -> bool:
    show = catalog.index()["showtime"].get(show_id)
    if show is None:
        return False
    args = call.arguments
    cinema_id = catalog.index()["room"][show.room_id].cinema_id
    return (
        args.get("cinema_id") == cinema_id
        and args.get("date") == show.start_time.date().isoformat()
        and ("movie_id" not in args or args["movie_id"] == show.movie_id)
    )


def annotate_calls(
    calls: Sequence[ToolCall], catalog: DemoCatalog
) -> tuple[tuple[ToolCall, ...], tuple[str, ...]]:
    cinema = EntityResolveMatcher(catalog, "cinema")
    movie = EntityResolveMatcher(catalog, "movie")
    output: list[ToolCall] = []
    review: list[str] = []
    for position, call in enumerate(calls):
        args = call.arguments
        dependency_ids: set[str] = set()
        for argument, producer_name in (
            ("cinema_id", "search_cinemas"),
            ("branch_id", "search_cinemas"),
            ("movie_id", "search_movies"),
            ("showtime_id", "search_showtimes"),
            ("seat_ids", "get_available_seats"),
        ):
            if argument not in args:
                continue
            candidates: list[str] = []
            for previous in output:
                if previous.name != producer_name or previous.id is None:
                    continue
                prior: dict[str, Any] = previous.arguments
                matches = False
                if argument in {"cinema_id", "branch_id"}:
                    matches = cinema.resolve(prior.get("search")) == args[argument]
                elif argument == "movie_id":
                    matches = movie.resolve(prior.get("title")) == args[argument]
                elif argument == "showtime_id":
                    matches = _show_matches(previous, args[argument], catalog)
                elif argument == "seat_ids" and call.name == "calculate_booking_price":
                    matches = prior.get("showtime_id") == args.get("showtime_id")
                if matches:
                    candidates.append(previous.id)
            if len(candidates) == 1:
                dependency_ids.add(candidates[0])
            elif len(candidates) > 1:
                review.append(f"c{position + 1}.{argument}: multiple possible producers {candidates}")
            elif any(previous.name == producer_name for previous in output):
                review.append(f"c{position + 1}.{argument}: prior {producer_name} cannot be linked")
            elif argument == "movie_id" and any(
                previous.name in {"get_trending_movies", "get_movie_performance"} for previous in output
            ):
                review.append(f"c{position + 1}.{argument}: ranking result cannot identify one movie")
            elif argument == "branch_id" and any(
                previous.name == "get_branch_performance" for previous in output
            ):
                review.append(f"c{position + 1}.{argument}: ranking result cannot identify one branch")
        output.append(
            call.model_copy(update={"id": f"c{position + 1}", "depends_on": tuple(sorted(dependency_ids))})
        )
    return tuple(output), tuple(review)


def annotate_sample(sample: Sample, catalog: DemoCatalog) -> tuple[Sample, tuple[str, ...]]:
    expected, review = annotate_calls(sample.expected_calls, catalog)
    alternatives = []
    for sequence in sample.alternative_calls:
        annotated, issues = annotate_calls(sequence, catalog)
        alternatives.append(annotated)
        review += issues
    # A total order exists only when each call depends on its immediate predecessor.
    ordered = len(expected) > 1 and all(
        f"c{index}" in call.depends_on for index, call in enumerate(expected[1:], 1)
    )
    parallel = len(expected) > 1 and not ordered
    return (
        sample.model_copy(
            update={
                "expected_calls": expected,
                "alternative_calls": tuple(alternatives),
                "ordered": ordered,
                "has_parallel_calls": parallel,
            }
        ),
        review,
    )
