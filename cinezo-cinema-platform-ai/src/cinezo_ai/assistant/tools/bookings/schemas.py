"""Booking data. Customer fields stay masked."""

from datetime import datetime
from typing import Any

from pydantic import Field, NonNegativeInt, PositiveInt

from cinezo_ai.assistant.enums import Role
from cinezo_ai.assistant.tools.core.parsing import ReadData, project, records


class Concession(ReadData):
    name: str
    quantity: NonNegativeInt
    price: float = Field(ge=0, allow_inf_nan=False)


class BookingData(ReadData):
    bookingCode: str
    status: str
    paymentStatus: str
    movieTitle: str
    cinemaId: PositiveInt
    cinemaName: str
    roomName: str
    startTime: str
    seats: list[str]
    combos: list[Concession]
    totalPrice: float = Field(ge=0, allow_inf_nan=False)
    createdAt: str | None
    maskedCustomerName: str | None


def booking_data(raw: Any, code: str, role: str, branch: int | None) -> dict[str, Any]:
    data = BookingData.model_validate(raw["data"])
    if data.bookingCode != code or (role != Role.ADMIN and data.cinemaId != branch):
        raise ValueError("booking scope mismatch")
    datetime.fromisoformat(data.startTime)
    if data.createdAt:
        datetime.fromisoformat(data.createdAt)
    return data.model_dump()


def my_bookings(raw: Any) -> dict[str, Any]:
    fields = ("movieTitle", "bookingCode", "status")
    return {"data": [project(row, fields) for row in records(raw["data"])[:20]]}


def booking_price(raw: Any) -> dict[str, Any]:
    data = project(raw, ("basePrice", "seatExtraPrice", "comboPrice", "totalPrice"))
    for key in ("productPrice", "holidaySurcharge", "discountAmount"):
        if key in raw:
            data.update(project(raw, (key,)))
    return data
