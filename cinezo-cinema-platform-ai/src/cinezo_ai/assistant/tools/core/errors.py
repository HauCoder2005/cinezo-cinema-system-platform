"""HTTP status to tool error, shared by lookups with the same access rules."""

PUBLIC_ERRORS = {400: "invalid_arguments", 401: "unauthorized", 403: "unauthorized", 404: "not_found"}
MANAGEMENT_ERRORS = {
    400: "invalid_arguments",
    401: "unauthorized",
    403: "unauthorized_branch",
    404: "not_found",
    429: "rate_limit",
}
