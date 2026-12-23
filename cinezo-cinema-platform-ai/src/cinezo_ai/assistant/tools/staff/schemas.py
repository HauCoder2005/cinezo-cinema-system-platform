"""The roster exposes names and positions, never account or contact fields."""

from datetime import date as calendar_date
from datetime import time

from pydantic import NonNegativeInt, PositiveInt, field_validator

from cinezo_ai.assistant.tools.core.parsing import ReadData


class StaffMember(ReadData):
    fullName: str
    position: str | None


class Shift(ReadData):
    shiftName: str
    startTime: str
    endTime: str
    onNow: bool
    staff: list[StaffMember]

    @field_validator("startTime", "endTime")
    @classmethod
    def valid_time(cls, value: str) -> str:
        time.fromisoformat(value)
        return value


class StaffOnShift(ReadData):
    cinemaId: PositiveInt
    date: str
    totalStaff: NonNegativeInt
    shifts: list[Shift]

    @field_validator("date")
    @classmethod
    def valid_date(cls, value: str) -> str:
        calendar_date.fromisoformat(value)
        return value
