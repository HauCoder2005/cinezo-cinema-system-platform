"""Occupancy windows and the suggestions built from them."""

from functools import partial
from typing import Annotated

from pydantic import BeforeValidator, Field, NonNegativeInt, PositiveInt

from cinezo_ai.assistant.enums import TimeSlot, parse_enum
from cinezo_ai.assistant.tools.core.parsing import ReadData
from cinezo_ai.assistant.tools.reports.schemas import Promotions


class Window(ReadData):
    movieId: PositiveInt
    title: str
    weekday: int = Field(ge=1, le=7)
    timeSlot: Annotated[TimeSlot, BeforeValidator(partial(parse_enum, TimeSlot))]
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
