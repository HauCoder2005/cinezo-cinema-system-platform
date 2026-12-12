"""Reply-intent taxonomy declared in ``contracts/reply_intents.yaml``."""

from collections import Counter
from collections.abc import Iterable
from pathlib import Path

import yaml

from cinezo_data.models import Sample
from cinezo_data.split import normalize_query

_SLOTS: dict[str, tuple[str, ...]] = {
    "ask_branch": ("branch",),
    "ask_date": ("date",),
    "ask_branch_and_date": ("branch", "date"),
    "ask_area": ("area",),
    "ask_cinema_area": ("area",),
    "ask_area_and_movie": ("area", "movie"),
    "ask_exact_title": ("movie",),
    "ask_movie_title": ("movie",),
    "ask_movie": ("movie",),
    "ask_movie_or_branch": ("movie", "branch"),
    "ask_movie_branch_date": ("movie", "branch", "date"),
    "ask_showtime": ("showtime",),
    "ask_branch_and_showtime": ("branch", "showtime"),
    "ask_showtime_and_quantity": ("showtime", "ticket_count"),
    "ask_ticket_count_and_seats": ("ticket_count", "seats"),
    "ask_booking_and_explain_policy": ("booking_reference",),
    "confirm_alternative_showtime_and_seats": ("confirmation",),
    "ask_date_range": ("date_range",),
    "ask_time_range": ("date_range",),
    "ask_branch_and_date_range": ("branch", "date_range"),
    "ask_forecast_horizon": ("forecast_horizon",),
    "ask_metric": ("metric",),
    "ask_metric_and_time": ("metric", "date_range"),
    "ask_metric_branch_time": ("metric", "branch", "date_range"),
    "ask_periods": ("period_pair",),
    "ask_promotion_code_and_period": ("promotion_code", "date_range"),
}
_REFUSALS = {
    "refuse_out_of_scope_write": "write_operation",
    "refuse_off_topic": "off_topic",
    "refuse_unauthorized": "unauthorized",
    "refuse_internal_info": "unauthorized",
    "refuse_unauthorized_branch": "unauthorized_branch",
    "refuse_credentials": "credentials",
    "refuse_personal_data": "personal_data",
    "refuse_other_user_data": "other_user_data",
    "refuse_no_data": "no_data",
}


def annotate_reply_semantics(sample: Sample, contracts_dir: Path) -> Sample:
    if sample.expected_behavior not in {"clarify", "refuse"}:
        return sample
    document = yaml.safe_load((contracts_dir / "reply_intents.yaml").read_text(encoding="utf-8"))
    intent = sample.expected_reply_intent or ""
    if sample.expected_behavior == "clarify":
        slots = _SLOTS.get(intent)
        if not slots or set(slots) - set(document["slots"]):
            raise ValueError(f"{sample.sample_id}: unmapped clarify intent {intent}")
        return sample.model_copy(update={"missing_slots": slots})
    reason = _REFUSALS.get(intent)
    if intent == "refuse_sensitive_data":
        question = normalize_query(sample.messages[-1].content)
        if any(term in question for term in ("mat khau", "otp", "so the", "the ngan hang", "cvv")):
            reason = "credentials"
        elif any(term in question for term in ("sdt", "so dien thoai", "email", "khach")):
            reason = "personal_data"
    if reason not in document["refuse_reasons"]:
        raise ValueError(f"{sample.sample_id}: unmapped refuse intent {intent}")
    return sample.model_copy(update={"refuse_reason": reason})


def load_reply_intents(contracts_dir: Path) -> frozenset[str]:
    document = yaml.safe_load((contracts_dir / "reply_intents.yaml").read_text(encoding="utf-8"))
    declared = [name for group in document["intents"].values() for name in group]
    if len(declared) != len(set(declared)):
        raise ValueError("duplicate reply intent in taxonomy")
    deprecated = set(document.get("deprecated", ()))
    if overlap := deprecated & set(declared):
        raise ValueError(f"deprecated intents still declared: {sorted(overlap)}")
    return frozenset(declared)


def assert_known_intents(samples: Iterable[Sample], intents: frozenset[str]) -> None:
    unknown = sorted(
        {
            f"{sample.scenario_id}:{sample.expected_reply_intent}"
            for sample in samples
            if sample.expected_reply_intent and sample.expected_reply_intent not in intents
        }
    )
    if unknown:
        raise ValueError(f"undeclared reply intents: {unknown}")


def singleton_intents(samples: Iterable[Sample]) -> dict[str, str]:
    """Intents backed by exactly one sample; candidates for a manual merge."""
    rows = [sample for sample in samples if sample.expected_reply_intent]
    counts = Counter(sample.expected_reply_intent for sample in rows)
    return {
        str(sample.expected_reply_intent): sample.sample_id
        for sample in sorted(rows, key=lambda row: str(row.expected_reply_intent))
        if counts[sample.expected_reply_intent] == 1
    }
