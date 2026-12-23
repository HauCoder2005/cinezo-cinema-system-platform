"""Vietnamese business replies. Every reporting period and metric has an explicit unit."""

from collections.abc import Sequence
from datetime import date, datetime, timedelta
from decimal import ROUND_HALF_UP, Decimal
from typing import Any
from zoneinfo import ZoneInfo

from cinezo_ai.assistant.enums import DraftSource, MovieStatus, TimeSlot, ToolError, ToolName
from cinezo_ai.mock_tools import ToolResult
from cinezo_ai.reply_renderer import vnd

SLOTS = {
    TimeSlot.MORNING: "buổi sáng",
    TimeSlot.AFTERNOON: "buổi chiều",
    TimeSlot.EVENING: "buổi tối",
    TimeSlot.LATE: "suất khuya",
}
CONFIDENCE = {"LOW": "thấp", "MEDIUM": "vừa", "HIGH": "cao"}
STATUSES = {
    MovieStatus.NOW_SHOWING: "đang chiếu",
    MovieStatus.COMING_SOON: "sắp chiếu",
    MovieStatus.ENDED: "đã ngừng chiếu",
}
WEEKDAYS = ["Thứ hai", "Thứ ba", "Thứ tư", "Thứ năm", "Thứ sáu", "Thứ bảy", "Chủ nhật"]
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


def with_branch_name(result: ToolResult, directory: Sequence[tuple[int, str, tuple[str, ...]]]) -> ToolResult:
    """Name the branch in every extended report, so a wrong scope is visible instead of just a number."""
    from cinezo_ai.assistant.tools import EXTENDED_PATHS

    if not result.ok or result.name not in EXTENDED_PATHS or "cinemaId" not in (result.payload or {}):
        return result
    payload = result.payload or {}
    ident = payload["cinemaId"]
    name = next((name for branch, name, _ in directory if branch == ident), f"Chi nhánh số {ident}")
    return result.model_copy(update={"payload": payload | {"branchName": name if ident else "Toàn chuỗi"}})


def busiest_days(days: list[dict[str, Any]], templates: dict[str, str]) -> str:
    """Best and weakest day: a single total does not help a manager plan staff or offers."""
    best, worst = max(days, key=lambda d: d["estimate"]), min(days, key=lambda d: d["estimate"])
    if best["estimate"] == worst["estimate"]:
        return ""

    def label(row: dict[str, Any]) -> str:
        day = date.fromisoformat(row["date"])
        if len(days) > 7:
            return "mỗi " + WEEKDAYS[day.weekday()].lower()
        return f"{WEEKDAYS[day.weekday()]} {day:%d/%m}"

    return "\n" + templates["forecast_days"].format(
        best=label(best),
        bestValue=vnd(best["estimate"]),
        worst=label(worst),
        worstValue=vnd(worst["estimate"]),
    )


def window(row: dict[str, Any], templates: dict[str, str]) -> str:
    values = row | {"timeSlot": SLOTS.get(row["timeSlot"], "khung giờ chưa xác định")}
    return templates["window_result"].format(
        **values, weekdayLabel=WEEKDAYS[row["weekday"] - 1], occupancy=percent(row["avgOccupancy"])
    )


def render(result: ToolResult, templates: dict[str, str]) -> str:
    if not result.ok or result.payload is None:
        return templates.get(result.error or ToolError.BACKEND_ERROR, templates["backend_error"])
    data = result.payload
    if result.name == ToolName.GET_STAFF_ON_SHIFT:
        from cinezo_ai.assistant.staff_roster import render as render_staff

        return render_staff(data)
    target = data["brief"] if result.name == ToolName.DRAFT_MARKETING_COPY else data
    heading = "" if result.name == ToolName.DRAFT_MARKETING_COPY else period(target)
    if heading and data.get("branchName"):
        heading = f"{data['branchName']}, {heading}"
    text = render_content(result, templates)
    default_basis = (
        "NET_ORDER_INCLUDING_CONCESSIONS"
        if result.name
        in {ToolName.GET_PROMOTION_PERFORMANCE, ToolName.FORECAST_REVENUE, ToolName.GET_MARKETING_BRIEF}
        else ("GROSS_CONCESSION_LINES" if result.name == ToolName.GET_CONCESSION_PERFORMANCE else "")
    )
    basis = BASES.get(target.get("revenueBasis", default_basis), "")
    return heading + text + ("\n" + basis if basis and result.name != ToolName.DRAFT_MARKETING_COPY else "")


def render_content(result: ToolResult, templates: dict[str, str]) -> str:
    name, data = result.name, result.payload or {}
    if name in {ToolName.FORECAST_REVENUE, ToolName.PREDICT_OCCUPANCY}:
        fmt = percent if name == ToolName.PREDICT_OCCUPANCY else vnd
        text = templates["forecast_result"].format(
            value=fmt(data.get("total", data.get("estimate"))),
            low=fmt(data["low"]),
            high=fmt(data["high"]),
            method=METHOD,
            weeks=data["weeksUsed"],
        )
        if name == ToolName.PREDICT_OCCUPANCY:
            text += (
                f" Sức chứa đã lên lịch: {data['scheduledCapacity']} ghế; "
                f"vé ước tính: {data['expectedTickets']}."
            )
        if data["insufficientHistory"]:
            text += " " + templates["insufficient_history"]
        if name == ToolName.FORECAST_REVENUE and data["days"]:
            text += busiest_days(data["days"], templates)
        return text
    if name == ToolName.GET_PROMOTION_PERFORMANCE:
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
    if name == ToolName.GET_LOW_OCCUPANCY_SHOWTIMES:
        return "\n".join(window(row, templates) for row in data["items"][:5]) or templates["empty"]
    if name in {ToolName.RECOMMEND_SHOWTIME_CHANGES, ToolName.SUGGEST_PROMOTIONS}:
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
    if name == ToolName.GET_CONCESSION_PERFORMANCE:
        formatted = data | {"revenue": vnd(data["revenue"]), "attachRate": percent(data["attachRate"])}
        return (
            templates["concession_result"].format(**formatted)
            + "\n"
            + "\n".join(
                f"{row['name']}: {row['quantity']}, doanh thu {vnd(row['revenue'])}"
                for row in data["items"][:5]
            )
        )
    if name == ToolName.GET_MARKETING_BRIEF:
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
    if name == ToolName.DRAFT_MARKETING_COPY:
        values = [", ".join(v) if isinstance(v, list) else v for v in data["drafts"].values()]
        source = "mô hình" if data.get("source") == DraftSource.MODEL else "mẫu dữ kiện"
        return templates["draft_notice"] + f"\nNguồn: {source}.\n" + "\n".join(values)
    return templates["empty"]
