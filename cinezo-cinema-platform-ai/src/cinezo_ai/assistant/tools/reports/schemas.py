"""Revenue, occupancy, promotion, forecast and concession reports."""

import math
from datetime import date
from typing import Any

from pydantic import Field, NonNegativeInt, PositiveInt

from cinezo_ai.assistant.tools.core.parsing import ReadData, records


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


class Promotion(ReadData):
    code: str
    uses: NonNegativeInt
    totalDiscount: float = Field(ge=0, allow_inf_nan=False)
    grossRevenue: float = Field(ge=0, allow_inf_nan=False)
    netRevenue: float = Field(ge=0, allow_inf_nan=False)


class Promotions(ReadData):
    revenueBasis: str = "NET_ORDER_INCLUDING_CONCESSIONS"
    startDate: str
    endDate: str
    cinemaId: PositiveInt | None
    paidBookings: NonNegativeInt
    promotedBookings: NonNegativeInt
    promotionShare: float = Field(ge=0, le=1, allow_inf_nan=False)
    totalDiscount: float = Field(ge=0, allow_inf_nan=False)
    grossRevenue: float = Field(ge=0, allow_inf_nan=False)
    netRevenue: float = Field(ge=0, allow_inf_nan=False)
    promotions: list[Promotion]


class ForecastDay(ReadData):
    date: str
    estimate: float = Field(ge=0, allow_inf_nan=False)
    low: float = Field(ge=0, allow_inf_nan=False)
    high: float = Field(ge=0, allow_inf_nan=False)
    weeksUsed: int = Field(ge=0, le=8)
    insufficientHistory: bool


class RevenueForecast(ReadData):
    revenueBasis: str = "NET_ORDER_INCLUDING_CONCESSIONS"
    cinemaId: PositiveInt | None
    method: str
    weeksUsed: int = Field(ge=0, le=8)
    insufficientHistory: bool
    total: float = Field(ge=0, allow_inf_nan=False)
    low: float = Field(ge=0, allow_inf_nan=False)
    high: float = Field(ge=0, allow_inf_nan=False)
    days: list[ForecastDay]


class OccupancyForecast(ForecastDay):
    cinemaId: PositiveInt | None
    movieId: PositiveInt | None
    method: str
    estimate: float = Field(ge=0, le=1, allow_inf_nan=False)
    low: float = Field(ge=0, le=1, allow_inf_nan=False)
    high: float = Field(ge=0, le=1, allow_inf_nan=False)
    scheduledCapacity: NonNegativeInt
    expectedTickets: NonNegativeInt


class Item(ReadData):
    kind: str
    itemId: PositiveInt
    name: str
    quantity: NonNegativeInt
    revenue: float = Field(ge=0, allow_inf_nan=False)


class Concessions(ReadData):
    revenueBasis: str = "GROSS_CONCESSION_LINES"
    startDate: str
    endDate: str
    cinemaId: PositiveInt | None
    ticketOrders: NonNegativeInt
    ordersWithConcessions: NonNegativeInt
    attachRate: float = Field(ge=0, le=1, allow_inf_nan=False)
    revenue: float = Field(ge=0, allow_inf_nan=False)
    items: list[Item]


def business_metrics(row: dict[str, Any], labels: tuple[str, ...] = ()) -> dict[str, Any]:
    selected = {}
    for key in (*labels, "totalRevenue", "totalTicketsSold", "totalPaidBookings"):
        value = row[key]
        if key.endswith(("Name", "Title")):
            if not isinstance(value, str) or not value.strip():
                raise ValueError("invalid label")
        elif isinstance(value, bool) or not isinstance(value, int | float) or not math.isfinite(value):
            raise ValueError("invalid metric")
        elif value < 0 or (key != "totalRevenue" and not isinstance(value, int)):
            raise ValueError("invalid count")
        selected[key] = value
    return selected


def business_report(raw: Any, start: str, end: str, branch: int | None, movie: int | None) -> dict[str, Any]:
    data = raw["data"]
    scope = data["filter"]
    if (scope["startDate"], scope["endDate"], scope["cinemaId"], scope["movieId"]) != (
        start,
        end,
        branch,
        movie,
    ):
        raise ValueError("report scope mismatch")
    cinemas = [business_metrics(r, ("cinemaId", "cinemaName")) for r in records(data["cinemaRevenueRanking"])]
    movies = [business_metrics(r, ("movieId", "movieTitle")) for r in records(data["movieRevenueRanking"])]
    if branch is not None and any(r["cinemaId"] != branch for r in cinemas):
        raise ValueError("branch scope mismatch")
    if movie is not None and any(r["movieId"] != movie for r in movies):
        raise ValueError("movie scope mismatch")
    return dict(
        startDate=start,
        endDate=end,
        branchName=(cinemas[0]["cinemaName"] if cinemas else f"Chi nhánh #{branch}")
        if branch is not None
        else "Toàn chuỗi",
        summary=business_metrics(data["summary"]),
        movies=movies,
        cinemas=cinemas,
    )
