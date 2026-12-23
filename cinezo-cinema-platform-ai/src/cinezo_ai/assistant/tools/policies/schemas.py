"""Only approved policy text may reach a customer."""

from typing import Any, Literal

from pydantic import model_validator

from cinezo_ai.assistant.tools.core.parsing import ReadData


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


def policy(raw: Any, topic: str) -> dict[str, Any]:
    data = Policy.model_validate(raw["data"])
    if data.topic != topic:
        raise ValueError("policy mismatch")
    return data.model_dump()
