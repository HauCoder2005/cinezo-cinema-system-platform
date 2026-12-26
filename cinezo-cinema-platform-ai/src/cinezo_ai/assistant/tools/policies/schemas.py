"""Only approved policy text may reach a customer."""

from functools import partial
from typing import Annotated, Any

from pydantic import BeforeValidator, model_validator

from cinezo_ai.assistant.enums import PolicyStatus, parse_enum
from cinezo_ai.assistant.tools.core.parsing import ReadData


class Policy(ReadData):
    version: str
    topic: str
    status: Annotated[PolicyStatus, BeforeValidator(partial(parse_enum, PolicyStatus))]
    text: str | None = None

    @model_validator(mode="after")
    def publication_status(self) -> "Policy":
        if self.status == PolicyStatus.APPROVED and not self.text:
            raise ValueError("approved policy requires text")
        if self.status == PolicyStatus.DRAFT:
            self.text = None
        return self


def policy(raw: Any, topic: str) -> dict[str, Any]:
    data = Policy.model_validate(raw["data"])
    if data.topic != topic:
        raise ValueError("policy mismatch")
    return data.model_dump()
