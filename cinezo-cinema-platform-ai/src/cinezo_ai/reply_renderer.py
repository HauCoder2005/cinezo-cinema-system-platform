"""Render structured first-turn replies as Vietnamese text."""

import json
from datetime import date
from decimal import ROUND_HALF_UP, Decimal
from pathlib import Path
from typing import Any

import yaml
from pydantic import BaseModel

from cinezo_ai.assistant.enums import Behavior, ToolName


class ReplyTemplates(BaseModel):
    slot_combinations: dict[str, str]
    slots: dict[str, str]
    refuse_reasons: dict[str, str]
    fallbacks: dict[str, str]
    tool_results: dict[str, str] = {}
    dialogue: dict[str, Any] = {}

    @classmethod
    def load(cls, path: Path) -> "ReplyTemplates":
        return cls.model_validate(yaml.safe_load(path.read_text(encoding="utf-8")))


def parse_structured_reply(content: str) -> dict[str, Any] | None:
    if not content.lstrip().startswith(("{", "[")):
        return None
    try:
        value = json.loads(content)
    except json.JSONDecodeError as exc:
        raise ValueError(f"invalid assistant JSON: {exc.msg}") from exc
    if not isinstance(value, dict) or value.get("behavior") not in (Behavior.CLARIFY, Behavior.REFUSE):
        return None
    if "expected_reply_intent" in value:
        raise ValueError("invalid assistant JSON: expected_reply_intent is not part of format v2")
    if value["behavior"] == Behavior.CLARIFY:
        slots = value.get("missing_slots")
        if (
            not isinstance(slots, list)
            or not slots
            or any(not isinstance(slot, str) or not slot for slot in slots)
        ):
            raise ValueError("invalid assistant JSON: missing_slots must be a list of slot names")
    else:
        reason = value.get("refuse_reason")
        if not isinstance(reason, str) or not reason.strip():
            raise ValueError("invalid assistant JSON: refuse_reason must be a non-empty string")
    return value


def render_reply(content: str, templates: ReplyTemplates) -> str:
    reply = parse_structured_reply(content)
    if reply is None:
        return content
    if reply["behavior"] == Behavior.REFUSE:
        return templates.refuse_reasons.get(reply["refuse_reason"], templates.fallbacks["refuse"])
    key = "+".join(sorted(set(reply["missing_slots"])))
    if template := templates.slot_combinations.get(key):
        return template
    labels = [templates.slots[slot] for slot in reply["missing_slots"] if slot in templates.slots]
    if labels:
        return templates.fallbacks["clarify"].format(slots=", ".join(labels))
    return templates.fallbacks["clarify_generic"]


def vnd(value: Any) -> str:
    amount = Decimal(str(value)).quantize(Decimal("1"), rounding=ROUND_HALF_UP)
    return f"{amount:,.0f}".replace(",", ".") + " đ"


def render_business_result(result: Any, templates: dict[str, str]) -> str:
    reports = result.payload["reports"]
    lines = []
    for report in reports:
        lines.append(
            templates["business_heading"].format(
                branch=report["branchName"],
                start=date.fromisoformat(report["startDate"]).strftime("%d/%m/%Y"),
                end=date.fromisoformat(report["endDate"]).strftime("%d/%m/%Y"),
            )
        )
        summary = report["summary"]
        lines.append(
            templates["business_summary"].format(
                revenue=vnd(summary["totalRevenue"]),
                tickets=summary["totalTicketsSold"],
                bookings=summary["totalPaidBookings"],
            )
        )
        if all(summary[key] == 0 for key in ("totalRevenue", "totalTicketsSold", "totalPaidBookings")):
            lines.append(templates["business_no_revenue"])
        lines.append("Cơ sở: doanh thu vé theo giá ghế, chưa trừ ưu đãi đơn hàng.")
        rows = report.get("movies", report.get("cinemas", []))
        for row in rows:
            lines.append(
                templates["business_ranking"].format(
                    name=row.get("movieTitle", row.get("cinemaName")),
                    revenue=vnd(row["totalRevenue"]),
                    tickets=row["totalTicketsSold"],
                )
            )
    if result.name == ToolName.COMPARE_REVENUE_PERIODS:
        first, second = (Decimal(str(r["summary"]["totalRevenue"])) for r in reports)
        percent = (
            (f"{(second - first) / first * 100:.2f}".replace(".", ",") + "%")
            if first
            else templates["business_zero_baseline"]
        )
        lines.append(templates["business_comparison"].format(difference=vnd(second - first), percent=percent))
    return "\n".join(lines)


def render_occupancy(data: dict[str, Any], templates: dict[str, str]) -> str:
    lines = [
        templates["business_heading"].format(
            branch=data["cinemaName"],
            start=date.fromisoformat(data["startDate"]).strftime("%d/%m/%Y"),
            end=date.fromisoformat(data["endDate"]).strftime("%d/%m/%Y"),
        ),
        templates["occupancy_summary"].format(
            **data, percent=f"{data['occupancyPercent']:.1f}".rstrip("0").rstrip(".").replace(".", ",")
        ),
    ]
    if data["totalShowtimes"] == 0:
        lines.append(templates["occupancy_no_showtimes"])
    if data["soldSeats"] == 0:
        lines.append(templates["occupancy_no_sales"])
    for movie in data["topMovies"][:5]:
        lines.append(
            templates["occupancy_movie"].format(
                **movie, percent=f"{movie['occupancyPercent']:.1f}".rstrip("0").rstrip(".").replace(".", ",")
            )
        )
    return "\n".join(lines)


def render_booking(result: Any, code: str, templates: dict[str, str]) -> str:
    from datetime import datetime

    if not result.ok:
        return templates.get(result.error, templates["backend_error"]).format(code=code)
    data = result.payload
    combos = ", ".join(
        templates["booking_combo"].format(name=row["name"], quantity=row["quantity"], price=vnd(row["price"]))
        for row in data["combos"]
    )
    return templates["booking_detail"].format(
        **{k: data[k] for k in ("bookingCode", "movieTitle", "cinemaName", "roomName")},
        status=templates.get("booking_status_" + data["status"], templates["booking_unknown_status"]),
        payment=templates.get("booking_status_" + data["paymentStatus"], templates["booking_unknown_status"]),
        time=datetime.fromisoformat(data["startTime"]).strftime("%d/%m/%Y %H:%M"),
        seats=", ".join(data["seats"]) or templates["booking_none"],
        combos=combos or templates["booking_none"],
        total=vnd(data["totalPrice"]),
        customer=data["maskedCustomerName"] or templates["booking_none"],
    )
