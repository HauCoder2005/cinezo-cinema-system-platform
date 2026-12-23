from typing import Any

from cinezo_ai.assistant.enums import DraftSource
from cinezo_ai.assistant.tools.core import management
from cinezo_ai.assistant.tools.core.client import ApiClient, attempt
from cinezo_ai.assistant.tools.core.context import Context
from cinezo_ai.assistant.tools.core.errors import MANAGEMENT_ERRORS
from cinezo_ai.assistant.tools.core.params import rename
from cinezo_ai.assistant.tools.marketing import paths, schemas
from cinezo_ai.llm import ToolCallRequest
from cinezo_ai.mock_tools import ToolResult


def checked_brief(raw: Any, args: dict[str, Any]) -> dict[str, Any]:
    data = schemas.Brief.model_validate(raw).model_dump()
    if data["movie"]["movieId"] != args["movie_id"]:
        raise ValueError("movie scope mismatch")
    return data


def brief(api: ApiClient, call: ToolCallRequest, context: Context) -> ToolResult:
    if error := management.refusal(call, context):
        return ToolResult(name=call.name, ok=False, error=error)
    args = call.arguments
    params = rename(args, management.PARAMS)
    return attempt(
        call.name,
        lambda: management.same_scope(
            checked_brief(api.get(paths.BRIEF, params, context.access_token)["data"], args), args
        ),
        MANAGEMENT_ERRORS,
    )


def draft(api: ApiClient, call: ToolCallRequest, context: Context) -> ToolResult:
    if error := management.refusal(call, context):
        return ToolResult(name=call.name, ok=False, error=error)
    args = call.arguments

    def load() -> dict[str, Any]:
        body = rename(args, management.PARAMS)
        raw = api.post(paths.DRAFTS, body, context.access_token, timeout_s=api.draft_timeout_s)["data"]
        facts = checked_brief(raw["brief"], args)
        if facts["cinemaId"] != args.get("branch_id"):
            raise ValueError("draft scope mismatch")
        if raw["source"] not in {DraftSource.MODEL, DraftSource.TEMPLATE}:
            raise ValueError("invalid draft source")
        text = schemas.MODELS[args["channel"]].model_validate(raw["drafts"]).model_dump()
        return {"drafts": text, "brief": facts, "notice": schemas.NOTICE, "source": raw["source"]}

    return attempt(call.name, load, MANAGEMENT_ERRORS)
