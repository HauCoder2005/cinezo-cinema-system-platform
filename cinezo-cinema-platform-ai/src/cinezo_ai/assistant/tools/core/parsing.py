"""Shared response checks: reject malformed values instead of showing them."""

from typing import Any

from pydantic import BaseModel, ConfigDict


class ReadData(BaseModel):
    model_config = ConfigDict(strict=True)


def records(value: Any) -> list[dict[str, Any]]:
    if not isinstance(value, list) or not all(isinstance(row, dict) for row in value):
        raise ValueError("expected records")
    return value


def project(row: dict[str, Any], fields: tuple[str, ...]) -> dict[str, Any]:
    numbers = {
        "id",
        "movieId",
        "durationMinutes",
        "basePrice",
        "seatExtraPrice",
        "comboPrice",
        "productPrice",
        "holidaySurcharge",
        "discountAmount",
        "totalPrice",
    }
    selected = {}
    for key in fields:
        value = row[key]
        if key in numbers:
            if isinstance(value, bool) or not isinstance(value, (int, float)):
                raise ValueError("invalid numeric field")
        elif not isinstance(value, str):
            raise ValueError("invalid text field")
        selected[key] = value
    return selected
