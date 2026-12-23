"""Which category answers each tool. A new tool needs one line here plus its category folder."""

from collections.abc import Callable
from typing import Any

from cinezo_ai.assistant.tools.bookings import handler as bookings
from cinezo_ai.assistant.tools.bookings import schemas as booking_data
from cinezo_ai.assistant.tools.cinemas import handler as cinemas
from cinezo_ai.assistant.tools.cinemas import schemas as cinema_data
from cinezo_ai.assistant.tools.core.client import ApiClient
from cinezo_ai.assistant.tools.core.context import Context
from cinezo_ai.assistant.tools.insights import handler as insights
from cinezo_ai.assistant.tools.insights.paths import INSIGHT_PATHS
from cinezo_ai.assistant.tools.marketing import handler as marketing
from cinezo_ai.assistant.tools.marketing.paths import MARKETING_PATHS
from cinezo_ai.assistant.tools.movies import handler as movies
from cinezo_ai.assistant.tools.movies import schemas as movie_data
from cinezo_ai.assistant.tools.policies import handler as policies
from cinezo_ai.assistant.tools.reports import handler as reports
from cinezo_ai.assistant.tools.reports.paths import REPORT_PATHS
from cinezo_ai.assistant.tools.showtimes import handler as showtimes
from cinezo_ai.assistant.tools.showtimes import schemas as showtime_data
from cinezo_ai.llm import ToolCallRequest
from cinezo_ai.mock_tools import ToolResult

Handler = Callable[[ApiClient, ToolCallRequest, Context], ToolResult]

CUSTOMER_HANDLERS: dict[str, Handler] = {
    "search_movies": movies.search,
    "get_movie_details": movies.details,
    "get_trending_movies": movies.trending,
    "search_cinemas": cinemas.search,
    "search_showtimes": showtimes.search,
    "get_available_seats": showtimes.available_seats,
    "get_my_bookings": bookings.mine,
    "calculate_booking_price": bookings.price,
    "search_policy": policies.search,
}
REVENUE_HANDLERS: dict[str, Handler] = {
    "get_revenue_report": reports.revenue,
    "compare_revenue_periods": reports.revenue,
    "get_branch_performance": reports.revenue,
    "get_movie_performance": reports.revenue,
    "get_occupancy_report": reports.occupancy,
}
EXTENDED_HANDLERS: dict[str, Handler] = {
    **dict.fromkeys(REPORT_PATHS, reports.extended),
    **dict.fromkeys(INSIGHT_PATHS, insights.read),
    "get_marketing_brief": marketing.brief,
    "draft_marketing_copy": marketing.draft,
}
HANDLERS: dict[str, dict[str, Handler]] = {
    "customer": CUSTOMER_HANDLERS,
    "business": REVENUE_HANDLERS | EXTENDED_HANDLERS,
}

EXTENDED_PATHS = REPORT_PATHS | INSIGHT_PATHS | MARKETING_PATHS
BUSINESS_REPORTS = frozenset(REVENUE_HANDLERS)
BUSINESS_TOOLS = BUSINESS_REPORTS | frozenset(EXTENDED_HANDLERS)

CUSTOMER_PARSERS: dict[str, Callable[[Any], dict[str, Any]]] = {
    "search_movies": movie_data.movies,
    "get_movie_details": movie_data.movie_details,
    "search_cinemas": cinema_data.cinemas,
    "search_showtimes": showtime_data.showtimes,
    "get_available_seats": showtime_data.available_seats,
    "get_my_bookings": booking_data.my_bookings,
    "calculate_booking_price": booking_data.booking_price,
}


def result(name: str, raw: Any) -> ToolResult:
    """Apply the live checks to demo data, so the mock cannot show what the backend may not."""
    try:
        return ToolResult(name=name, ok=True, payload=CUSTOMER_PARSERS[name](raw))
    except (KeyError, TypeError, ValueError):
        return ToolResult(name=name, ok=False, error="backend_error")
