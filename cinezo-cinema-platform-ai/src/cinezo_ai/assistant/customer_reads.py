"""Format two direct public lookups without asking the model to interpret prices or offers."""

from datetime import datetime
from zoneinfo import ZoneInfo

from cinezo_ai.assistant import metrics
from cinezo_ai.assistant.enums import Behavior, ToolName
from cinezo_ai.assistant.tools import Context, Executor
from cinezo_ai.llm import ToolCallRequest
from cinezo_ai.mock_tools import ToolResult
from cinezo_ai.reply_renderer import vnd


def render(result: ToolResult, templates: dict[str, str]) -> str:
    if not result.ok or result.payload is None:
        return templates.get(result.error or "", templates["backend_error"])
    rows = result.payload["data"]
    if result.name == ToolName.GET_CONCESSION_MENU:
        return (
            "\n".join(
                templates["menu_item"].format(name=row["name"], price=vnd(row["price"])) for row in rows[:8]
            )
            or templates["menu_empty"]
        )
    lines = []
    for row in rows[:5]:
        discount = (
            f"{row['discountValue']:g}%" if row["discountType"] == "PERCENT" else vnd(row["discountValue"])
        )
        status = (
            templates["voucher_active"]
            if row["status"] == "ACTIVE"
            else templates["voucher_upcoming"].format(date=local_date(row["startAt"]))
        )
        lines.append(
            templates["voucher_offer"].format(
                code=row["code"],
                discount=discount,
                minimum=vnd(row["minOrderAmount"]),
                end=local_date(row["endAt"]),
                status=status,
            )
        )
    return "\n".join(lines) or templates["vouchers_empty"]


def local_date(value: str) -> str:
    return (
        datetime.fromisoformat(value).astimezone(ZoneInfo("Asia/Ho_Chi_Minh")).strftime("%d/%m/%Y %H:%M:%S")
    )


def execute(
    name: str, context: Context, executor: Executor, templates: dict[str, str]
) -> tuple[str, str, list[ToolCallRequest], list[ToolResult]]:
    call = ToolCallRequest(name=name, arguments={})
    result = metrics.tool(name, lambda: executor.execute(call, context))
    return render(result, templates), Behavior.TOOL if result.ok else Behavior.CHAT, [call], [result]
