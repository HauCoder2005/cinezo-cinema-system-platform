import re

from cinezo_ai.assistant.tools.bookings import paths, schemas
from cinezo_ai.assistant.tools.core.client import ApiClient, attempt
from cinezo_ai.assistant.tools.core.context import Context
from cinezo_ai.assistant.tools.core.errors import PUBLIC_ERRORS
from cinezo_ai.assistant.tools.core.params import rename
from cinezo_ai.llm import ToolCallRequest
from cinezo_ai.mock_tools import ToolResult

LOOKUP_ERRORS = {401: "booking_forbidden", 403: "booking_forbidden", 404: "booking_not_found"}


def mine(api: ApiClient, call: ToolCallRequest, context: Context) -> ToolResult:
    if not context.signed_in:
        return ToolResult(name=call.name, ok=False, error="unauthorized")
    params = rename({"page": 1, "per_page": 10} | call.arguments, paths.PARAMS)
    return attempt(
        call.name,
        lambda: schemas.my_bookings(api.get(paths.MINE, params, context.access_token)),
        PUBLIC_ERRORS,
    )


def price(api: ApiClient, call: ToolCallRequest, context: Context) -> ToolResult:
    if not context.signed_in:
        return ToolResult(name=call.name, ok=False, error="unauthorized")
    body = rename(call.arguments, paths.PARAMS)
    return attempt(
        call.name,
        lambda: schemas.booking_price(api.post(paths.PRICE, body, context.access_token)),
        PUBLIC_ERRORS,
    )


def lookup(api: ApiClient, code: str, context: Context) -> ToolResult:
    """Staff lookup by exact code; the model never chooses this one."""
    name = "lookup_booking"
    allowed = context.agent == "business" and context.role in {"ADMIN", "MANAGER", "STAFF"}
    if not allowed or not context.signed_in or not re.fullmatch(r"BK[0-9]{8}", code):
        return ToolResult(name=name, ok=False, error="booking_forbidden")
    path = paths.LOOKUP.format(code=code)
    return attempt(
        name,
        lambda: schemas.booking_data(
            api.get(path, token=context.access_token), code, context.role, context.branch_id
        ),
        LOOKUP_ERRORS,
    )
