"""Vietnamese business replies. Every reporting period and metric has an explicit unit."""

from datetime import date, datetime, timedelta
from decimal import ROUND_HALF_UP, Decimal
from typing import Any
from zoneinfo import ZoneInfo

from cinezo_ai.mock_tools import ToolResult
from cinezo_ai.reply_renderer import vnd

SLOTS = {"MORNING": "buổi sáng", "AFTERNOON": "buổi chiều", "EVENING": "buổi tối", "LATE": "suất khuya"}
CONFIDENCE = {"LOW": "thấp", "MEDIUM": "vừa", "HIGH": "cao"}
STATUSES = {"NOW_SHOWING": "đang chiếu", "COMING_SOON": "sắp chiếu", "ENDED": "đã ngừng chiếu"}
METHOD = "trung bình cùng thứ trong 8 tuần gần nhất"
BASES = {
    "NET_ORDER_INCLUDING_CONCESSIONS": "Thực thu đơn hàng, gồm vé và bắp nước sau giảm giá.",
    "GROSS_CONCESSION_LINES": "Doanh thu dòng bắp nước trước giảm giá chung của đơn.",
}


def percent(value: Any, *, scale: int = 100) -> str:
    amount = (Decimal(str(value)) * scale).quantize(Decimal("0.1"), rounding=ROUND_HALF_UP)
    return format(amount, "f").rstrip("0").rstrip(".").replace(".", ",") + "%"


def date_label(value: str) -> str:
    return date.fromisoformat(value).strftime("%d/%m/%Y")


def period(data: dict[str, Any]) -> str:
    start, end = data.get("startDate"), data.get("endDate")
    if not start and data.get("days"):
        start, end = data["days"][0]["date"], data["days"][-1]["date"]
    if not start and data.get("date"):
        start = end = data["date"]
    if not start and "weeks" in data:
        today = datetime.now(ZoneInfo("Asia/Ho_Chi_Minh")).date()
        last = today - timedelta(days=today.weekday() + 1)
        start, end = (last - timedelta(weeks=data["weeks"]) + timedelta(days=1)).isoformat(), last.isoformat()
    return f"{date_label(start)}–{date_label(end)}\n" if start and end else ""


def window(row: dict[str, Any], templates: dict[str, str]) -> str:
    weekdays = ["Thứ hai", "Thứ ba", "Thứ tư", "Thứ năm", "Thứ sáu", "Thứ bảy", "Chủ nhật"]
    values = row | {"timeSlot": SLOTS.get(row["timeSlot"], "khung giờ chưa xác định")}
    return templates["window_result"].format(
        **values, weekdayLabel=weekdays[row["weekday"] - 1], occupancy=percent(row["avgOccupancy"])
    )


def render(result: ToolResult, templates: dict[str, str]) -> str:
    if not result.ok or result.payload is None:
        return templates.get(result.error or "backend_error", templates["backend_error"])
    data = result.payload
    target = data["brief"] if result.name == "draft_marketing_copy" else data
    heading = "" if result.name == "draft_marketing_copy" else period(target)
    text = render_content(result, templates)
    default_basis = (
        "NET_ORDER_INCLUDING_CONCESSIONS"
        if result.name in {"get_promotion_performance", "forecast_revenue", "get_marketing_brief"}
        else ("GROSS_CONCESSION_LINES" if result.name == "get_concession_performance" else "")
    )
    basis = BASES.get(target.get("revenueBasis", default_basis), "")
    return heading + text + ("\n" + basis if basis and result.name != "draft_marketing_copy" else "")


def render_content(result: ToolResult, templates: dict[str, str]) -> str:
    name, data = result.name, result.payload or {}
    if name in {"forecast_revenue", "predict_occupancy"}:
        fmt = percent if name == "predict_occupancy" else vnd
        text = templates["forecast_result"].format(
            value=fmt(data.get("total", data.get("estimate"))),
            low=fmt(data["low"]),
            high=fmt(data["high"]),
            method=METHOD,
            weeks=data["weeksUsed"],
        )
        if name == "predict_occupancy":
            text += (
                f" Sức chứa đã lên lịch: {data['scheduledCapacity']} ghế; "
                f"vé ước tính: {data['expectedTickets']}."
            )
        if data["insufficientHistory"]:
            text += " " + templates["insufficient_history"]
        return text
    if name == "get_promotion_performance":
        formatted = data | {k: vnd(data[k]) for k in ("totalDiscount", "grossRevenue", "netRevenue")}
        formatted["promotionShare"] = percent(data["promotionShare"])
        return (
            templates["promotion_result"].format(**formatted)
            + "\n"
            + "\n".join(
                f"{r['code']}: {r['uses']} lượt, giảm {vnd(r['totalDiscount'])}, "
                f"thực thu {vnd(r['netRevenue'])}"
                for r in data["promotions"][:5]
            )
        )
    if name == "get_low_occupancy_showtimes":
        return "\n".join(window(row, templates) for row in data["items"][:5]) or templates["empty"]
    if name in {"recommend_showtime_changes", "suggest_promotions"}:
        lines = []
        for row in data["items"][:5]:
            band = (
                f"; gợi ý giảm {row['discountLowPercent']}–{row['discountHighPercent']}%"
                if row["discountLowPercent"] is not None
                else ""
            )
            lines.append(
                templates["recommendation_result"].format(
                    action=templates.get(row["action"], "Cân nhắc điều chỉnh"),
                    reason=templates.get(row["reasonKey"], "Theo dữ liệu quan sát"),
                    window=window(row["evidence"], templates),
                    confidence=CONFIDENCE.get(row["confidence"], "chưa rõ"),
                    band=band,
                )
            )
        if data.get("promotionEffect"):
            effect = data["promotionEffect"]
            formatted = effect | {k: vnd(effect[k]) for k in ("promotionAverageNet", "otherAverageNet")}
            formatted["method"] = "so sánh thực thu trung bình mỗi đơn đã thanh toán"
            lines.append(templates["promotion_observation"].format(**formatted))
        return "\n".join(lines) or templates["empty"]
    if name == "get_concession_performance":
        formatted = data | {"revenue": vnd(data["revenue"]), "attachRate": percent(data["attachRate"])}
        return (
            templates["concession_result"].format(**formatted)
            + "\n"
            + "\n".join(
                f"{row['name']}: {row['quantity']}, doanh thu {vnd(row['revenue'])}"
                for row in data["items"][:5]
            )
        )
    if name == "get_marketing_brief":
        movie = data["movie"]
        return (
            templates["brief_result"].format(
                title=movie["title"],
                tickets=data["tickets"],
                revenue=vnd(data["netRevenue"]),
                upcoming=data["upcomingShowtimes"],
            )
            + "\n"
            + "\n".join(window(row, templates) for row in data["bestWindows"][:5])
        )
    if name == "draft_marketing_copy":
        values = [", ".join(v) if isinstance(v, list) else v for v in data["drafts"].values()]
        source = "mô hình" if data.get("source") == "model" else "mẫu dữ kiện"
        return templates["draft_notice"] + f"\nNguồn: {source}.\n" + "\n".join(values)
    return templates["empty"]
