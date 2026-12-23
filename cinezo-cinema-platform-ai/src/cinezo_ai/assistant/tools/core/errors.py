"""HTTP status to tool error, shared by lookups with the same access rules."""

from cinezo_ai.assistant.enums import ToolError

PUBLIC_ERRORS = {
    400: ToolError.INVALID_ARGUMENTS,
    401: ToolError.UNAUTHORIZED,
    403: ToolError.UNAUTHORIZED,
    404: ToolError.NOT_FOUND,
}
MANAGEMENT_ERRORS = {
    400: ToolError.INVALID_ARGUMENTS,
    401: ToolError.UNAUTHORIZED,
    403: ToolError.UNAUTHORIZED_BRANCH,
    404: ToolError.NOT_FOUND,
    429: ToolError.RATE_LIMIT,
}
