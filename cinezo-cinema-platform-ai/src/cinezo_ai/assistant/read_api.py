"""Whitelist read responses; reject malformed values and backend scope mismatches."""

from datetime import date, datetime
from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field, NonNegativeInt, PositiveInt, model_validator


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


class Window(ReadData):
    movieId: PositiveInt
    title: str
    weekday: int = Field(ge=1, le=7)
    timeSlot: str = Field(pattern="^(MORNING|AFTERNOON|EVENING|LATE)$")
    showtimes: NonNegativeInt
    capacity: NonNegativeInt
    tickets: NonNegativeInt
    avgOccupancy: float = Field(ge=0, le=1, allow_inf_nan=False)
    lowSamples: NonNegativeInt
    highSamples: NonNegativeInt


class Windows(ReadData):
    startDate: str
    endDate: str
    cinemaId: PositiveInt | None
    items: list[Window]


class Recommendation(ReadData):
    action: str
    reasonKey: str
    confidence: str
    evidence: Window
    discountLowPercent: int | None = Field(ge=0, le=100)
    discountHighPercent: int | None = Field(ge=0, le=100)


class PromotionEffect(ReadData):
    promotionBookings: NonNegativeInt
    otherBookings: NonNegativeInt
    promotionAverageNet: float = Field(ge=0, allow_inf_nan=False)
    otherAverageNet: float = Field(ge=0, allow_inf_nan=False)
    method: str


class Recommendations(ReadData):
    cinemaId: PositiveInt | None
    weeks: int = Field(ge=2, le=8)
    items: list[Recommendation]
    pastPromotions: Promotions | None
    promotionEffect: PromotionEffect | None = None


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


class MovieFacts(ReadData):
    movieId: PositiveInt
    title: str
    genres: str | None
    duration: PositiveInt
    rating: str | None
    synopsis: str | None
    releaseDate: str | None
    status: str


class ActivePromotion(ReadData):
    code: str
    description: str | None
    discountType: str
    discountValue: float = Field(ge=0, allow_inf_nan=False)


class Brief(ReadData):
    revenueBasis: str = "NET_ORDER_INCLUDING_CONCESSIONS"
    cinemaId: PositiveInt | None
    startDate: str
    endDate: str
    movie: MovieFacts
    tickets: NonNegativeInt
    netRevenue: float = Field(ge=0, allow_inf_nan=False)
    bestWindows: list[Window]
    activePromotions: list[ActivePromotion]
    upcomingShowtimes: NonNegativeInt


class Trending(ReadData):
    rank: PositiveInt
    movieId: PositiveInt
    title: str
    poster: str | None
    status: str


class Policy(ReadData):
    version: str
    topic: str
    status: Literal["DRAFT", "APPROVED"]
    text: str | None = None

    @model_validator(mode="after")
    def publication_status(self) -> "Policy":
        if self.status == "APPROVED" and not self.text:
            raise ValueError("approved policy requires text")
        if self.status == "DRAFT":
            self.text = None
        return self


REPORT_TYPES: dict[str, type[ReadData]] = {
    "get_promotion_performance": Promotions,
    "forecast_revenue": RevenueForecast,
    "predict_occupancy": OccupancyForecast,
    "get_low_occupancy_showtimes": Windows,
    "recommend_showtime_changes": Recommendations,
    "suggest_promotions": Recommendations,
    "get_concession_performance": Concessions,
    "get_marketing_brief": Brief,
}


def report_data(name: str, raw: Any, args: dict[str, Any]) -> dict[str, Any]:
    data = REPORT_TYPES[name].model_validate(raw["data"]).model_dump()
    if data["cinemaId"] != args.get("branch_id"):
        raise ValueError("branch scope mismatch")
    for source, target in (("start_date", "startDate"), ("end_date", "endDate"), ("date", "date")):
        if source in args and data.get(target) != args[source]:
            raise ValueError("date scope mismatch")
    if name == "get_marketing_brief" and data["movie"]["movieId"] != args["movie_id"]:
        raise ValueError("movie scope mismatch")
    if name == "predict_occupancy" and data["movieId"] != args.get("movie_id"):
        raise ValueError("movie scope mismatch")
    return data
