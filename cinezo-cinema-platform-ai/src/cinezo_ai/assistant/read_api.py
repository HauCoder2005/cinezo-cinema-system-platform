"""Whitelist read responses; reject malformed values and backend scope mismatches."""

from datetime import date, datetime
from typing import Any

from pydantic import BaseModel, ConfigDict, Field, NonNegativeInt, PositiveInt


class ReadData(BaseModel):
    model_config = ConfigDict(strict=True)


class OccupancyMovie(ReadData):
    movieId: PositiveInt
    title: str
    totalShowtimes: NonNegativeInt
    soldSeats: NonNegativeInt
    totalCapacity: NonNegativeInt
    occupancyPercent: float = Field(ge=0, allow_inf_nan=False)


class OccupancyData(ReadData):
    startDate: str
    endDate: str
    cinemaId: PositiveInt | None
    cinemaName: str
    totalShowtimes: NonNegativeInt
    totalCapacity: NonNegativeInt
    soldSeats: NonNegativeInt
    occupancyPercent: float = Field(ge=0, allow_inf_nan=False)
    topMovies: list[OccupancyMovie]


def occupancy_data(raw: Any, start: str, end: str, branch: int | None) -> dict[str, Any]:
    data = OccupancyData.model_validate(raw["data"])
    if (data.startDate, data.endDate, data.cinemaId) != (start, end, branch):
        raise ValueError("occupancy scope mismatch")
    date.fromisoformat(data.startDate)
    date.fromisoformat(data.endDate)
    return data.model_dump()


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
    if data.bookingCode != code or (role != "ADMIN" and data.cinemaId != branch):
        raise ValueError("booking scope mismatch")
    datetime.fromisoformat(data.startTime)
    if data.createdAt:
        datetime.fromisoformat(data.createdAt)
    return data.model_dump()
