"""Which category answers each tool. A new tool needs one line here plus its category folder."""

from collections.abc import Callable
from typing import Any

from cinezo_ai.assistant.enums import Agent, ToolError, ToolName
from cinezo_ai.assistant.tools.active_vouchers import handler as active_vouchers
from cinezo_ai.assistant.tools.bookings import handler as bookings
from cinezo_ai.assistant.tools.bookings import schemas as booking_data
from cinezo_ai.assistant.tools.cinemas import handler as cinemas
from cinezo_ai.assistant.tools.cinemas import schemas as cinema_data
from cinezo_ai.assistant.tools.concession_menu import handler as concession_menu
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
from cinezo_ai.assistant.tools.staff import handler as staff
from cinezo_ai.assistant.tools.staff.paths import STAFF_PATHS
from cinezo_ai.llm import ToolCallRequest
from cinezo_ai.mock_tools import ToolResult

Handler = Callable[[ApiClient, ToolCallRequest, Context], ToolResult]
PUBLIC_HANDLERS: dict[str, Handler] = {
    ToolName.GET_ACTIVE_VOUCHERS: active_vouchers.read,
    ToolName.GET_CONCESSION_MENU: concession_menu.read,
}

CUSTOMER_HANDLERS: dict[str, Handler] = {
    **PUBLIC_HANDLERS,
    ToolName.SEARCH_MOVIES: movies.search,
    ToolName.GET_MOVIE_DETAILS: movies.details,
    ToolName.GET_TRENDING_MOVIES: movies.trending,
    ToolName.SEARCH_CINEMAS: cinemas.search,
    ToolName.SEARCH_SHOWTIMES: showtimes.search,
    ToolName.GET_AVAILABLE_SEATS: showtimes.available_seats,
    ToolName.GET_MY_BOOKINGS: bookings.mine,
    ToolName.CALCULATE_BOOKING_PRICE: bookings.price,
    ToolName.SEARCH_POLICY: policies.search,
}
REVENUE_HANDLERS: dict[str, Handler] = {
    ToolName.GET_REVENUE_REPORT: reports.revenue,
    ToolName.COMPARE_REVENUE_PERIODS: reports.revenue,
    ToolName.GET_BRANCH_PERFORMANCE: reports.revenue,
    ToolName.GET_MOVIE_PERFORMANCE: reports.revenue,
    ToolName.GET_OCCUPANCY_REPORT: reports.occupancy,
}
EXTENDED_HANDLERS: dict[str, Handler] = {
    **dict.fromkeys(REPORT_PATHS, reports.extended),
    **dict.fromkeys(INSIGHT_PATHS, insights.read),
    ToolName.GET_MARKETING_BRIEF: marketing.brief,
    ToolName.DRAFT_MARKETING_COPY: marketing.draft,
    ToolName.GET_STAFF_ON_SHIFT: staff.read,
}
HANDLERS: dict[str, dict[str, Handler]] = {
    Agent.CUSTOMER: CUSTOMER_HANDLERS,
    Agent.BUSINESS: REVENUE_HANDLERS | EXTENDED_HANDLERS | PUBLIC_HANDLERS,
}

EXTENDED_PATHS = REPORT_PATHS | INSIGHT_PATHS | MARKETING_PATHS | STAFF_PATHS
BUSINESS_REPORTS = frozenset(REVENUE_HANDLERS)
BUSINESS_TOOLS = BUSINESS_REPORTS | frozenset(EXTENDED_HANDLERS)

CUSTOMER_PARSERS: dict[str, Callable[[Any], dict[str, Any]]] = {
    ToolName.SEARCH_MOVIES: movie_data.movies,
    ToolName.GET_MOVIE_DETAILS: movie_data.movie_details,
    ToolName.SEARCH_CINEMAS: cinema_data.cinemas,
    ToolName.SEARCH_SHOWTIMES: showtime_data.showtimes,
    ToolName.GET_AVAILABLE_SEATS: showtime_data.available_seats,
    ToolName.GET_MY_BOOKINGS: booking_data.my_bookings,
    ToolName.CALCULATE_BOOKING_PRICE: booking_data.booking_price,
}


def result(name: str, raw: Any) -> ToolResult:
    """Apply the live checks to demo data, so the mock cannot show what the backend may not."""
    try:
        return ToolResult(name=name, ok=True, payload=CUSTOMER_PARSERS[name](raw))
    except (KeyError, TypeError, ValueError):
        return ToolResult(name=name, ok=False, error=ToolError.BACKEND_ERROR)
