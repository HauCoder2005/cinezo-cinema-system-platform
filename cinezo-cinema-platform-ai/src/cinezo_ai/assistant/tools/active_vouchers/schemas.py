from datetime import datetime
from typing import Annotated, Any, Literal
from zoneinfo import ZoneInfo

from pydantic import Field, FiniteFloat

from cinezo_ai.assistant.tools.core.parsing import ReadData, records

ZONE = ZoneInfo("Asia/Ho_Chi_Minh")


class Offer(ReadData):
    code: Annotated[str, Field(min_length=1)]
    discountType: Literal["PERCENT", "AMOUNT"]
    discountValue: Annotated[FiniteFloat, Field(gt=0)]
    minOrderAmount: Annotated[FiniteFloat, Field(ge=0)] | None = None
    startAt: str | None
    endAt: str
    status: Literal["ACTIVE", "UPCOMING"]


def business_time(value: str) -> datetime:
    parsed = datetime.fromisoformat(value)
    return parsed.replace(tzinfo=ZONE) if parsed.tzinfo is None else parsed.astimezone(ZONE)


def offers(raw: Any) -> dict[str, Any]:
    now = datetime.now(ZONE)
    selected = []
    for raw_row in records(raw["data"]):
        row = Offer.model_validate(raw_row)
        if row.discountType == "PERCENT" and not 1 <= row.discountValue <= 100:
            raise ValueError("invalid percentage")
        end = business_time(row.endAt)
        start = business_time(row.startAt) if row.startAt else None
        if end <= now or (start is not None and end <= start):
            continue
        row.status = "UPCOMING" if start is not None and start > now else "ACTIVE"
        row.startAt = start.isoformat() if start else None
        row.endAt = end.isoformat()
        row.minOrderAmount = row.minOrderAmount or 0
        selected.append(row.model_dump())
    selected.sort(
        key=lambda r: (
            r["status"] != "ACTIVE",
            r["startAt"] if r["status"] == "UPCOMING" else r["endAt"],
            r["code"],
        )
    )
    return {"data": selected[:5]}
