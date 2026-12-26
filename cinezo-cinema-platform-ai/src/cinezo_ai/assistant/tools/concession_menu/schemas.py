from typing import Annotated, Any, Literal

from pydantic import Field, FiniteFloat, NonNegativeInt

from cinezo_ai.assistant.tools.core.parsing import ReadData, records


class MenuItem(ReadData):
    name: Annotated[str, Field(min_length=1)]
    price: Annotated[FiniteFloat, Field(ge=0)]
    type: Literal["COMBO", "SINGLE"]
    isActive: int | None
    stock: NonNegativeInt


def available(raw: Any, kind: str) -> list[dict[str, Any]]:
    items = [MenuItem.model_validate(row) for row in records(raw["data"])]
    return [
        item.model_dump(include={"name", "price", "type"})
        for item in items
        if item.type == kind and item.isActive == 1 and item.stock > 0
    ]
