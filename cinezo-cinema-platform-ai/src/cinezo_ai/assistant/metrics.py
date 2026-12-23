"""Process-local, bounded-label telemetry. Never accept request values as labels."""

from collections.abc import Callable
from contextvars import ContextVar
from time import perf_counter
from typing import Any

from prometheus_client import CollectorRegistry, Counter, Gauge, Histogram

REGISTRY = CollectorRegistry()
PREFIX = "cinezo_assistant_"
BUCKETS = (0.01, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 10, 30, 60, 120, 180)
requests = Counter(
    PREFIX + "requests_total", "Completed chat requests", ("role", "agent", "outcome"), registry=REGISTRY
)
request_duration = Histogram(
    PREFIX + "request_duration_seconds",
    "End-to-end chat latency",
    ("agent",),
    buckets=BUCKETS,
    registry=REGISTRY,
)
generation_duration = Histogram(
    PREFIX + "generation_duration_seconds",
    "Model invocation latency including queue",
    buckets=BUCKETS,
    registry=REGISTRY,
)
tool_duration = Histogram(
    PREFIX + "tool_call_duration_seconds", "Tool latency", ("tool",), buckets=BUCKETS, registry=REGISTRY
)
generated_tokens = Counter(PREFIX + "generated_tokens_total", "Generated token IDs", registry=REGISTRY)
prompt_tokens = Counter(PREFIX + "prompt_tokens_total", "Input token IDs", registry=REGISTRY)
tokens_per_second = Histogram(
    PREFIX + "generation_tokens_per_second",
    "Tokens per second including invocation overhead",
    buckets=(1, 5, 10, 20, 40, 80, 160, 320),
    registry=REGISTRY,
)
guards = Counter(PREFIX + "guard_triggered_total", "Deterministic decisions", ("guard",), registry=REGISTRY)
tools = Counter(PREFIX + "tool_calls_total", "Tool outcomes", ("tool", "status"), registry=REGISTRY)
parse_failures = Counter(PREFIX + "model_parse_failures_total", "Invalid model outputs", registry=REGISTRY)
model_load_seconds = Gauge(
    PREFIX + "model_load_seconds", "Last successful model load time", registry=REGISTRY
)
model_loaded = Gauge(PREFIX + "model_loaded", "Model is resident and ready", registry=REGISTRY)
inflight = Gauge(PREFIX + "inflight_requests", "Active chat requests", registry=REGISTRY)
request_failure: ContextVar[str | None] = ContextVar("assistant_failure", default=None)
http_failure: ContextVar[str | None] = ContextVar("assistant_http_failure", default=None)

TOOL_NAMES = frozenset(
    {
        "search_movies",
        "search_cinemas",
        "search_showtimes",
        "get_movie_details",
        "get_available_seats",
        "calculate_booking_price",
        "get_my_bookings",
        "search_policy",
        "get_trending_movies",
        "get_revenue_report",
        "compare_revenue_periods",
        "get_branch_performance",
        "get_movie_performance",
        "get_occupancy_report",
        "get_promotion_performance",
        "predict_occupancy",
        "forecast_revenue",
        "lookup_booking",
        "get_low_occupancy_showtimes",
        "recommend_showtime_changes",
        "suggest_promotions",
        "get_concession_performance",
        "get_marketing_brief",
        "draft_marketing_copy",
    }
)
GUARD_NAMES = frozenset(
    {
        "self_info_fallback",
        "movie_listing",
        "period_corrected",
        "ignored_late_behavior",
        "admin_default_chain",
        "unsupported_customer_clarify",
        "customer_only",
        "occupancy_to_branch_performance",
        "unauthorized_branch",
        "unauthorized",
        "clarify_branch",
        "repeated_call",
        "call_limit",
        "ungrounded_cinema",
        "ungrounded_title",
        "empty_search",
        "dropped_hallucinated_tool",
        "dialogue",
        "business_deterministic",
        "marketing_generated",
        "marketing_pii",
        "marketing_mock",
        "marketing_repair",
        "staff_reports_denied",
        "branch_context",
        "context_stitch",
        "showtime_period_fallback",
        "suppressed_unavailable",
        "seat_result_limit",
        "generic_reply_fallback",
    }
)


def guard(name: str) -> None:
    guards.labels(name if name in GUARD_NAMES else "other").inc()


class GuardEvents(list[dict[str, Any]]):
    def append(self, event: dict[str, Any]) -> None:
        guard(event.get("guard", event.get("guard_warning", "other")))
        super().append(event)


def tool[T](name: str, invoke: Callable[[], T]) -> T:
    label = name if name in TOOL_NAMES else "unknown"
    start = perf_counter()
    status = "exception"
    marker = http_failure.set(None)
    try:
        result = invoke()
        if getattr(result, "ok", False):
            payload = getattr(result, "payload", None)
            status = (
                "empty"
                if not payload or payload.get("data") == [] or payload.get("availableCount") == 0
                else "ok"
            )
        else:
            error = getattr(result, "error", None)
            status = http_failure.get() or (
                "exception"
                if error == "timeout"
                else "server_error"
                if error == "backend_error"
                else "client_error"
            )
            request_failure.set("timeout" if error == "timeout" else "error")
        return result
    except Exception:
        request_failure.set("error")
        raise
    finally:
        tools.labels(label, status).inc()
        tool_duration.labels(label).observe(perf_counter() - start)
        http_failure.reset(marker)
